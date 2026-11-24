import { expect, test } from '@playwright/test'

async function ready(page) {
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await expect.poll(() => page.evaluate(() => Boolean(window.GameController))).toBe(true)
}

async function observeSceneMotion(page) {
  await page.addInitScript(() => {
    window.sceneHistory = []
    new MutationObserver(records => {
      for (const { target } of records) {
        if (target.dataset.sceneMotion) window.sceneHistory.push({
          screen: target.id,
          kind: target.dataset.sceneMotion,
          flights: document.querySelectorAll('.scene-shared-flight').length,
        })
      }
    }).observe(document, { subtree: true, attributes: true, attributeFilter: ['data-scene-motion'] })
  })
}

function currentAnswer() {
  const clue = MultiplayerEngine.currentClientFrame
  return GS.sections.find(section => section.id === clue.sectionId).frames.find(frame =>
    clue.content ? frame.content === clue.content : frame.plot === clue.plot).answer
}

test('home, QR invite and multiplayer across separate browser sessions', async ({ page, browser, baseURL }) => {
  test.setTimeout(75000)
  await observeSceneMotion(page)
  const roundArtwork = []
  const trackArtwork = request => {
    if (/^\/(GUESSTHEFRAME|GUESSTHEEYES)\//.test(new URL(request.url()).pathname)) roundArtwork.push(request.url())
  }
  page.on('request', trackArtwork)
  await ready(page)
  await page.getByRole('button', { name: 'Create Room', exact: true }).press('Space')
  await expect(page.locator('#createRoomModal')).toBeVisible()
  await page.locator('#hostPlayerNameInput').fill('Host')
  await page.getByRole('button', { name: /CREATE ROOM & GET CODE/ }).click()
  await expect(page.locator('#playerLobbyScreen')).toBeVisible()
  await expect.poll(() => page.evaluate(() => sceneHistory)).toContainEqual({
    screen: 'playerLobbyScreen', kind: 'room', flights: 1,
  })
  await expect.poll(() => page.evaluate(() => MultiplayerEngine.isConnected), { timeout: 15000 }).toBe(true)
  const room = await page.evaluate(() => MultiplayerEngine.roomCode)
  expect(room).toMatch(/^[A-Z0-9]{4}$/)
  await page.evaluate(() => MultiplayerEngine.showQrCode())
  await expect(page.locator('#qrcodeCanvasContainer canvas')).toHaveJSProperty('width', 180)
  await page.locator('#qrModal .mp-modal-close').click()
  const guestContext = await browser.newContext()
  const guest = await guestContext.newPage()
  await observeSceneMotion(guest)
  guest.on('request', trackArtwork)
  const externalRoomRequests = []
  for (const player of [page, guest]) player.on('request', request => {
    if (/appwrite/i.test(new URL(request.url()).hostname)) externalRoomRequests.push(request.url())
  })
  await guest.goto('/?room=' + room, { waitUntil: 'domcontentloaded' })
  await expect(guest.locator('#joinRoomModal')).toBeVisible()
  await guest.locator('#joinPlayerNameInput').fill('Guest')
  await guest.getByRole('button', { name: /ENTER ROOM/ }).click()
  await expect.poll(() => page.evaluate(() => GS.players.some(p => p.name === 'Guest')), { timeout: 20000 }).toBe(true)
  await expect(guest.locator('#playerLobbyScreen')).toBeVisible()
  await expect.poll(() => guest.evaluate(() => sceneHistory)).toContainEqual({
    screen: 'playerLobbyScreen', kind: 'fade', flights: 0,
  })
  for (const playerPage of [page, guest]) {
    await playerPage.locator('#lobbyPlayerList [data-scene-player] img').evaluateAll(images => Promise.all(images.map(image => image.decode())))
  }
  expect(roundArtwork).toEqual([])
  await page.evaluate(() => {
    MultiplayerEngine.hostSettings.timer = 60
    MultiplayerEngine.hostSettings.roundsByMode = { frames: 2, plot: 0, eyes: 0 }
    MultiplayerEngine.startMatch()
  })
  await expect(guest.locator('#gameScreen')).toBeVisible({ timeout: 15000 })
  for (const playerPage of [page, guest]) {
    await expect.poll(() => playerPage.evaluate(() => sceneHistory)).toContainEqual({
      screen: 'gameScreen', kind: 'avatars', flights: 2,
    })
  }
  await expect.poll(() => roundArtwork.length).toBeGreaterThan(0)
  await guest.waitForFunction(() => MultiplayerEngine.transport?.now() >= MultiplayerEngine.roundStartsAt)
  await page.waitForFunction(() => Number.isFinite(MultiplayerEngine.roundStartsAt))
  const answer = await page.evaluate(currentAnswer)
  const startsAt = await page.evaluate(() => MultiplayerEngine.roundStartsAt)
  expect(await guest.evaluate(() => MultiplayerEngine.currentPlaylist[0].answer)).toBeUndefined()
  expect(await guest.evaluate(() => MultiplayerEngine.roundStartsAt)).toBe(startsAt)
  await guest.evaluate(answer => MultiplayerEngine.submitGuessDirect(answer), answer)
  for (const playerPage of [page, guest]) {
    await expect.poll(() => playerPage.evaluate(() => GS.players.find(p => p.name === 'Guest')?.score), { timeout: 12000 }).toBe(10)
  }
  await page.evaluate(() => MultiplayerEngine.requestHint())
  await expect.poll(() => guest.evaluate(() => GS.players.find(p => p.name === 'Host')?.score)).toBe(-4)
  await page.evaluate(() => MultiplayerEngine.hostTogglePause())
  await expect.poll(() => guest.evaluate(() => MultiplayerEngine.isPaused), { timeout: 12000 }).toBe(true)
  await guest.goto(baseURL, { waitUntil: 'domcontentloaded' })
  await guest.getByRole('button', { name: /REJOIN ACTIVE MATCH/ }).click()
  await expect.poll(() => guest.evaluate(() => MultiplayerEngine.hasJoinedAck && MultiplayerEngine.isPaused), { timeout: 15000 }).toBe(true)
  expect(await guest.evaluate(() => GS.players.find(p => p.name === 'Guest')?.score)).toBe(10)
  await page.evaluate(() => MultiplayerEngine.hostTogglePause())
  await expect.poll(() => guest.evaluate(() => MultiplayerEngine.isPaused), { timeout: 12000 }).toBe(false)
  await page.locator('#hfbSkipBtn').click()
  await expect(page.locator('#answerOverlay')).toHaveClass(/active/)
  await expect(guest.locator('#answerOverlay')).toHaveClass(/active/, { timeout: 12000 })
  await expect(guest.locator('#ansTitle')).toHaveText(await page.locator('#ansTitle').innerText())
  await page.locator('#ansNextRoundBtn').click()
  await expect.poll(() => guest.evaluate(() => MultiplayerEngine.currentPlayIndex), { timeout: 12000 }).toBe(1)
  expect(await guest.evaluate(() => MultiplayerEngine.currentClientFrame.answer)).toBeUndefined()
  await page.locator('#hfbSkipBtn').click()
  await expect(page.locator('#answerOverlay')).toHaveClass(/active/)
  await page.locator('#ansNextRoundBtn').click()
  for (const playerPage of [page, guest]) {
    await expect(playerPage.locator('#winnerScreen')).toBeVisible()
    await expect.poll(() => playerPage.evaluate(() => sceneHistory)).toContainEqual({
      screen: 'winnerScreen', kind: 'avatars', flights: 2,
    })
    await expect(playerPage.locator('.scene-shared-flight, [data-scene-motion]')).toHaveCount(0)
    await expect(playerPage.locator('#winnerScreen > .comic-winner-card')).toHaveCSS('animation-name', 'none')
  }
  expect(externalRoomRequests).toEqual([])
  await guestContext.close()
})

test('local round flow preserves expiry, judge scoring, frame, plot and eye reveals', async ({ page }) => {
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.clock.install()
  await ready(page)
  const expected = await page.evaluate(() => {
    GS.players = [{ name: 'Aman', score: 0, avatar: 'aman' }]
    GS.sections = GS.sections.map(section => ({ ...section, frames: section.frames.slice(0, 1) }))
    Object.assign(GS.settings, { timerDuration: 1, judgePhaseDuration: 1, answerRevealDuration: 1 })
    GameController.startGame()
    return { answers: GS.sections.map(section => section.frames[0].answer), judge: GS.settings.judgePoints }
  })
  await expect(page.locator('#gameScreen')).toBeVisible()
  for (let round = 0; round < expected.answers.length; round++) {
    for (let step = 0; step < 16; step++) {
      const phase = await page.evaluate(() => GS.currentPhase)
      if (phase === 'SCORING_PHASE') break
      await page.clock.runFor(800)
    }
    await expect.poll(() => page.evaluate(() => GS.currentPhase)).toBe('SCORING_PHASE')
    await expect(page.locator('#scoringAnswerTitle')).toHaveText(expected.answers[round])
    await page.locator('#scoringGrid button').first().dispatchEvent('click')
    await expect.poll(() => page.evaluate(() => GS.players[0].score)).toBe(expected.judge * (round + 1))
    await page.clock.runFor(1400)
  }
  await expect(page.locator('#winnerScreen')).toBeVisible()
  await expect(page.locator('#champName')).toHaveText('AMAN')
  await page.evaluate(() => GameController.playAgain())
  await expect(page.locator('#gameScreen')).toBeVisible()
  await expect.poll(() => page.evaluate(() => GS.players[0].score)).toBe(0)
  await page.evaluate(() => GameController.goHome())
  await page.clock.runFor(8000)
  await expect(page.locator('#homeScreen')).toBeVisible()
  await expect.poll(() => page.evaluate(() => GS.activeTimerId)).toBeNull()
  expect(errors).toEqual([])
})

for (const flow of ['local', 'host']) {
  test(flow + ' match goes directly to a shared result on equal scores', async ({ page }) => {
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    await ready(page)
    await page.evaluate(kind => {
      GS.players = [
        { name: 'Aman', score: 12, avatar: 'aman' },
        { name: 'Vish', score: 12, avatar: 'vish' },
        { name: 'Aziz', score: 5, avatar: 'aziz' },
      ]
      if (kind === 'local') GameController.endGame()
      else {
        MultiplayerEngine.isHost = true
        MultiplayerEngine.currentPlaylist = [GS.sections[0].frames[0]]
        MultiplayerEngine.currentPlayIndex = 0
        MultiplayerEngine.hostNextRound()
      }
    }, flow)
    await expect(page.locator('#winnerScreen')).toBeVisible()
    await expect(page.locator('#champName')).toHaveText('AMAN + VISH')
    await expect(page.locator('.sb-rank')).toHaveText(['1', '1', '3'])
    expect(errors).toEqual([])
  })
}

test('production shell and viewed frames reopen offline', async ({ context, page }) => {
  await ready(page)
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
    if (!navigator.serviceWorker.controller) {
      await new Promise(resolve => navigator.serviceWorker.addEventListener('controllerchange', resolve, { once: true }))
    }
    await FrameDisplay.preloadImage(GS.sections[0].frames[0].content)
  })
  await context.setOffline(true)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(page.locator('#homeScreen')).toBeVisible()
  await expect.poll(() => page.evaluate(() => Boolean(window.FrameDisplay))).toBe(true)
  expect(await page.evaluate(async () => Boolean(await FrameDisplay.preloadImage(GS.sections[0].frames[0].content)))).toBe(true)
})


test('phone layout supports hosting, starting and submitting a guess', async ({ page }) => {
  await observeSceneMotion(page)
  await page.setViewportSize({ width: 375, height: 667 })
  await ready(page)
  await expect(page.locator('.bg-backdrop')).toHaveCSS('background-image', /cinema_bg-mobile\.webp/)
  await page.getByRole('button', { name: 'Create Room', exact: true }).click()
  await page.locator('#hostPlayerNameInput').fill('Phone Host')
  await page.getByRole('button', { name: /CREATE ROOM & GET CODE/ }).click()
  const lobby = page.locator('#playerLobbyScreen')
  await expect(lobby).toBeVisible()
  await expect.poll(() => page.evaluate(() => sceneHistory)).toContainEqual({
    screen: 'playerLobbyScreen', kind: 'fade', flights: 0,
  })
  expect(await lobby.evaluate(el => el.scrollHeight > el.clientHeight)).toBe(true)
  await lobby.hover({ position: {x: 50, y: 220} })
  await page.mouse.wheel(0, 480)
  await expect.poll(() => lobby.evaluate(el => el.scrollTop)).toBeGreaterThan(0)
  const start = page.locator('#mobileLobbyStartBtn')
  await expect(start).toBeInViewport()
  await expect.poll(() => page.evaluate(() => MultiplayerEngine.isConnected), { timeout: 20000 }).toBe(true)
  await expect(start).toBeEnabled()
  await start.click()
  await expect(page.locator('#gameScreen')).toBeVisible({ timeout: 15000 })
  const input = page.locator('#mobileQuickInput')
  await expect(input).toBeVisible()
  await expect(input).toBeEnabled({ timeout: 15000 })
  const title = await page.evaluate(currentAnswer)
  await input.fill(title)
  await expect(page.locator('body')).toHaveClass(/mobile-typing/)
  await expect(input).toBeInViewport()
  await page.waitForFunction(() => MultiplayerEngine.transport?.now() >= MultiplayerEngine.roundStartsAt)
  await page.getByTitle('Submit Guess', { exact: true }).click()
  await expect.poll(() => page.evaluate(() => GS.players[0].score)).toBe(10)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375)
})

test('reduced motion keeps the results controls without launching confetti', async ({ page }) => {
  await observeSceneMotion(page)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await ready(page)
  await page.evaluate(() => {
    UI.showScreen('playerLobbyScreen')
    UI.showScreen('gameScreen')
    WinnerScreen.show(GS.players)
  })
  const winner = page.locator('#winnerScreen')
  await expect(winner).toBeVisible()
  await expect(winner.locator('.comic-winner-card')).toHaveCSS('animation-name', 'none')
  await expect(winner.getByRole('button', { name: /Play Again/i })).toBeVisible()
  await expect(winner.locator('.comic-confetti-piece')).toHaveCount(0)
  expect(await page.evaluate(() => sceneHistory)).toEqual([])
  await expect(page.locator('.scene-shared-flight, [data-scene-motion]')).toHaveCount(0)
})
