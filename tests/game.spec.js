import { expect, test } from '@playwright/test'

async function ready(page) {
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await expect.poll(() => page.evaluate(() => Boolean(window.GameController))).toBe(true)
}

function currentAnswer() {
  const clue = MultiplayerEngine.currentClientFrame
  return GS.sections.find(section => section.id === clue.sectionId).frames.find(frame =>
    clue.content ? frame.content === clue.content : frame.plot === clue.plot).answer
}

test('home, QR invite and multiplayer across separate browser sessions', async ({ page, browser, baseURL }) => {
  test.setTimeout(75000)
  const roundArtwork = []
  const trackArtwork = request => {
    if (/^\/(GUESSTHEFRAME|GUESSTHEEYES)\//.test(new URL(request.url()).pathname)) roundArtwork.push(request.url())
  }
  page.on('request', trackArtwork)
  await ready(page)
  await expect(page.locator('.bg-backdrop')).toHaveCSS('background-image', /cinema_bg-mobile\.webp/)
  await page.getByRole('button', { name: /how many can you guess\?/i }).click()
  await expect(page.getByRole('dialog', { name: 'Marvel movie clues' })).toBeVisible()
  await page.getByRole('button', { name: 'Close movie clues' }).click()
  await page.getByRole('button', { name: 'Create Room', exact: true }).press('Space')
  await expect(page.locator('#createRoomModal')).toBeVisible()
  await expect(page.locator('#createRoomModal input')).toHaveCount(0)
  await page.locator('#createRoomModal [data-avatar="amish"]').click()
  await page.getByRole('button', { name: /CREATE ROOM & GET CODE/ }).click()
  await expect(page.locator('#playerLobbyScreen')).toBeVisible()
  await expect(page.locator('#playerLobbyScreen > main')).toHaveCSS('animation-name', 'none')
  await expect.poll(() => page.evaluate(() => MultiplayerEngine.isConnected), { timeout: 15000 }).toBe(true)
  const room = await page.evaluate(() => MultiplayerEngine.roomCode)
  expect(room).toMatch(/^[A-Z0-9]{4}$/)
  await page.evaluate(() => MultiplayerEngine.showQrCode())
  await expect(page.locator('#qrcodeCanvasContainer canvas')).toHaveJSProperty('width', 180)
  await page.locator('#qrModal .mp-modal-close').click()
  const guestContext = await browser.newContext({ serviceWorkers: 'block' })
  const guest = await guestContext.newPage()
  const guestSubmissions = []
  let heldFrame
  let releaseFrame
  const frameGate = new Promise(resolve => { releaseFrame = resolve })
  let failedRequests = 0
  let recoveredFrame
  let recoveredRequests = 0
  await guest.route(/\/GUESSTHEFRAME\/.*\.webp$/, async route => {
    const url = route.request().url()
    heldFrame ??= url
    if (url === heldFrame && failedRequests < 3) {
      failedRequests++
      await frameGate
      return route.abort()
    }
    if (url !== heldFrame && !recoveredFrame) {
      recoveredFrame = url
      recoveredRequests++
      return route.abort()
    }
    if (url === recoveredFrame) recoveredRequests++
    await route.continue()
  })
  guest.on('websocket', socket => socket.on('framesent', ({ payload }) => {
    if (typeof payload !== 'string' || payload === 'ping') return
    const { command } = JSON.parse(payload)
    if (['CHAT_MESSAGE', 'SUBMIT_GUESS'].includes(command?.type)) guestSubmissions.push(command.type)
  }))
  guest.on('request', trackArtwork)
  const externalRoomRequests = []
  for (const player of [page, guest]) player.on('request', request => {
    if (/appwrite/i.test(new URL(request.url()).hostname)) externalRoomRequests.push(request.url())
  })
  await guest.addInitScript(() => {
    localStorage.setItem('gtf_player_avatar', 'ayush')
    localStorage.setItem('gtf_player_name', 'Old custom name')
  })
  await guest.goto('/?room=' + room, { waitUntil: 'domcontentloaded' })
  await expect(guest.locator('#joinRoomModal')).toBeVisible()
  await expect(guest.locator('#joinRoomModal input')).toHaveCount(1)
  await expect(guest.locator('#joinRoomModal [data-avatar="vish"]')).toHaveClass(/selected/)
  await guest.getByRole('button', { name: /ENTER ROOM/ }).click()
  await expect.poll(() => page.evaluate(() => GS.players.some(p => p.name === 'Vish')), { timeout: 20000 }).toBe(true)
  await expect(guest.locator('#playerLobbyScreen')).toBeVisible()
  await expect(guest.locator('#playerLobbyScreen > main')).toHaveCSS('animation-name', 'none')
  for (const playerPage of [page, guest]) {
    await playerPage.locator('#lobbyPlayerList [data-scene-player] img').evaluateAll(images => Promise.all(images.map(image => image.decode())))
  }
  const start = page.locator('#lobbyStartBtn')
  await expect.poll(() => Boolean(heldFrame)).toBe(true)
  await expect(start).toBeDisabled()
  await expect(guest.locator('#lobbyFrameStatus')).toContainText('Loading frames')
  // The held download must not stall the rest of the queue or the host.
  await expect.poll(() => guest.evaluate(() => {
    const { paths } = MultiplayerEngine._framePreload.manifest
    return paths.filter(path => !GS.imageCache.get(path)?.naturalWidth).length
  }), { timeout: 10000 }).toBe(1)
  await expect.poll(() => page.evaluate(() => MultiplayerEngine._framePreload.state)).toBe('ready')
  const beforeRetry = roundArtwork.length
  releaseFrame()
  await expect(guest.locator('#lobbyFrameStatus')).toContainText('Could not prepare the frames')
  await expect(page.locator('#lobbyPlayerList')).toContainText('Frame load failed')
  await expect(start).toBeDisabled()
  await guest.getByRole('button', { name: 'Retry loading frames' }).click()
  await expect(start).toBeEnabled({ timeout: 20000 })
  const manifest = await guest.evaluate(() => MultiplayerEngine._framePreload.manifest.paths)
  expect(roundArtwork).toEqual(expect.arrayContaining(manifest.map(path => new URL(path, baseURL).href)))
  expect(recoveredRequests).toBe(2)
  expect(roundArtwork.slice(beforeRetry)).toEqual([heldFrame, heldFrame, heldFrame])
  await page.evaluate(() => {
    MultiplayerEngine.hostSettings.timer = 60
    MultiplayerEngine.hostSettings.roundsByMode = { frames: 2, plot: 0, eyes: 0 }
  })
  const clickedAt = Date.now()
  await start.click()
  for (const [beat, phrase] of [[3, 'LET’S SEE'], [2, 'WHO’S THE'], [1, 'REAL MARVEL FAN!']]) {
    await Promise.all([page, guest].map(async player => {
      await expect(player.locator('.countdown h2')).toHaveText(phrase)
      await expect(player.locator('.countdown strong')).toHaveText(String(beat))
      await expect(player.locator('#gameScreen')).toBeHidden()
    }))
  }
  await Promise.all([page, guest].map(player => expect(player.locator('#gameScreen')).toBeVisible({ timeout: 12000 })))
  expect(Date.now() - clickedAt).toBeGreaterThanOrEqual(2900)
  for (const playerPage of [page, guest]) {
    await expect(playerPage.locator('#gameScreen')).toHaveCSS('animation-name', 'none')
    await expect(playerPage.locator('#leaderboard img[alt="Amish"]')).toHaveAttribute('src', 'avvtar/amish-hero.svg')
    await expect(playerPage.locator('#leaderboard img[alt="Vish"]')).toHaveAttribute('src', 'avvtar/vish-hero.svg')
  }
  await expect.poll(() => roundArtwork.length).toBeGreaterThan(0)
  await expect(guest.locator('#gameScreen')).toBeVisible()
  await guest.waitForFunction(() => MultiplayerEngine.transport?.now() >= MultiplayerEngine.roundStartsAt)
  await page.waitForFunction(() => Number.isFinite(MultiplayerEngine.roundStartsAt))
  // A new clock sample must adjust the countdown while the same round is running.
  const beforeCorrection = Number(await guest.locator('#timerTxt').textContent())
  await guest.evaluate(() => {
    const transport = MultiplayerEngine.transport
    const now = transport.now
    window.restoreRoomClock = () => { transport.now = now }
    transport.now = () => now() + 8000
  })
  try {
    await expect.poll(async () => Number(await guest.locator('#timerTxt').textContent())).toBeLessThanOrEqual(beforeCorrection - 7)
  } finally {
    await guest.evaluate(() => window.restoreRoomClock())
  }
  const answer = await page.evaluate(currentAnswer)
  await expect(page.locator('#imageContainer .frame-image.loaded')).toHaveJSProperty('fetchPriority', 'high')
  expect(await guest.evaluate(() => {
    const image = GS.imageCache.get(MultiplayerEngine.currentClientFrame.content)
    return image?.complete && image.naturalWidth > 0 && image === document.querySelector('#imageContainer .frame-image.loaded')
  })).toBe(true)
  const startsAt = await page.evaluate(() => MultiplayerEngine.roundStartsAt)
  expect(await guest.evaluate(() => MultiplayerEngine.currentPlaylist[0].answer)).toBeUndefined()
  expect(await guest.evaluate(() => MultiplayerEngine.roundStartsAt)).toBe(startsAt)
  const guestChat = guest.locator('#chatTextInput')
  const guestStatus = guest.locator('#chatSubmitStatus')
  const ordinaryChat = 'Nice to meet everyone!'
  await guestChat.fill(ordinaryChat)
  await guestChat.press('Enter')
  for (const playerPage of [page, guest]) {
    await expect(playerPage.locator('#liveChatStream .chat-msg-text').getByText(ordinaryChat, { exact: true })).toHaveCount(1)
  }

  await guestChat.fill(answer)
  await guestChat.press('Enter')
  await expect(guestStatus).toHaveText('Correct! +10 pts')
  for (const playerPage of [page, guest]) {
    await expect.poll(() => playerPage.evaluate(() => GS.players.find(p => p.name === 'Vish')?.score), { timeout: 12000 }).toBe(10)
    await expect(playerPage.locator('#liveChatStream .chat-msg-winner')).toContainText('Vish guessed the answer!')
    await expect(playerPage.locator('#liveChatStream .chat-msg-text').getByText(answer, { exact: true })).toHaveCount(0)
  }

  await guestChat.fill(answer)
  await guestChat.press('Enter')
  await expect(guestStatus).toHaveText('Answer hidden until the reveal.')
  expect(guestSubmissions).toEqual(['CHAT_MESSAGE', 'CHAT_MESSAGE', 'CHAT_MESSAGE'])
  await page.evaluate(() => MultiplayerEngine.requestHint())
  await expect.poll(() => guest.evaluate(() => GS.players.find(p => p.name === 'Amish')?.score)).toBe(-4)
  await page.evaluate(() => MultiplayerEngine.hostTogglePause())
  await expect.poll(() => guest.evaluate(() => MultiplayerEngine.isPaused), { timeout: 12000 }).toBe(true)
  await guest.goto(baseURL, { waitUntil: 'domcontentloaded' })
  await guest.getByRole('button', { name: /REJOIN ACTIVE MATCH/ }).click()
  await expect.poll(() => guest.evaluate(() => MultiplayerEngine.hasJoinedAck && MultiplayerEngine.isPaused), { timeout: 15000 }).toBe(true)
  expect(await guest.evaluate(() => GS.players.find(p => p.name === 'Vish')?.score)).toBe(10)
  await page.evaluate(() => MultiplayerEngine.hostTogglePause())
  await expect.poll(() => guest.evaluate(() => MultiplayerEngine.isPaused), { timeout: 12000 }).toBe(false)
  const intro = page.locator('#roundIntroOv')
  await expect(intro).not.toHaveClass(/\bon\b/)
  await intro.evaluate(element => element.classList.add('on'))
  const skip = await page.locator('#hfbSkipBtn').boundingBox()
  await page.mouse.click(skip.x + skip.width - 3, skip.y + skip.height / 2)
  await expect(page.locator('#answerOverlay')).toHaveClass(/active/)
  await expect(intro).toHaveClass(/\bon\b/)
  await expect(guest.locator('#answerOverlay')).toHaveClass(/active/, { timeout: 12000 })
  const revealedTitle = await page.locator('#ansTitle').textContent()
  await expect(guest.locator('#ansTitle')).toHaveText(revealedTitle)
  await expect(guest.locator('#liveChatStream .chat-msg-reveal')).toContainText(revealedTitle)
  const next = await page.locator('#ansNextRoundBtn').boundingBox()
  await page.mouse.click(next.x + next.width - 3, next.y + next.height / 2)
  await expect.poll(() => guest.evaluate(() => MultiplayerEngine.currentPlayIndex), { timeout: 12000 }).toBe(1)
  expect(await guest.evaluate(() => MultiplayerEngine.currentClientFrame.answer)).toBeUndefined()
  await page.locator('#hfbSkipBtn').click()
  await expect(page.locator('#answerOverlay')).toHaveClass(/active/)
  await page.locator('#ansNextRoundBtn').click()
  for (const playerPage of [page, guest]) {
    await expect(playerPage.locator('#winnerScreen')).toBeVisible()
    await expect(playerPage.locator('#winnerScreen')).toHaveCSS('animation-name', 'none')
    await expect(playerPage.locator('#winnerScreen > .comic-winner-card')).toHaveCSS('animation-name', 'none')
  }
  expect(externalRoomRequests).toEqual([])
  await guestContext.close()
})

test('local round flow preserves expiry, judge scoring, frame, plot and eye reveals', async ({ page }) => {
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.clock.install()
  await page.route(url => decodeURIComponent(url.pathname).startsWith('/GUESSTHEEYES/') &&
    !decodeURIComponent(url.pathname).endsWith(' copy.webp'), route => route.abort())
  await ready(page)
  const expected = await page.evaluate(() => {
    GS.players = [{ name: 'Aman', score: 0, avatar: 'aman' }]
    GS.sections = GS.sections.map(section => ({ ...section, frames: section.frames.slice(0, 1) }))
    Object.assign(GS.settings, { timerDuration: 1, judgePhaseDuration: 1, answerRevealDuration: 1 })
    GameController.startGame()
    return { answers: GS.sections.map(section => section.frames[0].answer), judge: GS.settings.judgePoints }
  })
  await expect(page.locator('#gameScreen')).toBeVisible()
  await page.evaluate(() => {
    document.getElementById('chatTextInput').value = 'Local chat is ready'
    document.getElementById('chatInputForm').requestSubmit()
  })
  await expect(page.locator('#liveChatStream .chat-msg-text')).toHaveText('Local chat is ready')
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
        { name: 'Amish', score: 2, avatar: 'amish' },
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
    await expect(page.locator('#champAvatarWrap img')).toHaveCount(2)
    await expect(page.getByAltText('Aman', { exact: true }).and(page.locator('#champAvatarWrap img'))).toHaveAttribute('src', 'avvtar/aman-hero.svg')
    await expect(page.getByAltText('Vish', { exact: true }).and(page.locator('#champAvatarWrap img'))).toHaveAttribute('src', 'avvtar/vish-hero.svg')
    await expect(page.locator('#silverName')).toHaveText('AZIZ')
    await expect(page.locator('#bronzeName')).toHaveText('AMISH')
    await expect(page.locator('.sb-rank')).toHaveText(['1', '1', '2', '3'])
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
  await page.setViewportSize({ width: 375, height: 667 })
  await ready(page)
  await expect(page.locator('.bg-backdrop')).toHaveCSS('background-image', /cinema_bg-mobile\.webp/)
  expect(await page.locator('.h-logo-img').evaluate(async img => {
    await img.decode()
    return img.naturalWidth
  })).toBe(720)
  await page.getByRole('button', { name: 'Create Room', exact: true }).click()
  await page.getByRole('button', { name: /CREATE ROOM & GET CODE/ }).click()
  const lobby = page.locator('#playerLobbyScreen')
  await expect(lobby).toBeVisible()
  await expect(page.locator('#playerLobbyScreen > main')).toHaveCSS('animation-name', 'none')
  expect(await lobby.evaluate(el => el.scrollHeight > el.clientHeight)).toBe(true)
  await lobby.hover({ position: {x: 50, y: 220} })
  await page.mouse.wheel(0, 480)
  await expect.poll(() => lobby.evaluate(el => el.scrollTop)).toBeGreaterThan(0)
  const start = page.locator('#mobileLobbyStartBtn')
  await expect(start).toBeInViewport()
  await expect.poll(() => page.evaluate(() => MultiplayerEngine.isConnected), { timeout: 20000 }).toBe(true)
  await expect(start).toBeEnabled({ timeout: 20000 })
  await page.evaluate(() => {
    MultiplayerEngine.hostSettings.roundsByMode = { frames: 1, plot: 1, eyes: 0 }
  })
  await start.click()
  await expect(page.locator('#howToAnswerScreen')).toBeVisible()
  await expect(page.locator('.countdown h2')).toBeInViewport({ ratio: 1 })
  await expect(page.locator('#gameScreen')).toBeVisible({ timeout: 16000 })
  await expect(page.locator('#matchIntro')).toHaveCount(0)
  const input = page.locator('#mobileQuickInput')
  await expect(input).toBeVisible()
  await expect(input).toBeEnabled({ timeout: 15000 })
  const title = await page.evaluate(currentAnswer)
  await input.fill(title)
  await expect(page.locator('body')).toHaveClass(/mobile-typing/)
  await page.evaluate(() => {
    Object.defineProperty(visualViewport, 'height', { configurable: true, value: 260 })
    Object.defineProperty(visualViewport, 'offsetTop', { configurable: true, value: 110 })
    visualViewport.dispatchEvent(new Event('resize'))
  })
  await expect(page.locator('body')).toHaveClass(/keyboard-visible/)
  await expect(page.locator('.compact-round-timer')).toBeVisible()
  await expect(page.locator('#imageContainer .frame-image.loaded')).toBeVisible()
  const fitsAboveKeyboard = selector => page.locator(selector).evaluate(element => {
    const { top, bottom, height } = element.getBoundingClientRect()
    return height > 0 && top >= visualViewport.offsetTop && bottom <= visualViewport.offsetTop + visualViewport.height
  })
  await expect.poll(() => fitsAboveKeyboard('.compact-round-timer')).toBe(true)
  await expect.poll(() => fitsAboveKeyboard('#imageContainer .frame-image.loaded')).toBe(true)
  await expect.poll(() => fitsAboveKeyboard('#mobileQuickInput')).toBe(true)
  await page.waitForFunction(() => MultiplayerEngine.transport?.now() >= MultiplayerEngine.roundStartsAt)
  await page.evaluate(() => {
    document.getElementById('mobileQuickForm').addEventListener('submit', () => {
      window.statusOnGuessSubmit = document.getElementById('mobileGuessStatus').textContent
    }, { once: true })
  })
  await page.getByTitle('Submit Guess', { exact: true }).click()
  expect(await page.evaluate(() => window.statusOnGuessSubmit)).toBe('Checking…')
  await expect(page.locator('#mobileGuessStatus')).toHaveText('Correct! +10 pts')
  await expect.poll(() => page.evaluate(() => GS.players[0].score)).toBe(10)
  await page.evaluate(() => {
    delete visualViewport.height
    delete visualViewport.offsetTop
    visualViewport.dispatchEvent(new Event('resize'))
  })
  await input.focus()
  await page.evaluate(() => MultiplayerEngine.hostSkipRound())
  await expect(page.locator('#answerOverlay')).toHaveClass(/active/)
  await expect(input).not.toBeFocused()
  const next = page.locator('#ansNextRoundBtn')
  await expect.poll(() => next.evaluate(button => {
    const box = button.getBoundingClientRect()
    return document.elementFromPoint(box.right - 3, box.top + box.height / 2)?.closest('button') === button
  })).toBe(true)
  const nextBox = await next.boundingBox()
  await page.mouse.click(nextBox.x + nextBox.width - 3, nextBox.y + nextBox.height / 2)
  await expect.poll(() => page.evaluate(() => MultiplayerEngine.currentPlayIndex)).toBe(1)
  await expect(page.locator('#frameDialogue')).toHaveClass(/visible/)
  await expect(page.locator('#dialogueQuote')).not.toBeEmpty()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375)
})

test('reduced motion keeps the results controls without launching confetti', async ({ page }) => {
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
})
