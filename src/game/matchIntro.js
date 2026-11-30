export function createMatchIntro(onBufferReady) {
  const dialog = document.getElementById('matchIntro')
  const video = document.getElementById('matchIntroVideo')
  const seconds = document.getElementById('matchIntroSeconds')
  const source = '/media/guess-the-frame-intro.mp4'
  let active
  let tickTimer
  let download
  let downloaded = false

  function bufferedThrough() {
    const ranges = video.buffered
    for (let index = 0; index < ranges.length; index++) {
      if (ranges.start(index) <= 0.1) return ranges.end(index)
    }
    return 0
  }

  function isBuffered() {
    const end = bufferedThrough()
    return downloaded || (end > 0 && (end >= video.duration - 0.15 ||
      (video.readyState >= HTMLMediaElement.HAVE_ENOUGH_DATA && end >= 12)))
  }

  for (const event of ['progress', 'canplaythrough']) {
    video.addEventListener(event, () => { if (isBuffered()) onBufferReady() })
  }

  function play(intro) {
    intro.playPending = true
    video.play().catch(error => {
      if (active !== intro || error.name === 'AbortError') return
      if (error.name === 'NotAllowedError' && !video.muted) {
        video.muted = true
      } else {
        intro.playBlocked = true
      }
    }).finally(() => { intro.playPending = false })
  }

  function preload() {
    if (download || video.hasAttribute('src')) return

    // The browser may stop buffering a paused video after only a few seconds.
    download = new AbortController()
    fetch(source, { signal: download.signal }).then(response => {
      if (!response.ok) throw new Error('Intro video download failed')
      return response.blob()
    }).then(blob => {
      if (video.hasAttribute('src')) return
      video.src = URL.createObjectURL(blob)
      downloaded = true
      onBufferReady()
    }).catch(() => {
      if (!video.hasAttribute('src')) video.src = source
    }).finally(() => { download = undefined })
  }

  function prepareAudio() {
    if (active) return
    preload()
    // Register the room action as a media gesture without starting the intro in the lobby.
    video.muted = true
    video.play().catch(() => {})
    video.pause()
    video.muted = false
  }

  function stop() {
    clearTimeout(tickTimer)
    active = undefined
    if (!dialog.open) return
    video.pause()
    video.playbackRate = 1
    dialog.close()
  }

  function tick() {
    const { videoStartsAt, countdownStartsAt, startAt, now } = active
    const time = now()
    if (time >= startAt) return stop()

    let nextTick = 100
    if (time >= countdownStartsAt) {
      dialog.dataset.phase = 'countdown'
      if (!video.paused) video.pause()
      const remaining = String(Math.ceil((startAt - time) / 1000))
      if (seconds.textContent !== remaining) seconds.textContent = remaining
    } else if (time >= videoStartsAt && !video.error) {
      if (dialog.dataset.phase !== 'video' && video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
        dialog.dataset.phase = 'video'
      }
      const elapsed = (time - videoStartsAt) / 1000
      if (elapsed < video.duration && !video.seeking) {
        const drift = elapsed - video.currentTime
        if (!video.paused && !video.ended && video.currentTime > 0.25) {
          const rate = drift > 0.3 ? 1.06 : drift < -0.3 ? 0.94 : 1
          if (video.playbackRate !== rate) video.playbackRate = rate
        } else if (video.readyState >= HTMLMediaElement.HAVE_FUTURE_DATA &&
          video.paused && !video.ended && !active.playPending && !active.playBlocked) {
          // Catch up once before playing. Seeking an already-playing clip interrupts audio and video.
          if (!active.aligned && drift > 0.5 && (downloaded || bufferedThrough() >= elapsed + 0.5)) {
            active.aligned = true
            video.currentTime = elapsed
          } else {
            active.aligned = true
            play(active)
          }
        }
      }
      nextTick = Math.min(nextTick, countdownStartsAt - time)
    } else if (time < videoStartsAt) {
      nextTick = Math.min(nextTick, videoStartsAt - time)
    }
    tickTimer = setTimeout(tick, nextTick)
  }

  function start(intro, startAt, now) {
    if (active?.videoStartsAt === intro.videoStartsAt) return
    stop()
    if (now() >= startAt) return
    if (!video.hasAttribute('src')) {
      video.src = source
      download?.abort()
    }
    active = { ...intro, startAt, now, aligned: false, playPending: false, playBlocked: false }
    video.muted = false
    if (video.currentTime > 0) video.currentTime = 0
    seconds.textContent = ''
    dialog.dataset.phase = 'waiting'
    dialog.showModal()
    tick()
  }

  return { preload, prepareAudio, isBuffered, start, stop }
}
