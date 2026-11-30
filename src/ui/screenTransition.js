const shots = {
  'homeScreen:playerLobbyScreen': { duration: 360, kind: 'room' },
  'playerLobbyScreen:gameScreen': { duration: 390, kind: 'avatars' },
  'gameScreen:winnerScreen': { duration: 440, kind: 'avatars' },
}

const moveEasing = 'cubic-bezier(0.4, 0, 0.25, 1)'
const fadeEasing = 'cubic-bezier(0.22, 1, 0.36, 1)'
const handoff = 0.72

function visibleRect(element) {
  const rect = element?.getBoundingClientRect()
  if (!rect?.width || !rect.height || rect.bottom <= 0 || rect.right <= 0 ||
      rect.left >= window.innerWidth || rect.top >= window.innerHeight) return
  if (getComputedStyle(element).visibility === 'visible') return rect
}

function capture(element, rect, kind) {
  const style = getComputedStyle(element)
  const image = kind === 'avatars' ? element.querySelector('img') : null
  if (kind === 'avatars' && !image?.naturalWidth) return
  return {
    rect,
    image: image?.currentSrc || image?.src,
    text: kind === 'room' ? element.textContent.trim() : '',
    appearance: {
      backgroundColor: style.backgroundColor,
      border: style.border,
      borderRadius: style.borderRadius,
      boxShadow: style.boxShadow,
      color: style.color,
      fontFamily: style.fontFamily,
      fontSize: kind === 'room' ? '16px' : '',
    },
  }
}

function makeFlight(origin) {
  const flight = document.createElement('div')
  flight.className = 'scene-shared-flight'
  flight.setAttribute('aria-hidden', 'true')
  Object.assign(flight.style, origin.appearance, {
    left: `${origin.rect.left}px`,
    top: `${origin.rect.top}px`,
    width: `${origin.rect.width}px`,
    height: `${origin.rect.height}px`,
  })
  if (origin.image) {
    const image = document.createElement('img')
    image.alt = ''
    image.src = origin.image
    flight.append(image)
  } else {
    flight.textContent = origin.text
  }
  return flight
}

function landingTransform(origin, destination, kind) {
  const x = destination.left + destination.width / 2 - (origin.left + origin.width / 2)
  const y = destination.top + destination.height / 2 - (origin.top + origin.height / 2)
  const scale = kind === 'room' ? 1.06 :
    Math.min(destination.width / origin.width, destination.height / origin.height)
  return `translate(${x}px, ${y}px) scale(${scale})`
}

export function createScreenTransition() {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const compact = matchMedia('(max-width: 767px)')
  let current

  function cancel() {
    if (!current) return
    const { frame, screen, animations, flights } = current
    current = undefined
    cancelAnimationFrame(frame)
    animations.forEach(animation => animation.cancel())
    flights.forEach(flight => flight.remove())
    delete screen.dataset.sceneMotion
  }

  window.addEventListener('resize', cancel)
  reduced.addEventListener('change', cancel)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) cancel()
  })

  return function transition(previous, incoming, roomCard) {
    cancel()
    const shot = shots[`${previous?.id}:${incoming?.id}`]
    if (!shot || reduced.matches || document.hidden || !incoming.animate) return

    const origins = new Map()
    if (!compact.matches) {
      const sources = shot.kind === 'room' ? (roomCard ? [roomCard] : []) :
        previous.querySelectorAll('[data-scene-player]')
      for (const source of sources) {
        const rect = visibleRect(source)
        if (!rect) continue
        const origin = capture(source, rect, shot.kind)
        if (origin) origins.set(source.dataset.scenePlayer ?? 'room', origin)
        if (origins.size === 4) break
      }
    }

    const run = current = { screen: incoming, animations: [], flights: [], frame: 0 }
    incoming.setAttribute('data-scene-managed', '')
    run.frame = requestAnimationFrame(() => {
      // Wait for the synchronous screen switch, scoreboard render, and Vue flush before measuring.
      const targets = shot.kind === 'room' ? [incoming.querySelector('[data-scene-room]')].filter(Boolean) :
        incoming.querySelectorAll('[data-scene-player]')
      const matches = []
      for (const target of targets) {
        const origin = origins.get(target.dataset.scenePlayer ?? 'room')
        if (!origin) continue
        const rect = visibleRect(target)
        if (rect) matches.push({ origin, target, rect })
      }

      const duration = matches.length ? shot.duration : compact.matches ? 160 : 180
      incoming.dataset.sceneMotion = matches.length ? shot.kind : 'fade'
      run.animations.push(incoming.animate([{ opacity: 0.76 }, { opacity: 1 }], {
        duration: Math.min(duration, 240), easing: fadeEasing,
      }))

      for (const { origin, target, rect } of matches) {
        const flight = makeFlight(origin)
        document.body.append(flight)
        run.flights.push(flight)
        const move = landingTransform(origin.rect, rect, shot.kind)
        const targetOpacity = shot.kind === 'room' ? 0.35 : 0
        run.animations.push(
          flight.animate([{ transform: 'none' }, { transform: move }], { duration, easing: moveEasing, fill: 'forwards' }),
          flight.animate([{ opacity: 1 }, { opacity: 1, offset: handoff }, { opacity: 0 }], { duration, fill: 'forwards' }),
          target.animate([
            { opacity: targetOpacity }, { opacity: targetOpacity, offset: handoff }, { opacity: 1 },
          ], { duration }),
        )
      }

      Promise.allSettled(run.animations.map(animation => animation.finished)).then(() => {
        if (current === run) cancel()
      })
    })
  }
}
