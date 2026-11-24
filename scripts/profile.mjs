import fs from 'node:fs/promises'
import { spawn } from 'node:child_process'
import { chromium } from '@playwright/test'

const baseline = process.env.SCOOPCAST_BASELINE
if (!baseline) throw new Error('Set SCOOPCAST_BASELINE to the reference build or repository path.')
const slowdownProfiles = process.env.SCOOPCAST_PROFILE_CPU ? [Number(process.env.SCOOPCAST_PROFILE_CPU)] : [1, 4]
const defaultOutputDir = 'artifacts/profiling'
const customOutput = process.env.SCOOPCAST_PROFILE_OUTPUT
const output = customOutput || `${defaultOutputDir}/performance-results.json`

const endpoints = { original: 'http://127.0.0.1:4174', vue: 'http://127.0.0.1:4181' }
const servers = []
for (const [name, endpoint] of Object.entries(endpoints)) {
  if (!(await fetch(endpoint).catch(() => null))?.ok) {
    const port = new URL(endpoint).port
    const args = name === 'original' ? ['scripts/serve.mjs', baseline, port] : ['scripts/serve-worker.mjs', port]
    const server = spawn(process.execPath, args, { stdio: 'ignore' })
    servers.push(server)
    for (let retry = 0; retry < 30; retry++) {
      if ((await fetch(endpoint).catch(() => null))?.ok) break
      await new Promise(resolve => setTimeout(resolve, 100))
    }
  }
}

const browser = await chromium.launch({ executablePath: process.env.SCOOPCAST_BROWSER })
const runs = []
const median = array => [...array].sort((a, b) => a - b)[Math.floor(array.length / 2)]
const round = value => Math.round(value * 10) / 10
async function profile(name, slowdown) {
  const context = await browser.newContext({
    viewport: { width: 1366, height: 768 },
    serviceWorkers: 'block',
    ignoreHTTPSErrors: true,
  })
  try {
    await context.addInitScript(() => {
      const trace = window.__trace = { lcp: 0, longTasks: [], frameIntervals: [], stages: [], mark: Infinity }
      new PerformanceObserver(list => {
        for (const entry of list.getEntries()) trace.lcp = entry.startTime
      }).observe({ type: 'largest-contentful-paint', buffered: true })
      new PerformanceObserver(list => {
        for (const entry of list.getEntries()) trace.longTasks.push({ start: entry.startTime, duration: entry.duration })
      }).observe({ type: 'longtask', buffered: true })
      let previous
      function sample(now) {
        if (previous != null && previous >= trace.mark) trace.frameIntervals.push(now - previous)
        previous = now
        window.requestAnimationFrame(sample)
      }
      window.requestAnimationFrame(sample)
    })

    const load = async (cold) => {
      const page = await context.newPage()
      const cdp = await context.newCDPSession(page)
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: slowdown })
      await page.goto(endpoints[name], { waitUntil: 'domcontentloaded', timeout: 25000 })
      await page.waitForFunction(() => typeof GameController !== 'undefined' && document.querySelector('#homeScreen'))
      await page.evaluate(() => document.fonts.ready)
      if (cold) await page.waitForFunction(() => window.__trace.lcp > 0, null, { timeout: 10000 })
      return { page, ...await page.evaluate(() => ({ lcp: window.__trace.lcp, readyMs: performance.now(), startupAvatars: performance.getEntriesByType('resource').filter(entry => /\/avvtar\//.test(new URL(entry.name).pathname)).length })) }
    }

    const cold = await load(true)
    await cold.page.close()
    const { page, readyMs: warmReadyMs } = await load(false)
    const coldLcp = cold.lcp
    await page.evaluate(async () => {
      const stage = name => window.__trace.stages.push({ name, start: performance.now() })
      window.__trace.mark = performance.now()
      stage('lobby')
      PlayerLobby.show()
      await new Promise(resolve => setTimeout(resolve, 450))
      stage('round')
      UI.showScreen('gameScreen')
      GS.settings.timerDuration = 1
      await GameController._showRoundUI()
      TC.startMain(() => {})
      await new Promise(resolve => setTimeout(resolve, 1050))
      stage('reveal')
      await GameController._showRevealUI()
      await new Promise(resolve => setTimeout(resolve, 400))
      stage('scoring')
      GameController._showScoringUI()
      const first = document.querySelector('#scoringGrid button')
      if (first) first.click()
      await new Promise(resolve => setTimeout(resolve, 260))
      stage('winner')
      SM.set(GS.PHASES.WINNER_SCREEN)
      WinnerScreen.show(GS.players)
      await new Promise(resolve => setTimeout(resolve, 1200))
    })
    const gameplay = await page.evaluate(() => {
      const trace = window.__trace
      const tasks = trace.longTasks.filter(task => task.start >= trace.mark)
      const intervals = trace.frameIntervals.sort((a, b) => a - b)
      const blockingByStage = Object.fromEntries(trace.stages.map(({ name }, index) => {
        const start = trace.stages[index].start
        const end = trace.stages[index + 1]?.start ?? Infinity
        const ms = tasks.filter(task => task.start >= start && task.start < end)
          .reduce((sum, task) => sum + Math.max(0, task.duration - 50), 0)
        return [name, ms]
      }))
      return {
        blockingByStage,
        longTaskCount: tasks.length,
        longTaskBlocking: tasks.reduce((sum, task) => sum + Math.max(0, task.duration - 50), 0),
        p95FrameInterval: intervals[Math.floor(intervals.length * 0.95)] || 0,
        over33msFrames: intervals.filter(value => value > 33.4).length,
      }
    })
    return { coldLcp, warmReadyMs, startupAvatars: cold.startupAvatars, ...gameplay }
  } finally {
    await context.close()
  }
}

try {
  for (const slowdown of slowdownProfiles) {
    for (let run = 0; run < 5; run++) {
      const order = run % 2 === 0 ? ['original', 'vue'] : ['vue', 'original']
      for (const name of order) {
        const result = await profile(name, slowdown)
        runs.push({ name, slowdown, run: run + 1, ...result })
        console.log(name, slowdown + 'x', 'run', run + 1, result)
      }
    }
  }
  const metrics = ['coldLcp', 'warmReadyMs', 'startupAvatars', 'longTaskCount', 'longTaskBlocking', 'p95FrameInterval', 'over33msFrames']
  const medians = slowdownProfiles.flatMap(slowdown => Object.keys(endpoints).map(name => ({
    name, slowdown,
    ...Object.fromEntries(metrics.map(metric => [metric, round(median(runs.filter(run => run.slowdown === slowdown && run.name === name).map(run => run[metric])))])),
  })))
  console.table(medians)
  if (!customOutput) await fs.mkdir(defaultOutputDir, { recursive: true })
  await fs.writeFile(output, JSON.stringify({ chromium: browser.version(), medians, runs }, null, 2) + '\n')
} finally {
  await browser.close()
  for (const server of servers) server.kill()
}

