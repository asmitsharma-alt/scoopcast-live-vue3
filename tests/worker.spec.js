import { expect, test } from '@playwright/test'
import { compileAnswerMatcher, compileMovieMatcher } from '../src/game/answerMatching.js'
import { sections } from '../src/game/catalog.js'

test('answer matching accepts title variants without crediting unrelated guesses', () => {
  expect(compileAnswerMatcher(['Amélie'])('AMELIE (2001)').correct).toBe(true)
  const eye = compileAnswerMatcher(['Emma Watson'])
  expect(eye('I think it’s Emma Waston').correct).toBe(true)
  expect(eye('Emma Stone').correct).toBe(false)
  expect(eye('I read an article about Emma Watson', true)).toEqual({ correct: false, spoiler: true })
  expect(compileAnswerMatcher(['Scene'])('Great scene', true)).toEqual({ correct: false, spoiler: false })
  expect(compileAnswerMatcher(['Dune Part Two'])('Dune III').correct).toBe(false)
  expect(compileAnswerMatcher(['Spirited Away', 'Sen to Chihiro no Kamikakushi'])('Sen to Chihiro no Kamikakushi').correct).toBe(true)
  expect(compileAnswerMatcher(['418'])('448').correct).toBe(false)
})

test('movie keywords accept franchise names and severe typos without scoring unrelated chat', () => {
  const cases = [
    ['Captain America: The Winter Soldier', ['winter', 'Solider', 'Soljer', 'Soldr', 'Solder', 'Kaptan', 'Capten', 'Captin', 'America'], ['the']],
    ['Avengers: Infinity War', ['War', 'Warr', 'Infinety', 'Infnty', 'Infniti', 'Avngrs', 'Avanjars', 'Avenjers', 'Avgers'], ['was', 'war 2']],
    ['Avengers: Age of Ultron', ['age', 'untron', 'Avengers', 'Altran', 'Ultrn', 'Ultronn'], ['of']],
    ['Captain America: Civil War', ['Civel', 'war', 'Captain America'], ['and']],
    ['Black Panther', ['Blak', 'Pantr', 'Panter', 'Penther'], ['and']],
    ['The Fantastic Four: First Steps', ['first', 'steps', 'Fantastic Four'], ['the']],
    ['Thor: Ragnarok', ['Ragnrk', 'Ragnarog', 'Ragnok', 'Thorrr'], ['Hulk']],
    ['Spider-Man: Across the Spider-Verse', ['Across', 'Verse', 'Spiderverse', 'Spider-Man'], ['and']],
    ['Guardians of the Galaxy Vol. 3', ['GOTG 3', 'galaxy three', 'GOTG'], ['3', 'GOTG 2']],
    ['Iron Man 2', ['iron two', 'Iron Man', 'Iron', 'ironman'], ['Iron Man 3', '2']],
  ]
  for (const [title, valid, invalid] of cases) {
    const match = compileMovieMatcher(title)
    for (const word of valid) expect(match(word, true), word).toEqual({ correct: true, spoiler: true })
    for (const word of invalid) expect(match(word).correct, word).toBe(false)
  }
  for (const section of sections.slice(0, 2)) {
    for (const frame of section.frames) {
      const match = compileMovieMatcher(frame.answer)
      expect(match(frame.answer).correct).toBe(true)
      for (const wrong of ['Nice to meet everyone!', 'Casablanca', 'Frozen', 'Jumanji', 'Interstellar', 'the', 'and', 'of', 'hello']) {
        expect(match(wrong).correct, frame.answer + ' / ' + wrong).toBe(false)
      }
    }
  }
})

async function connect(page, origin, roomCode, name) {
  await page.goto(origin)
  return page.evaluate(({ roomCode, name }) => new Promise((resolve, reject) => {
    const url = new URL(`/ws/${roomCode}`, location.href)
    url.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:'
    const socket = window.roomSocket = new WebSocket(url)
    window.roomPackets = []
    socket.addEventListener('open', () => socket.send(JSON.stringify({ kind: 'join', name })))
    socket.addEventListener('error', () => reject(new Error('WebSocket upgrade failed')))
    socket.addEventListener('message', ({ data }) => {
      const packet = JSON.parse(data)
      window.roomPackets.push(packet)
      if (packet.kind === 'snapshot') resolve(packet)
      if (packet.kind === 'error' && !packet.id) reject(new Error(packet.message))
    })
  }), { roomCode, name })
}

async function beginSession(page, origin) {
  const response = await page.request.post(`${origin}/api/session`, { headers: { Origin: origin } })
  expect(response.ok()).toBe(true)
  return (await response.json()).playerId
}

async function send(page, id, command) {
  await page.evaluate(({ id, command }) => window.roomSocket.send(JSON.stringify({ kind: 'command', id, command })), { id, command })
}

async function reply(page, id, count = 1) {
  return (await page.waitForFunction(({ id, count }) => {
    const matching = window.roomPackets.filter(packet => packet.id === id)
    return matching.length >= count && matching.at(-1)
  }, { id, count })).jsonValue()
}

test('room authority isolates private data and deduplicates commands across reconnect', async ({ browser, baseURL }) => {
  test.setTimeout(90_000)
  const host = await browser.newPage()
  const guest = await browser.newPage()
  try {
    const invalid = await guest.request.post(`${baseURL}/api/session`, { headers: { Origin: 'https://example.com' } })
    expect(invalid.status()).toBe(403)
    const hostId = await beginSession(host, baseURL)
    const guestId = await beginSession(guest, baseURL)
    const created = await host.request.post(`${baseURL}/api/rooms`, { headers: { Origin: baseURL }, data: { name: 'Host' } })
    expect(created.status()).toBe(201)
    const { roomCode } = await created.json()
    const lobby = await connect(host, baseURL, roomCode, 'Host')
    await connect(guest, baseURL, roomCode, 'Guest')
    expect(lobby.players[0]).toMatchObject({ connected: true, loaded: false })
    expect(lobby.preload.paths.length).toBeGreaterThan(0)
    expect(lobby.round).toBeNull()

    await send(guest, 'guest-start', { type: 'GAME_START_COUNTDOWN' })
    expect(await reply(guest, 'guest-start')).toMatchObject({ kind: 'error', message: 'Only the host can do that.' })
    const frameStatus = { type: 'ROOM_ASSET_STATUS', version: lobby.preload.version, status: 'ready' }
    await send(host, 'host-ready', frameStatus)
    expect(await reply(host, 'host-ready')).toMatchObject({ kind: 'ack' })
    await send(guest, 'guest-failed', { ...frameStatus, status: 'failed' })
    expect(await reply(guest, 'guest-failed')).toMatchObject({ kind: 'ack' })
    await send(host, 'start-before-ready', { type: 'GAME_START_COUNTDOWN' })
    expect(await reply(host, 'start-before-ready')).toMatchObject({ kind: 'error', message: 'Wait for all connected players to load the frames.' })
    await send(guest, 'guest-stale', { ...frameStatus, version: 'old' })
    expect(await reply(guest, 'guest-stale')).toMatchObject({ kind: 'error' })
    await send(guest, 'guest-ready', frameStatus)
    expect(await reply(guest, 'guest-ready')).toMatchObject({ kind: 'ack' })
    await send(host, 'start', { type: 'GAME_START_COUNTDOWN', hostSettings: { timer: 60 } })
    expect(await reply(host, 'start')).toMatchObject({ kind: 'ack' })
    const round = await (await guest.waitForFunction(() => window.roomPackets.find(packet => packet.event?.type === 'ROUND_START')?.event)).jsonValue()
    expect(round.frame.answer).toBeUndefined()
    expect(round.frame.revealContent).toBeUndefined()
    expect(round.intro).toBeUndefined()
    expect(round.endAt - round.startAt).toBe(60_000)
    await guest.evaluate(() => window.roomSocket.send(JSON.stringify({ kind: 'snapshot' })))
    const playingSnapshot = await (await guest.waitForFunction(() =>
      window.roomPackets.find(packet => packet.kind === 'snapshot' && packet.phase === 'playing')
    )).jsonValue()
    expect(playingSnapshot.round).toMatchObject({ startAt: round.startAt, endAt: round.endAt })

    const { answer } = sections.find(section => section.id === round.frame.sectionId)
      .frames.find(frame => frame.content === round.frame.content)
    const guess = { type: 'CHAT_MESSAGE', roundIndex: 0, msg: { id: 'correct-guess', text: answer } }
    await send(host, 'score', guess)
    const scored = await reply(host, 'score')
    expect(scored.result).toEqual({ correct: true, points: 10 })
    await send(host, 'score', guess)
    expect(await reply(host, 'score', 2)).toEqual(scored)
    await send(host, 'repeat-answer', { ...guess, msg: { id: 'repeat-answer', text: answer } })
    expect((await reply(host, 'repeat-answer')).result).toEqual({ hiddenSpoiler: true })
    await send(guest, 'ordinary-chat', { ...guess, msg: { id: 'ordinary-chat', text: 'Nice to meet everyone!' } })
    expect((await reply(guest, 'ordinary-chat')).result).toEqual({ correct: false })

    const hintCommand = { type: 'PLAYER_USED_HINT', roundIndex: 0 }
    await send(guest, 'hint', hintCommand)
    const first = await reply(guest, 'hint')
    expect(first.result.hint).toBeTruthy()
    await send(guest, 'hint', hintCommand)
    expect(await reply(guest, 'hint', 2)).toEqual(first)
    const publicHint = await (await host.waitForFunction(() => window.roomPackets.find(packet => packet.event?.type === 'PLAYER_USED_HINT')?.event)).jsonValue()
    expect(publicHint).toMatchObject({ playerId: guestId, score: -4 })
    expect(publicHint.hint).toBeUndefined()

    await send(host, 'pause', { type: 'HOST_PAUSE_BROADCAST', paused: true, roundIndex: 0 })
    expect(await reply(host, 'pause')).toMatchObject({ kind: 'ack' })
    await guest.evaluate(() => window.roomSocket.close())
    await expect.poll(() => host.evaluate(() => window.roomPackets.at(-1)?.event?.players?.some(player => player.name === 'Guest' && !player.loaded))).toBe(true)
    // A paused room has no active round callback and can hibernate while its host socket stays open.
    await guest.waitForTimeout(11_000)
    const restored = await connect(guest, baseURL, roomCode, 'Guest')
    expect(restored.players).toEqual(expect.arrayContaining([expect.objectContaining({ id: hostId, isHost: true, score: 10 }), expect.objectContaining({ id: guestId, score: -4 })]))
    expect(restored.chat.map(message => message.id)).toEqual(['ordinary-chat'])
    expect(restored.round.pausedAt).toBeGreaterThan(0)
    expect(restored.round.hint).toBe(first.result.hint)
    await send(guest, 'hint', hintCommand)
    expect(await reply(guest, 'hint')).toEqual(first)
    await host.evaluate(() => window.roomSocket.close())
    await expect.poll(() => guest.evaluate(guestId => window.roomPackets.at(-1)?.event?.players?.some(player => player.id === guestId && player.isHost), guestId), { timeout: 32_000 }).toBe(true)
  } finally {
    await Promise.all([host.close(), guest.close()])
  }
})
