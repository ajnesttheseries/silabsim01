/* Offline support for Virtual SI Lab (generated into dist/sw.js at build time).
 * The file list and version below are filled in by the build (see vite.config.ts).
 * - pages: network first (fresh deploys win), saved copy when offline or slow
 * - code, styles, images: saved copy first (file names carry a content hash)
 * - Google Fonts: saved copy first, refreshed in the background
 */
const VERSION = '__VERSION__'
const CACHE = `si-lab-${VERSION}`
const FONTS = 'si-lab-fonts'
const PRECACHE = __PRECACHE__

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then(async (cache) => {
      // one by one, so a single failed file does not cancel the whole install
      await Promise.all(PRECACHE.map((url) => cache.add(new Request(url, { cache: 'reload' })).catch(() => undefined)))
    }),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys()
      await Promise.all(keys.filter((k) => k.startsWith('si-lab-') && k !== CACHE && k !== FONTS).map((k) => caches.delete(k)))
      await self.clients.claim()
    })(),
  )
})

// the page asks for this when it is safe to switch versions (student is on the home page)
self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting()
})

const timeout = (ms) => new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), ms))

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)

  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    event.respondWith(
      caches.open(FONTS).then(async (cache) => {
        const hit = await cache.match(req, { ignoreVary: true, ignoreSearch: false })
        const fresh = fetch(req)
          .then((res) => {
            if (res.ok || res.type === 'opaque') cache.put(req, res.clone())
            return res
          })
          .catch(() => hit)
        return hit || fresh
      }),
    )
    return
  }
  if (url.origin !== self.location.origin) return
  // board firmware is ~1 MB and must always be the latest build: never cache it
  if (url.pathname.includes('/firmware/')) return

  if (req.mode === 'navigate') {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE)
        try {
          // ask the server every time (a quick 304 when nothing changed): GitHub Pages lets browsers reuse
          // the page for 10 minutes, which kept showing the previous version right after a deploy.
          // A navigate request cannot be re-sent with options, so build a plain one for the same URL.
          const res = await Promise.race([fetch(new Request(req.url, { cache: 'no-cache', credentials: 'same-origin' })), timeout(4000)])
          if (res.ok) cache.put('./index.html', res.clone())
          return res
        } catch {
          return (await cache.match('./index.html', { ignoreVary: true })) || (await cache.match(req, { ignoreVary: true })) || Response.error()
        }
      })(),
    )
    return
  }

  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE)
      const hit = await cache.match(req, { ignoreVary: true, ignoreSearch: false })
      if (hit) return hit
      const res = await fetch(req)
      if (res.ok) cache.put(req, res.clone())
      return res
    })(),
  )
})
