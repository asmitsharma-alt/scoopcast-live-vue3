import { createApp, nextTick } from 'vue'
import App from './ui/App.vue'
import { loadGameScreens } from './ui/views.js'

const root = document.getElementById('app')
root.inert = true
createApp(App).mount(root)

let pressedButton
let releaseTimer
let pressedAt

function clearTouchPress() {
  clearTimeout(releaseTimer)
  pressedButton?.classList.remove('is-touch-pressed')
  pressedButton = undefined
}

document.addEventListener('pointerdown', event => {
  if (event.pointerType !== 'touch' || !event.isPrimary) return
  clearTouchPress()
  const button = event.target.closest?.('button, [role="button"], input[type="button"], input[type="submit"], input[type="reset"]')
  if (!button || button.matches(':disabled, [aria-disabled="true"]')) return
  pressedButton = button
  pressedAt = performance.now()
  button.classList.add('is-touch-pressed')
}, { passive: true })

document.addEventListener('pointerup', event => {
  if (event.pointerType !== 'touch' || !event.isPrimary || !pressedButton) return
  releaseTimer = setTimeout(clearTouchPress, Math.max(0, 90 - (performance.now() - pressedAt)))
}, { passive: true })

document.addEventListener('pointercancel', event => {
  if (event.pointerType === 'touch' && event.isPrimary) clearTouchPress()
}, { passive: true })

try {
  const [, { initGame }] = await Promise.all([loadGameScreens(), import('./game/runtime.js')])
  await nextTick()
  initGame()
} finally {
  root.inert = false
}

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  const cacheShell = () => navigator.serviceWorker.register('/sw.js').catch(error => {
    console.warn('Offline cache registration failed', error)
  })
  if (document.readyState === 'complete') cacheShell()
  else window.addEventListener('load', cacheShell, { once: true })
}

