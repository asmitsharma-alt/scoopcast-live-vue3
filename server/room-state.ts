import { sections } from '../src/game/catalog.js'
import { FuzzyMatcher } from '../src/game/answerMatching.js'

export type Fields = Record<string, unknown>
export type Frame = { type: string; answer: string; aliases?: string[]; displayAnswer?: string; year?: string; revealContent?: string; tributeText?: string; content?: string; plot?: string; dialogue?: string; character?: string; sectionId: number; sectionName: string }
type Player = { id: string; name: string; avatar: string; score: number; color: string; disconnectedAt?: number; introReady?: boolean }
type Winner = { playerId: string; playerName: string; avatar: string; position: number; points: number; timestamp: number }
type MatchIntro = { videoStartsAt: number; countdownStartsAt: number }
type Round = { index: number; startAt: number; endAt: number; intro?: MatchIntro; pausedAt: number | null; winners: Winner[]; hints: string[]; finished: boolean }
type Chat = { id: string; senderId: string; senderName: string; senderAvatar: string; text: string; timestamp: number; likes: string[]; dislikes: string[] }
type Settings = ReturnType<typeof settingsFrom>
export type Room = { code: string; hostId: string; members: Player[]; kicked: string[]; settings: Settings; phase: 'lobby' | 'playing' | 'results'; playlist: Frame[]; round: Round | null; seq: number; expiresAt: number | null; chat: Chat[]; replies: { key: string; result: Fields }[] }

export const idleRoomMs = 15 * 60_000
export const hostGraceMs = 25_000
const introLeadMs = 750
const introVideoMs = 23_934 // Duration of public/media/guess-the-frame-intro.mp4, rounded up.
const introCountdownMs = 3_000
const colors = ['#ff7eb6', '#57c3e0', '#f0a828', '#84cc16', '#a06bd6', '#3fb9ad']
const avatars = new Set(['aman', 'amish', 'aziz', 'vish'])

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
  return { roundsByMode, categories, category: categories.length === 1 ? categories[0] : 'all', rounds: Object.values(roundsByMode).reduce((a, b) => a + b, 0), timer: clamp(settings.timer, 20, 3, 120), maxPlayers: clamp(settings.maxPlayers, 8, 2, 24) }
}

export function addPlayer(room: Room, id: string, profile: Fields): Player {
  const player = { id, name: playerName(profile.name), avatar: typeof profile.avatar === 'string' && avatars.has(profile.avatar) ? profile.avatar : 'aman', score: 0, color: colors[room.members.length % colors.length] }
  room.members.push(player)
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
  return room.members.map(({ disconnectedAt, ...player }) => ({ ...player, isHost: player.id === room.hostId, loaded: disconnectedAt === undefined }))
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
  return { type: 'ROUND_START', frame: clue(room.playlist[round.index]), roundIndex: round.index, startAt: round.startAt, endAt: round.endAt, intro: round.intro, totalRounds: room.playlist.length, timerDuration: room.settings.timer }
}

export function revealEvent(room: Room) {
  const round = room.round!
  const frame = room.playlist[round.index]
  return { type: 'ROUND_FINISH_BROADCAST', revealedAnswer: frame.displayAnswer || frame.answer, revealedYear: frame.year, revealContent: frame.revealContent, tributeText: frame.tributeText, currentRoundWinners: round.winners, currentPlayIndex: round.index }
}

export function snapshot(room: Room, id: string) {
  const round = room.round
  return { kind: 'snapshot', seq: room.seq, playerId: id, roomCode: room.code, serverNow: Date.now(), phase: room.phase, players: players(room), settings: room.settings, chat: room.chat,
    round: round ? { ...roundEvent(room), finished: round.finished, pausedAt: round.pausedAt, winners: round.winners, hint: round.hints.includes(id) ? hint(room.playlist[round.index]) : undefined, reveal: round.finished ? revealEvent(room) : undefined } : null }
}

export function finishRound(room: Room) {
  if (!room.round || room.round.finished) return null
  room.round.finished = true
  return revealEvent(room)
}

function startRound(room: Room, index: number, startAt: number, intro?: MatchIntro) {
  room.round = { index, startAt, endAt: startAt + room.settings.timer * 1000, intro, pausedAt: null, winners: [], hints: [], finished: false }
  return roundEvent(room)
}

function matches(frame: Frame, guess: string) {
  return [frame.answer, ...frame.aliases || []].some(answer => FuzzyMatcher.isMatch(guess, answer))
}

export function applyCommand(room: Room, player: Player, command: Fields, now: number): { result?: Fields; events?: Fields[]; kick?: string; leave?: boolean; changed?: boolean } {
  const round = room.round
  switch (command.type) {
    case 'INTRO_READY':
      if (player.introReady || room.phase === 'playing') return {}
      player.introReady = true
      return { events: [roster(room)] }
    case 'UPDATE_HOST_SETTINGS':
      hostOnly(room, player)
      requireRoom(room.phase === 'lobby', 'Settings are locked during a match.', 409)
      room.settings = settingsFrom(command.settings)
      return { events: [{ type: 'UPDATE_HOST_SETTINGS', settings: room.settings }] }
    case 'GAME_START_COUNTDOWN': {
      hostOnly(room, player)
      requireRoom(room.phase !== 'playing', 'A match is already active.', 409)
      room.settings = settingsFrom(command.hostSettings || room.settings)
      room.playlist = choosePlaylist(room.settings)
      room.phase = 'playing'
      room.members.forEach(member => { member.score = 0 })
      const videoStartsAt = now + introLeadMs
      const intro = { videoStartsAt, countdownStartsAt: videoStartsAt + introVideoMs }
      return { events: [{ type: 'GAME_START_COUNTDOWN', totalRounds: room.playlist.length, hostSettings: room.settings, players: players(room) }, startRound(room, 0, intro.countdownStartsAt + introCountdownMs, intro)] }
    }
    case 'ROUND_FINISH_BROADCAST': {
      hostOnly(room, player)
      requireRoom(round && command.roundIndex === round.index, 'This round has already changed.', 409)
      requireRoom(!round.intro || now >= round.startAt, 'The match intro is still playing.', 409)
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
      room.phase = 'lobby'
      room.round = null
      room.playlist = []
      room.members.forEach(member => { member.score = 0 })
      return { events: [{ type: 'RETURN_LOBBY_BROADCAST' }] }
    case 'HOST_PAUSE_BROADCAST':
      hostOnly(room, player)
      requireRoom(round && !round.finished && typeof command.paused === 'boolean' && command.roundIndex === round.index, 'There is no active round.', 409)
      requireRoom(!round.intro || now >= round.startAt, 'The match intro is still playing.', 409)
      if (command.paused && round.pausedAt === null) round.pausedAt = now
      if (!command.paused && round.pausedAt !== null) {
        const pauseTime = now - round.pausedAt
        if (round.pausedAt < round.startAt) round.startAt += pauseTime
        round.endAt += pauseTime
        round.pausedAt = null
      }
      return { events: [{ type: 'HOST_PAUSE_BROADCAST', paused: round.pausedAt !== null, pausedAt: round.pausedAt, startAt: round.startAt, endAt: round.endAt }] }
    case 'SUBMIT_GUESS':
    case 'PLAYER_USED_HINT': {
      requireRoom(round && !round.finished && round.pausedAt === null && now >= round.startAt && now < round.endAt && command.roundIndex === round.index, 'This round is closed or has not started.', 409)
      const frame = room.playlist[round.index]
      if (command.type === 'PLAYER_USED_HINT') {
        requireRoom(!round.hints.includes(player.id), 'You already used your hint.', 409)
        round.hints.push(player.id)
        player.score -= 4
        return { events: [{ type: command.type, playerId: player.id, playerName: player.name, score: player.score }], result: { hint: hint(frame) } }
      }
      requireRoom(typeof command.guess === 'string' && command.guess.trim() && command.guess.length <= 100, 'Enter a guess of up to 100 characters.')
      if (round.winners.some(winner => winner.playerId === player.id)) return { result: { alreadyScored: true } }
      if (!matches(frame, command.guess)) return { result: { correct: false } }
      const position = round.winners.length + 1
      const points = [10, 7, 5][position - 1]
      player.score += points
      const winRecord = { playerId: player.id, playerName: player.name, avatar: player.avatar, position, points, timestamp: now }
      round.winners.push(winRecord)
      const events: Fields[] = [{ type: 'GUESS_CORRECT_BROADCAST', roundIndex: round.index, winRecord, score: player.score }]
      if (position === 3) events.push(finishRound(room)!)
      return { events, result: { correct: true, points } }
    }
    case 'PLAYER_KICKED':
      hostOnly(room, player)
      requireRoom(typeof command.targetPlayerId === 'string' && command.targetPlayerId !== player.id && room.members.some(member => member.id === command.targetPlayerId), 'Unknown player.')
      requireRoom(room.kicked.length < 128, 'Room removal limit reached.', 409)
      room.kicked.push(command.targetPlayerId)
      room.members = room.members.filter(member => member.id !== command.targetPlayerId)
      return { kick: command.targetPlayerId, events: [{ type: 'PLAYER_KICKED', targetPlayerId: command.targetPlayerId }, roster(room)] }
    case 'UPDATE_PLAYER_NAME':
      player.name = playerName(command.name)
      return { events: [roster(room)] }
    case 'PLAYER_LEAVE':
      return { leave: true }
    case 'CHAT_MESSAGE': {
      const { text, id } = fields(command.msg)
      requireRoom(typeof text === 'string' && text.trim() && text.length <= 300, 'Enter a message of up to 300 characters.')
      requireRoom(typeof id === 'string' && /^[\w-]{1,80}$/.test(id) && !room.chat.some(message => message.id === id), 'Invalid message ID.')
      if (room.phase === 'playing' && round && !round.finished && matches(room.playlist[round.index], text)) return { result: { hiddenSpoiler: true } }
      const msg = { id, senderId: player.id, senderName: player.name, senderAvatar: player.avatar, text, timestamp: now, likes: [], dislikes: [], isGuessed: !!round?.winners.some(winner => winner.playerId === player.id) }
      room.chat = [...room.chat, msg].slice(-50)
      return { events: [{ type: command.type, msg }] }
    }
    case 'CHAT_REACTION_UPDATE': {
      const msg = room.chat.find(message => message.id === command.msgId)
      requireRoom(msg && msg.senderId !== player.id, 'Unknown message or invalid reaction.')
      const likes = Array.isArray(command.likes) && command.likes.includes(player.id)
      const dislikes = Array.isArray(command.dislikes) && command.dislikes.includes(player.id)
      requireRoom(!(likes && dislikes), 'Choose one reaction.')
      msg.likes = msg.likes.filter(id => id !== player.id)
      msg.dislikes = msg.dislikes.filter(id => id !== player.id)
      if (likes) msg.likes.push(player.id)
      if (dislikes) msg.dislikes.push(player.id)
      return { events: [{ type: command.type, msgId: msg.id, likes: msg.likes, dislikes: msg.dislikes }] }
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
  if (room.round) room.round.finished = true
  room.phase = 'results'
  return { events: [{ type: 'GAME_OVER_BROADCAST', players: players(room) }] }
}

export function roster(room: Room) {
  return { type: 'ROOM_ROSTER', players: players(room), settings: room.settings }
}
