import { sections } from '../src/game/catalog.js'
import { compileAnswerMatcher, compileMovieMatcher } from '../src/game/answerMatching.js'

export type Fields = Record<string, unknown>
export type Frame = { type: string; answer: string; aliases?: string[]; displayAnswer?: string; year?: string; revealContent?: string; tributeText?: string; content?: string; plot?: string; dialogue?: string; character?: string; sectionId: number; sectionName: string }
type Player = { id: string; name: string; avatar: string; score: number; color: string; disconnectedAt?: number; assetLoad?: { version: string; status: 'ready' | 'failed' } }
type Winner = { playerId: string; playerName: string; avatar: string; position: number; points: number; timestamp: number }
type Round = { index: number; startAt: number; endAt: number; pausedAt: number | null; winners: Winner[]; hints: string[]; finished: boolean }
type Chat = { id: string; senderId: string; senderName: string; senderAvatar: string; text: string; timestamp: number; likes: string[]; dislikes: string[]; isGuessed?: boolean }
type Settings = ReturnType<typeof settingsFrom>
export type Room = { code: string; hostId: string; members: Player[]; kicked: string[]; settings: Settings; phase: 'lobby' | 'playing' | 'results'; playlist: Frame[]; guideUntil?: number; round: Round | null; seq: number; expiresAt: number | null; chat: Chat[]; replies: { key: string; result: Fields }[] }

export const idleRoomMs = 15 * 60_000
export const hostGraceMs = 25_000
const colors = ['#ff7eb6', '#57c3e0', '#f0a828', '#84cc16', '#a06bd6', '#3fb9ad']
const avatars = new Set(['aman', 'amish', 'aziz', 'vish'])

// Any of these images can be drawn when the host changes modes or starts a rematch.
const assetPaths = [...new Set(sections.flatMap(section => section.frames.flatMap(({ type, content, revealContent }: Pick<Frame, 'type' | 'content' | 'revealContent'>) => [
  type === 'image' || type === 'eye' ? content : undefined,
  revealContent,
]))
  .filter((path): path is string => Boolean(path)))].sort()
let assetHash = 2166136261
for (const character of JSON.stringify(assetPaths)) {
  assetHash = Math.imul(assetHash ^ character.codePointAt(0)!, 16777619)
}
const preload = { paths: assetPaths, version: (assetHash >>> 0).toString(16) }

function assetStatus(player: Player) {
  return player.assetLoad?.version === preload.version ? player.assetLoad.status : 'loading'
}

export class RoomError extends Error {
  constructor(message: string, public status = 400) { super(message) }
}

export function requireRoom(condition: unknown, message: string, status = 400): asserts condition {
  if (!condition) throw new RoomError(message, status)
}

export function fields(input: unknown): Fields {
  return input && typeof input === 'object' && !Array.isArray(input) ? input as Fields : {}
}

function clamp(value: unknown, fallback: number, min: number, max: number) {
  return typeof value === 'number' && Number.isInteger(value) ? Math.max(min, Math.min(max, value)) : fallback
}

export function settingsFrom(input: unknown) {
  const settings = fields(input)
  const counts = fields(settings.roundsByMode)
  const roundsByMode = { frames: clamp(counts.frames, 20, 0, 20), eyes: clamp(counts.eyes, 10, 0, 10), plot: clamp(counts.plot, 10, 0, 10) }
  if (!Object.values(roundsByMode).some(Boolean)) roundsByMode.frames = 20
  const categories = Object.keys(roundsByMode).filter(key => roundsByMode[key as keyof typeof roundsByMode] > 0)
  return { roundsByMode, categories, category: categories.length === 1 ? categories[0] : 'all', rounds: Object.values(roundsByMode).reduce((a, b) => a + b, 0), timer: clamp(settings.timer, 15, 3, 120), maxPlayers: clamp(settings.maxPlayers, 8, 2, 24) }
}

export function addPlayer(room: Room, id: string, profile: Fields): Player {
  const player = { id, name: playerName(profile.name), avatar: typeof profile.avatar === 'string' && avatars.has(profile.avatar) ? profile.avatar : 'aman', score: 0, color: colors[room.members.length % colors.length] }
  room.members = [...room.members, player]
  return player
}

export function createRoom(code: string, id: string, profile: Fields, now: number): Room {
  const room: Room = { code, hostId: id, members: [], kicked: [], settings: settingsFrom(null), phase: 'lobby', playlist: [], round: null, seq: 0, expiresAt: now + idleRoomMs, chat: [], replies: [] }
  addPlayer(room, id, profile).disconnectedAt = now
  return room
}

function playerName(value: unknown) {
  return typeof value === 'string' ? value.trim().slice(0, 16) || 'Player' : 'Player'
}

export function players(room: Room) {
  return room.members.map(player => {
    const { id, name, avatar, score, color, disconnectedAt } = player
    const connected = disconnectedAt === undefined
    const status = assetStatus(player)
    return { id, name, avatar, score, color, isHost: id === room.hostId, connected, loaded: connected && status === 'ready', assetStatus: status }
  })
}

function shuffle<T>(items: T[]) {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]]
  }
  return items
}

function choosePlaylist(settings: Settings): Frame[] {
  const modes = ['frames', 'plot', 'eyes'] as const
  return sections.flatMap(section => shuffle([...section.frames])
    .slice(0, settings.roundsByMode[modes[section.id - 1]])
    .map(frame => ({ ...frame, sectionId: section.id, sectionName: section.name })))
}

function clue(frame: Frame) {
  const { type, content, plot, dialogue, character, sectionId, sectionName } = frame
  return { type, content, plot, dialogue, character, sectionId, sectionName }
}

function hint(frame: Frame) {
  return frame.character || Array.from(frame.answer, (ch, i) => /[a-z0-9]/i.test(ch) && i % 2 ? '_' : ch).join('')
}

export function roundEvent(room: Room) {
  const round = room.round!
  return { type: 'ROUND_START', frame: clue(room.playlist[round.index]), roundIndex: round.index, startAt: round.startAt, endAt: round.endAt, totalRounds: room.playlist.length, timerDuration: room.settings.timer }
}

export function revealEvent(room: Room) {
  const round = room.round!
  const frame = room.playlist[round.index]
  return { type: 'ROUND_FINISH_BROADCAST', revealedAnswer: frame.displayAnswer || frame.answer, revealedYear: frame.year, revealContent: frame.revealContent, tributeText: frame.tributeText, currentRoundWinners: round.winners, currentPlayIndex: round.index }
}

export function snapshot(room: Room, id: string) {
  const round = room.round
  return { kind: 'snapshot', seq: room.seq, playerId: id, roomCode: room.code, serverNow: Date.now(), phase: room.phase, guideUntil: room.guideUntil, players: players(room), settings: room.settings, chat: room.chat, preload,
    round: round ? { ...roundEvent(room), finished: round.finished, pausedAt: round.pausedAt, winners: round.winners, hint: round.hints.includes(id) ? hint(room.playlist[round.index]) : undefined, reveal: round.finished ? revealEvent(room) : undefined } : null }
}

export function finishRound(room: Room) {
  if (!room.round || room.round.finished) return null
  room.round = { ...room.round, finished: true }
  return revealEvent(room)
}

export function startRound(room: Room, index: number, startAt: number) {
  delete room.guideUntil
  room.round = { index, startAt, endAt: startAt + room.settings.timer * 1000, pausedAt: null, winners: [], hints: [], finished: false }
  return roundEvent(room)
}

const answerMatchers = new WeakMap<Frame, ReturnType<typeof compileAnswerMatcher>>()

function classifyGuess(frame: Frame, text: string, checkSpoilers = false) {
  let matcher = answerMatchers.get(frame)
  if (!matcher) {
    matcher = frame.type === 'image' || frame.type === 'plot'
      ? compileMovieMatcher(frame.answer)
      : compileAnswerMatcher([frame.answer, ...(frame.aliases || [])])
    answerMatchers.set(frame, matcher)
  }
  return matcher(text, checkSpoilers)
}

function updatePlayer(room: Room, player: Player, changes: Partial<Player>) {
  room.members = room.members.map(member => member === player ? { ...member, ...changes } : member)
}

function roundIsOpen(round: Round, now: number) {
  return !round.finished && round.pausedAt === null && now >= round.startAt && now < round.endAt
}

function awardGuess(room: Room, round: Round, player: Player, now: number) {
  const position = round.winners.length + 1
  const points = [10, 7, 5][position - 1]
  const score = player.score + points
  updatePlayer(room, player, { score })
  const winRecord = { playerId: player.id, playerName: player.name, avatar: player.avatar, position, points, timestamp: now }
  room.round = { ...round, winners: [...round.winners, winRecord] }
  const events: Fields[] = [{ type: 'GUESS_CORRECT_BROADCAST', roundIndex: round.index, winRecord, score }]
  if (position === 3) events.push(finishRound(room)!)
  return { events, result: { correct: true, points } }
}

export function applyCommand(room: Room, player: Player, command: Fields, now: number): { result?: Fields; events?: Fields[]; kick?: string; leave?: boolean } {
  const round = room.round
  switch (command.type) {
    case 'ROOM_ASSET_STATUS': {
      requireRoom(command.version === preload.version, 'The frame list changed. Reload and rejoin the room.', 409)
      const status = command.status
      requireRoom(status === 'ready' || status === 'failed', 'Invalid frame loading status.')
      if (assetStatus(player) === status) return {}
      updatePlayer(room, player, { assetLoad: { version: preload.version, status } })
      return { events: [roster(room)] }
    }
    case 'UPDATE_HOST_SETTINGS':
      hostOnly(room, player)
      requireRoom(room.phase === 'lobby', 'Settings are locked during a match.', 409)
      room.settings = settingsFrom(command.settings)
      return { events: [{ type: 'UPDATE_HOST_SETTINGS', settings: room.settings }] }
    case 'GAME_START_COUNTDOWN': {
      hostOnly(room, player)
      requireRoom(room.phase !== 'playing', 'A match is already active.', 409)
      requireRoom(room.members.every(member => member.disconnectedAt !== undefined || assetStatus(member) === 'ready'), 'Wait for all connected players to load the frames.', 409)
      room.settings = settingsFrom(command.hostSettings || room.settings)
      room.playlist = choosePlaylist(room.settings)
      room.phase = 'playing'
      room.members = room.members.map(member => ({ ...member, score: 0 }))
      room.round = null
      room.guideUntil = now + 3_000
      const event = { type: 'GAME_START_COUNTDOWN', guideUntil: room.guideUntil, totalRounds: room.playlist.length, hostSettings: room.settings, players: players(room) }
      return { events: [event] }
    }
    case 'ROUND_FINISH_BROADCAST': {
      hostOnly(room, player)
      requireRoom(round && command.roundIndex === round.index, 'This round has already changed.', 409)
      const event = finishRound(room)
      return event ? { events: [event] } : {}
    }
    case 'ROUND_START':
      hostOnly(room, player)
      requireRoom(room.phase === 'playing' && round?.finished && command.roundIndex === round.index + 1, 'Finish the current round first.', 409)
      if (round.index + 1 < room.playlist.length) return { events: [startRound(room, round.index + 1, now + 350)] }
      return finishGame(room)
    case 'GAME_OVER_BROADCAST':
      hostOnly(room, player)
      return finishGame(room)
    case 'RETURN_LOBBY_BROADCAST':
      hostOnly(room, player)
      delete room.guideUntil
      room.phase = 'lobby'
      room.round = null
      room.playlist = []
      room.members = room.members.map(member => ({ ...member, score: 0 }))
      return { events: [{ type: 'RETURN_LOBBY_BROADCAST' }] }
    case 'HOST_PAUSE_BROADCAST': {
      hostOnly(room, player)
      requireRoom(round && !round.finished && typeof command.paused === 'boolean' && command.roundIndex === round.index, 'There is no active round.', 409)
      const updated = room.round = { ...round }
      if (command.paused && round.pausedAt === null) updated.pausedAt = now
      if (!command.paused && round.pausedAt !== null) {
        const pauseTime = now - round.pausedAt
        if (round.pausedAt < round.startAt) updated.startAt += pauseTime
        updated.endAt += pauseTime
        updated.pausedAt = null
      }
      const { pausedAt, startAt, endAt } = updated
      return { events: [{ type: 'HOST_PAUSE_BROADCAST', paused: pausedAt !== null, pausedAt, startAt, endAt }] }
    }
    case 'PLAYER_USED_HINT': {
      requireRoom(round && command.roundIndex === round.index && roundIsOpen(round, now), 'This round is closed or has not started.', 409)
      requireRoom(!round.hints.includes(player.id), 'You already used your hint.', 409)
      room.round = { ...round, hints: [...round.hints, player.id] }
      const score = player.score - 4
      updatePlayer(room, player, { score })
      return { events: [{ type: command.type, playerId: player.id, playerName: player.name, score }], result: { hint: hint(room.playlist[round.index]) } }
    }
    case 'SUBMIT_GUESS': {
      requireRoom(round && command.roundIndex === round.index && roundIsOpen(round, now), 'This round is closed or has not started.', 409)
      requireRoom(typeof command.guess === 'string' && command.guess.trim() && command.guess.length <= 100, 'Enter a guess of up to 100 characters.')
      if (round.winners.some(winner => winner.playerId === player.id)) return { result: { alreadyScored: true } }
      if (!classifyGuess(room.playlist[round.index], command.guess).correct) return { result: { correct: false } }
      return awardGuess(room, round, player, now)
    }
    case 'PLAYER_KICKED':
      hostOnly(room, player)
      requireRoom(typeof command.targetPlayerId === 'string' && command.targetPlayerId !== player.id && room.members.some(member => member.id === command.targetPlayerId), 'Unknown player.')
      requireRoom(room.kicked.length < 128, 'Room removal limit reached.', 409)
      room.kicked = [...room.kicked, command.targetPlayerId]
      room.members = room.members.filter(member => member.id !== command.targetPlayerId)
      return { kick: command.targetPlayerId, events: [{ type: 'PLAYER_KICKED', targetPlayerId: command.targetPlayerId }, roster(room)] }
    case 'UPDATE_PLAYER_NAME':
      updatePlayer(room, player, { name: playerName(command.name) })
      return { events: [roster(room)] }
    case 'PLAYER_LEAVE':
      return { leave: true }
    case 'CHAT_MESSAGE': {
      const { text, id } = fields(command.msg)
      requireRoom(typeof text === 'string' && text.trim() && text.length <= 300, 'Enter a message of up to 300 characters.')
      const guessing = command.roundIndex !== undefined
      const activeRound = room.phase === 'playing' && round && !round.finished ? round : null
      if (guessing) requireRoom(activeRound && command.roundIndex === activeRound.index, 'This round has ended. Try again in the next round.', 409)
      requireRoom(typeof id === 'string' && /^[\w-]{1,80}$/.test(id), 'Invalid message ID.')
      const isGuessed = !!round?.winners.some(winner => winner.playerId === player.id)
      const canScore = guessing && activeRound && !isGuessed && roundIsOpen(activeRound, now)
      if (activeRound) {
        const { correct, spoiler } = classifyGuess(room.playlist[activeRound.index], text, true)
        if (canScore && correct) return awardGuess(room, activeRound, player, now)
        if (spoiler) return { result: { hiddenSpoiler: true } }
      }
      requireRoom(!room.chat.some(message => message.id === id), 'Invalid message ID.')
      const msg: Chat = { id, senderId: player.id, senderName: player.name, senderAvatar: player.avatar, text: text.trim(), timestamp: now, likes: [], dislikes: [], isGuessed }
      room.chat = [...room.chat, msg].slice(-50)
      return { events: [{ type: command.type, msg }], result: canScore ? { correct: false } : {} }
    }
    case 'CHAT_REACTION_UPDATE': {
      const msg = room.chat.find(message => message.id === command.msgId)
      requireRoom(msg && msg.senderId !== player.id, 'Unknown message or invalid reaction.')
      const likes = Array.isArray(command.likes) && command.likes.includes(player.id)
      const dislikes = Array.isArray(command.dislikes) && command.dislikes.includes(player.id)
      requireRoom(!(likes && dislikes), 'Choose one reaction.')
      const updated = {
        ...msg, likes: msg.likes.filter(id => id !== player.id), dislikes: msg.dislikes.filter(id => id !== player.id),
      }
      if (likes) updated.likes.push(player.id)
      if (dislikes) updated.dislikes.push(player.id)
      room.chat = room.chat.map(message => message === msg ? updated : message)
      return { events: [{ type: command.type, msgId: msg.id, likes: updated.likes, dislikes: updated.dislikes }] }
    }
    default:
      throw new RoomError('Unknown room command.')
  }
}

function hostOnly(room: Room, player: Player) {
  requireRoom(room.hostId === player.id, 'Only the host can do that.', 403)
}

function finishGame(room: Room) {
  requireRoom(room.phase === 'playing', 'There is no active match.', 409)
  if (room.round) room.round = { ...room.round, finished: true }
  delete room.guideUntil
  room.phase = 'results'
  return { events: [{ type: 'GAME_OVER_BROADCAST', players: players(room) }] }
}

export function roster(room: Room) {
  return { type: 'ROOM_ROSTER', players: players(room), settings: room.settings }
}
