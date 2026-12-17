import { DurableObject } from 'cloudflare:workers'
import { addPlayer, applyCommand, createRoom, fields, finishRound, startRound, hostGraceMs, idleRoomMs, requireRoom, RoomError, roster, snapshot, type Fields, type Room } from './room-state'

type Peer = { id: string; joined: boolean }
type Env = { ROOMS: DurableObjectNamespace<GameRoom>; SESSION_SECRET: string }
const stateKey = 'room'

export class GameRoom extends DurableObject<Env> {
  private state = this.ctx.storage.kv.get<Room>(stateKey)
  private scheduledAt: number | null | undefined
  private messageRates = new WeakMap<WebSocket, { until: number; count: number }>()

  create(code: string, id: string, profile: Fields) {
    if (this.state && (!this.state.expiresAt || this.state.expiresAt > Date.now())) return false
    this.commit(createRoom(code, id, profile, Date.now()))
    return true
  }

  fetch(request: Request) {
    const id = request.headers.get('X-Room-Member')
    if (!id || request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') return new Response('WebSocket required', { status: 426 })
    if (this.ctx.getWebSockets().length >= 64) return new Response('Room connection limit reached', { status: 429 })
    const [client, server] = Object.values(new WebSocketPair())
    this.ctx.acceptWebSocket(server, [id])
    server.serializeAttachment({ id, joined: false } satisfies Peer)
    return new Response(null, { status: 101, webSocket: client })
  }

  webSocketMessage(socket: WebSocket, raw: string | ArrayBuffer) {
    let requestId: unknown
    try {
      requireRoom(typeof raw === 'string' && raw.length <= 4096, 'Invalid room message.')
      const now = Date.now()
      const rate = this.messageRates.get(socket)
      if (!rate || rate.until <= now) this.messageRates.set(socket, { until: now + 1000, count: 1 })
      else requireRoom(++rate.count <= 20, 'Too many room actions. Try again shortly.', 429)
      if (raw === 'ping') {
        this.send(socket, { kind: 'pong', serverNow: now })
        return
      }
      const packet = fields(JSON.parse(raw))
      requestId = packet.id
      const peer = socket.deserializeAttachment() as Peer

      this.processDeadlines(now)
      requireRoom(this.state, 'Room not found or expired. Check the room code.', 404)
      const current = this.state
      if (packet.kind === 'join') {
        this.join(socket, { ...current }, peer, packet, now)
        return
      }
      const playerIndex = current.members.findIndex(member => member.id === peer.id)
      requireRoom(peer.joined && playerIndex !== -1, 'Join the room before sending actions.', 403)
      if (packet.kind === 'snapshot') {
        this.send(socket, snapshot(current, peer.id))
        return
      }

      requireRoom(packet.kind === 'command' && typeof requestId === 'string' && /^[\w-]{1,64}$/.test(requestId), 'Invalid room command.')
      const key = `${peer.id}:${requestId}`
      const previous = current.replies.find(reply => reply.key === key)
      if (previous) {
        this.send(socket, { kind: 'ack', id: requestId, result: previous.result })
        return
      }

      // Commands replace the nested records they change. The live room stays
      // intact until the update is committed.
      const room = { ...current }
      const action = applyCommand(room, room.members[playerIndex], fields(packet.command), now)
      const result = action.result || {}
      if (action.events?.length || action.leave) {
        room.replies = [...room.replies, { key, result }].slice(-128)
        const events = this.commitEvents(room, action.events || [], peer.id)
        if (events.length) this.broadcast(events)
      }
      this.send(socket, { kind: 'ack', id: requestId, result })
      if (action.leave) socket.close(1000, 'Left room')
      if (action.kick) for (const kicked of this.ctx.getWebSockets(action.kick)) kicked.close(1008, 'Removed from room')
    } catch (error) {
      const expected = error instanceof RoomError || error instanceof SyntaxError
      if (!expected) console.error('Room action failed', error)
      const message = error instanceof RoomError ? error.message : expected ? 'Invalid room message.' : 'Room temporarily unavailable.'
      this.send(socket, { kind: 'error', id: requestId, message })
    }
  }

  webSocketClose(socket: WebSocket) { this.disconnect(socket) }
  webSocketError(socket: WebSocket) { this.disconnect(socket) }

  alarm() {
    this.scheduledAt = undefined
    this.processDeadlines(Date.now())
  }

  private join(socket: WebSocket, room: Room, peer: Peer, profile: Fields, now: number) {
    let member = room.members.find(player => player.id === peer.id)
    requireRoom(!room.kicked.includes(peer.id), 'You were removed from this room.', 403)
    if (!member) {
      requireRoom(room.phase === 'lobby', 'A match is already in progress.', 409)
      room.members = room.members.filter(player => player.id === room.hostId || player.disconnectedAt === undefined || now - player.disconnectedAt < idleRoomMs)
      requireRoom(room.members.filter(player => player.disconnectedAt === undefined).length < room.settings.maxPlayers && room.members.length < 48, 'This lobby is full.', 409)
      member = addPlayer(room, peer.id, profile)
    }
    const otherSockets = this.ctx.getWebSockets(peer.id).filter(candidate => candidate !== socket && this.peer(candidate)?.joined)
    const connected = { ...member }
    delete connected.disconnectedAt
    delete connected.assetLoad
    room.members = room.members.map(player => player === member ? connected : player)
    room.expiresAt = null
    const becameHost = !room.members.some(player => player.id === room.hostId)
    if (becameHost) room.hostId = peer.id
    const updates = this.commitEvents(room, [roster(room)], 'server')
    socket.serializeAttachment({ ...peer, joined: true })
    this.send(socket, snapshot(room, peer.id))
    this.broadcast(updates, socket)
    for (const previous of otherSockets) {
      previous.serializeAttachment({ id: peer.id, joined: false })
      previous.close(4001, 'Room opened in another tab')
    }
  }

  private disconnect(socket: WebSocket) {
    const peer = this.peer(socket)
    if (!this.state || !peer?.joined) return
    socket.serializeAttachment({ ...peer, joined: false })
    const room = { ...this.state }
    const member = room.members.find(player => player.id === peer.id)
    if (!member || this.ctx.getWebSockets(peer.id).some(candidate => this.peer(candidate)?.joined)) return
    const now = Date.now()
    room.members = room.members.map(player => player === member ? { ...member, disconnectedAt: now } : player)
    if (room.members.every(player => player.disconnectedAt !== undefined)) room.expiresAt = now + idleRoomMs
    this.broadcast(this.commitEvents(room, [roster(room)], 'server'))
  }

  private processDeadlines(now: number) {
    if (!this.state) return
    if (this.scheduledAt !== undefined && (this.scheduledAt === null || this.scheduledAt > now)) return
    if (this.state.expiresAt && this.state.expiresAt <= now) {
      this.state = undefined
      this.ctx.storage.kv.delete(stateKey)
      this.schedule(null)
      return
    }
    const room = { ...this.state }
    const events: Fields[] = []
    const host = room.members.find(player => player.id === room.hostId)
    const successor = room.members.find(player => player.disconnectedAt === undefined)
    if (host?.disconnectedAt !== undefined && successor && host.disconnectedAt + hostGraceMs <= now) {
      room.hostId = successor.id
      events.push(roster(room))
    }
    if (room.guideUntil && room.guideUntil <= now) events.push(startRound(room, 0, now))
    const round = room.round
    if (room.phase === 'playing' && round && !round.finished && round.pausedAt === null && round.endAt <= now) events.push(finishRound(room)!)
    if (events.length) this.broadcast(this.commitEvents(room, events, 'server'))
    else this.schedule(this.nextDeadline(room))
  }

  private nextDeadline(room: Room) {
    const deadlines: number[] = []
    if (room.guideUntil) deadlines.push(room.guideUntil)
    if (room.expiresAt !== null) deadlines.push(room.expiresAt)
    if (room.phase === 'playing' && room.round && !room.round.finished && room.round.pausedAt === null) deadlines.push(room.round.endAt)
    const host = room.members.find(player => player.id === room.hostId)
    if (host?.disconnectedAt !== undefined && room.members.some(player => player.disconnectedAt === undefined)) deadlines.push(host.disconnectedAt + hostGraceMs)
    return deadlines.length ? Math.min(...deadlines) : null
  }

  private schedule(deadline: number | null) {
    if (deadline === this.scheduledAt) return
    this.scheduledAt = deadline
    this.ctx.waitUntil(deadline === null ? this.ctx.storage.deleteAlarm() : this.ctx.storage.setAlarm(deadline))
  }

  private commit(room: Room) {
    this.ctx.storage.kv.put(stateKey, room)
    this.state = room
    this.schedule(this.nextDeadline(room))
  }

  private commitEvents(room: Room, events: Fields[], senderId: string) {
    const packets = events.map(event => ({ kind: 'event', seq: ++room.seq, event: { ...event, seq: room.seq, roomCode: room.code, senderId } }))
    this.commit(room)
    return packets
  }

  private send(socket: WebSocket, packet: object) {
    if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(packet))
  }

  private broadcast(packets: object[], except?: WebSocket) {
    const messages = packets.map(packet => JSON.stringify(packet))
    for (const socket of this.ctx.getWebSockets()) {
      if (socket === except || socket.readyState !== WebSocket.OPEN || !this.peer(socket)?.joined) continue
      for (const message of messages) socket.send(message)
    }
  }

  private peer(socket: WebSocket) { return socket.deserializeAttachment() as Peer | null }
}
