import { writeFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { PNG } from 'pngjs'
import pixelmatch from 'pixelmatch'

const options = { serviceWorkers: 'block', ignoreHTTPSErrors: true }
const original = 'http://127.0.0.1:4174'
const migrated = 'http://127.0.0.1:4175'
const screens = ['homeScreen', 'howToAnswerScreen', 'gameScreen', 'winnerScreen']

test.skip(!process.env.SCOOPCAST_BASELINE, 'Set SCOOPCAST_BASELINE to the original repository')

for (const [width, height] of [[1280,720], [1920,1080]]) {
  test('screen parity at ' + width + ' × ' + height, async ({ browser }, info) => {
    const contextOptions = { ...options, viewport: { width, height } }
    const contexts = await Promise.all([browser.newContext(contextOptions), browser.newContext(contextOptions)])
    try {
      const pages = await Promise.all(contexts.map(context => context.newPage()))
      await Promise.all(pages.map(async (page, index) => {
        await page.route(/cdn\.jsdelivr\.net|unpkg\.com/, route => route.abort())
        await page.goto([original, migrated][index] + '/?bypass_restrict=1', { waitUntil: 'domcontentloaded' })
        await page.waitForFunction(() => typeof UI !== 'undefined' && typeof GameController !== 'undefined')
        await page.evaluate(() => document.fonts.ready)
        // Compare layout with the original artwork in both builds.
        await page.addStyleTag({ content: ":root { --cinema-wallpaper: url('/bg/cinema_bg.webp') !important; }" })
        if (index === 1) {
          await page.addStyleTag({ content: ':root { --home-wallpaper: var(--cinema-wallpaper); --home-wallpaper-filter: blur(3.5px) saturate(0.92) brightness(0.96); --home-wallpaper-scrim: radial-gradient(circle at 50% 48%, rgba(255, 253, 245, 0.65) 0%, rgba(255, 253, 245, 0.35) 45%, rgba(20, 20, 20, 0.18) 100%); }' })
          await page.locator('.h-logo-img').evaluate(img => {
            img.src = '/bg/guess_the_frame.webp'
            img.width = img.height = 720
          })
        }
        await page.addStyleTag({ content: ':is(#parity#parity#parity, *), :is(#parity#parity#parity, *)::before, :is(#parity#parity#parity, *)::after {animation: none !important; transition: none !important; caret-color: transparent !important;} #winnerScreen .sb-avatar-mini img { image-rendering: pixelated !important; }' })
      }))
      const differences = {}
      for (const id of screens) {
        const screenshots = []
        for (const page of pages) {
          await page.evaluate(screen => UI.showScreen(screen), id)
          await page.evaluate(() => document.fonts.ready)
          await page.evaluate(async () => {
            window.scrollTo(0, 0)
            await Promise.all([...document.querySelectorAll('img')].filter(img => img.getAttribute('src') && img.getClientRects().length).map(img => img.decode().catch(() => {})))
            await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
          })
          await expect(page.locator('[data-scene-motion]')).toHaveCount(0)
          screenshots.push(PNG.sync.read(await page.screenshot()))
        }
        const [before, after] = screenshots
        const diff = new PNG({ width, height })
        differences[id] = pixelmatch(before.data, after.data, diff.data, width, height, { threshold: 0, includeAA: true })
        if (differences[id] > 0) {
          for (const [name, data] of Object.entries({ before, after, diff })) {
            const filename = info.outputPath(id + '-' + name + '.png')
            writeFileSync(filename, PNG.sync.write(data))
            await info.attach(id + '-' + name, { path: filename, contentType: 'image/png' })
          }
        }
      }
      expect(differences).toEqual(Object.fromEntries(screens.map(id => [id, 0])))
    } finally {
      await Promise.all(contexts.map(context => context.close()))
    }
  })
}

