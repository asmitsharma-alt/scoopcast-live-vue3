export function createRoomTransport({ roomCode, name, avatar, onEvent, onSnapshot, onStatus, onFailure }) {
  let socket
  let stopped = false
  let ready = false
  let connectedOnce = false
  let retryTimer
  let handshakeTimer
  let retryCount = 0
  let handshake
  let sequence = 0
  let offset = 0
  let bestRtt = Infinity
  let pingAt = 0
  let synchronizing = false
  const pending = new Map()

  async function post(path, body) {
    const reply = await fetch(path, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body), signal: AbortSignal.timeout(8000),
    })
    const result = await reply.json().catch(() => ({}))
    if (!reply.ok) throw new Error(result.error || 'Multiplayer is temporarily unavailable.')
    return result
  }

  function settle(id, error, result) {
    const request = pending.get(id)
    if (!request) return
    clearTimeout(request.timeout)
    pending.delete(id)
    if (error) request.reject(error)
    else request.resolve(result)
  }

  function open() {
    if (stopped) return
    const url = new URL(`/ws/${roomCode}`, location.href)
    url.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:'
    const current = new WebSocket(url)
    socket = current
    ready = false
    synchronizing = false
    clearTimeout(handshakeTimer)
    handshakeTimer = setTimeout(() => current.close(), 8000)
    current.onopen = () => {
      current.send(JSON.stringify({ kind: 'join', name, avatar }))
      pingAt = Date.now()
      current.send('ping')
    }
    current.onmessage = ({ data }) => {
      if (stopped || socket !== current) return
      const packet = JSON.parse(data)
      switch (packet.kind) {
        case 'pong': {
          const now = Date.now()
          if (now - pingAt < bestRtt) {
            bestRtt = now - pingAt
            offset = packet.serverNow - (pingAt + now) / 2
          }
          break
        }
        case 'snapshot':
          clearTimeout(handshakeTimer)
          if (!connectedOnce) offset = packet.serverNow - Date.now()
          sequence = packet.seq
          synchronizing = false
          if (!ready) {
            ready = true
            connectedOnce = true
            retryCount = 0
            onSnapshot(packet)
            onStatus(true)
            handshake.resolve()
            for (const request of pending.values()) current.send(request.data)
          } else {
            onSnapshot(packet)
          }
          break
        case 'event':
          if (!ready || packet.seq <= sequence) break
          if (packet.seq !== sequence + 1) {
            if (!synchronizing) current.send(JSON.stringify({ kind: 'snapshot' }))
            synchronizing = true
            break
          }
          sequence = packet.seq
          onEvent(packet.event)
          break
        case 'ack':
          settle(packet.id, null, packet.result)
          break
        case 'error': {
          const error = new Error(packet.message)
          if (packet.id) settle(packet.id, error)
          else if (!ready) fail(error)
          break
        }
      }
    }
    current.onclose = event => {
      if (stopped || socket !== current) return
      clearTimeout(handshakeTimer)
      ready = false
      bestRtt = Infinity
      onStatus(false)
      if (event.code === 4001 || event.code === 1008 || event.code === 1000) {
        fail(new Error(event.reason || 'Room connection closed.'))
      } else if (!connectedOnce) {
        fail(new Error('Could not connect to the room. Try again shortly.'))
      } else {
        const delay = Math.min(5000, 250 * 2 ** Math.min(retryCount++, 5))
        retryTimer = setTimeout(open, delay + Math.random() * 100)
      }
    }
  }

  function close() {
    stopped = true
    ready = false
    clearTimeout(retryTimer)
    clearTimeout(handshakeTimer)
    if (socket && socket.readyState < WebSocket.CLOSING) socket.close()
    const error = new Error('Room connection closed.')
    handshake?.reject(error)
    for (const id of pending.keys()) settle(id, error)
  }

  function fail(error) {
    handshake?.reject(error)
    const notify = connectedOnce
    close()
    if (notify) onFailure(error.message)
  }

  return {
    now: () => Date.now() + offset,
    async connect(action) {
      await post('/api/session', {})
      if (stopped) return
      if (action === 'create') ({ roomCode } = await post('/api/rooms', { name, avatar }))
      if (stopped) return
      return new Promise((resolve, reject) => {
        handshake = { resolve, reject }
        open()
      })
    },
    send(command, { queueWhileReconnecting = false } = {}) {
      if (stopped || (!ready && !(queueWhileReconnecting && connectedOnce))) return
      const id = crypto.randomUUID()
      const data = JSON.stringify({ kind: 'command', id, command })
      return new Promise((resolve, reject) => {
        const timeout = setTimeout(() => settle(id, new Error('Room action timed out.')), 12000)
        pending.set(id, { data, resolve, reject, timeout })
        if (ready && socket.readyState === WebSocket.OPEN) socket.send(data)
      })
    },
    close,
  }
}
