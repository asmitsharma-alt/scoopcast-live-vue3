const CACHE_PREFIX = 'scoopcast-vue3-'
const CACHE = CACHE_PREFIX + '__CACHE_VERSION__'
const SHELL = __SHELL_ASSETS__

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(SHELL)))
})

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys()
    await Promise.all(names.filter(name => name.startsWith(CACHE_PREFIX) && name !== CACHE)
      .map(name => caches.delete(name)))
    await self.clients.claim()
  })())
})

self.addEventListener('fetch', event => {
  const url = new URL(event.request.url)
  if (event.request.method !== 'GET' || url.origin !== self.location.origin || /^\/(?:api|ws)\//.test(url.pathname)) return

  if (event.request.mode === 'navigate') {
    event.respondWith(fetch(event.request).catch(() => caches.match('/', { cacheName: CACHE })))
    return
  }

  const isAsset = SHELL.includes(url.pathname) || /\.(?:svg|webp|png|jpg|jpeg|woff2?)$/i.test(url.pathname)
  if (!isAsset) return
  event.respondWith((async () => {
    const cache = await caches.open(CACHE)
    const existing = await cache.match(event.request, { ignoreVary: true })
    if (existing) return existing
    try {
      const response = await fetch(event.request)
      if (response.ok) await cache.put(event.request, response.clone())
      return response
    } catch (error) {
      // The smaller wallpaper ships with the offline shell at every viewport size.
      if (url.pathname === '/bg/cinema_bg-fast.webp') {
        const fallback = await cache.match('/bg/fast/cinema_bg-mobile.webp')
        if (fallback) return fallback
      }
      throw error
    }
  })())
})

