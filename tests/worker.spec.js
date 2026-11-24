import { expect, test } from '@playwright/test'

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
  test.setTimeout(60_000)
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
    await connect(host, baseURL, roomCode, 'Host')
    await connect(guest, baseURL, roomCode, 'Guest')

    await send(guest, 'guest-start', { type: 'GAME_START_COUNTDOWN' })
    expect(await reply(guest, 'guest-start')).toMatchObject({ kind: 'error', message: 'Only the host can do that.' })
    await send(host, 'start', { type: 'GAME_START_COUNTDOWN', hostSettings: { timer: 60 } })
    expect(await reply(host, 'start')).toMatchObject({ kind: 'ack' })
    const round = await (await guest.waitForFunction(() => window.roomPackets.find(packet => packet.event?.type === 'ROUND_START')?.event)).jsonValue()
    expect(round.frame.answer).toBeUndefined()
    expect(round.frame.revealContent).toBeUndefined()
    await guest.waitForFunction(startAt => Date.now() >= startAt, round.startAt)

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
    expect(restored.players).toEqual(expect.arrayContaining([expect.objectContaining({ id: hostId, isHost: true }), expect.objectContaining({ id: guestId, score: -4 })]))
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
