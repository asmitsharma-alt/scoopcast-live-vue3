import { mkdir, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import { chromium } from '@playwright/test'

const origin = new URL(process.env.SCOOPCAST_BENCHMARK_URL || 'http://127.0.0.1:4181').origin
const sampleCount = Number(process.env.SCOOPCAST_BENCHMARK_SAMPLES || 50)
if (!Number.isInteger(sampleCount) || sampleCount < 1 || sampleCount > 500) throw new Error('Choose 1–500 benchmark samples.')
const browser = await chromium.launch({ executablePath: process.env.SCOOPCAST_BROWSER })
const samples = { skip: [], pause: [], resume: [], score: [] }
const timeout = { timeout: 15000, polling: 25 }

async function instrument(page) {
  await page.evaluate(() => {
    window.benchmarkEvents = []
    const engine = MultiplayerEngine
    const receive = engine.handleIncomingEvent
    engine.handleIncomingEvent = function (event) {
      receive.call(this, event)
      window.benchmarkEvents.push({ type: event.type, seq: event.seq, at: performance.timeOrigin + performance.now() })
    }
  })
}

async function measure(sender, receiver, eventType, action, arg) {
  const lastSeq = await receiver.evaluate(() => window.benchmarkEvents.at(-1)?.seq || 0)
  const started = await sender.evaluate(({ action, arg }) => {
    const sent = performance.timeOrigin + performance.now()
    if (action === 'chatGuess') {
      document.getElementById('chatTextInput').value = arg
      ChatEngine.handleFormSubmit()
    } else {
      MultiplayerEngine[action](arg)
    }
    return sent
  }, { action, arg })
  const observed = await receiver.waitForFunction(({ eventType, lastSeq }) =>
    window.benchmarkEvents.find(event => event.seq > lastSeq && event.type === eventType), { eventType, lastSeq }, timeout)
  return (await observed.jsonValue()).at - started
}

try {
  const host = await browser.newPage()
  const guest = await browser.newPage()
  await host.goto(origin)
  await host.getByRole('button', { name: 'Create Room', exact: true }).click()
  await host.getByRole('button', { name: /CREATE ROOM & GET CODE/ }).click()
  await host.waitForFunction(() => MultiplayerEngine.isConnected, null, timeout)
  const room = await host.evaluate(() => MultiplayerEngine.roomCode)
  await guest.goto(`${origin}/?room=${room}`)
  await guest.locator('#joinRoomModal [data-avatar="vish"]').click()
  await guest.getByRole('button', { name: /ENTER ROOM/ }).click()
  await guest.waitForFunction(() => MultiplayerEngine.hasJoinedAck, null, timeout)
  await Promise.all([instrument(host), instrument(guest)])

  for (let trial = 0; trial < sampleCount; trial++) {
    const roundIndex = trial % 40
    if (roundIndex === 0) {
      if (trial) {
        await host.evaluate(() => MultiplayerEngine.finishGame())
        await host.locator('#winnerScreen').waitFor({ state: 'visible' })
      }
      await host.waitForFunction(() => MultiplayerEngine.canStartMatch(), null, timeout)
      await host.evaluate(() => MultiplayerEngine.startMatch())
    } else {
      await host.evaluate(() => MultiplayerEngine.hostNextRound())
    }
    await guest.waitForFunction(roundIndex => {
      const game = MultiplayerEngine
      return game.currentPlayIndex === roundIndex && !game.isRoundFinished && game.transport.now() >= game.roundStartsAt
    }, roundIndex, timeout)
    samples.pause.push(await measure(host, guest, 'HOST_PAUSE_BROADCAST', 'hostTogglePause'))
    await host.waitForFunction(() => MultiplayerEngine.isPaused && !MultiplayerEngine._pausePending, null, timeout)
    samples.resume.push(await measure(host, guest, 'HOST_PAUSE_BROADCAST', 'hostTogglePause'))
    const answer = await guest.evaluate(() => {
      const clue = MultiplayerEngine.currentClientFrame
      const section = GS.sections.find(section => section.id === clue.sectionId)
      return section.frames.find(frame => clue.content ? frame.content === clue.content : frame.plot === clue.plot).answer
    })
    samples.score.push(await measure(guest, host, 'GUESS_CORRECT_BROADCAST', 'chatGuess', answer))
    samples.skip.push(await measure(host, guest, 'ROUND_FINISH_BROADCAST', 'hostSkipRound'))
  }

  const summary = Object.fromEntries(Object.entries(samples).map(([action, values]) => {
    const sorted = [...values].sort((a, b) => a - b)
    return [action, { p50Ms: sorted[Math.ceil(sorted.length * 0.50) - 1], p95Ms: sorted[Math.ceil(sorted.length * 0.95) - 1] }]
  }))
  const report = { origin, measuredAt: new Date().toISOString(), sampleCount, method: 'Two independent browser contexts on one machine. Action invocation to event application in the receiving browser.', summary, samples }
  const output = process.env.SCOOPCAST_BENCHMARK_OUTPUT || 'artifacts/profiling/cloudflare-realtime-latency.json'
  await mkdir(dirname(output), { recursive: true })
  await writeFile(output, JSON.stringify(report, null, 2) + '\n')
  console.table(summary)
} finally {
  await browser.close()
}
