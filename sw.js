/* Offline support for Virtual SI Lab (generated into dist/sw.js at build time).
 * The file list and version below are filled in by the build (see vite.config.ts).
 * - pages: network first (fresh deploys win), saved copy when offline or slow
 * - code, styles, images: saved copy first (file names carry a content hash)
 * - Google Fonts: saved copy first, refreshed in the background
 */
const VERSION = '5daa1e5f8253'
const CACHE = `si-lab-${VERSION}`
const FONTS = 'si-lab-fonts'
const PRECACHE = ["./","./assets/AvLabPage-CyFg9lnB.js","./assets/AvScene-DWQtNtmo.js","./assets/AvSummary-CEWsok7f.js","./assets/BoothLabPage-D0xKEEd9.js","./assets/BoothScene-DTH7gJdF.js","./assets/BoothSummary-CUbYdMXW.js","./assets/ClipsLabPage-BteSvk5T.js","./assets/ClipsScene-DJkCpRTR.js","./assets/ClipsSummary-Tu1W9OKD.js","./assets/GuideMarkers-CDEeeTr9.js","./assets/HowTo-DicIjWGH.js","./assets/IntLabPage-pDTKKMCX.js","./assets/IntScene-yFH6YC2N.js","./assets/IntSummary-CH8kNgUL.js","./assets/LabPage-Ctzl8s3m.js","./assets/LabScene-CXdUp6lP.js","./assets/MissionPanel-BqrcYpiM.js","./assets/NextUp-DO6C3CSN.js","./assets/PlatLabPage-D4UdECAq.js","./assets/PlatScene-Doosyvjr.js","./assets/PlatSummary-BkEGcS4y.js","./assets/S3Scene-lhjNZD-e.js","./assets/S3Summary-B50pP9x_.js","./assets/ScanLabPage-C4o4cDF_.js","./assets/ScanScene-DpaDTPaw.js","./assets/ScanSummary-1-oeGd-s.js","./assets/Spark-h50rMfW_.js","./assets/Staff-D40bbOaW.js","./assets/StreamLabPage-CwfxisNJ.js","./assets/StreamScene-DvOPh6c7.js","./assets/StreamSummary-DgONLVgs.js","./assets/Summary-B1BtTSy2.js","./assets/TutorialCenter-BMhWJ8Kp.js","./assets/TwinLabPage-BZi5PESa.js","./assets/TwinScene-sHJgspQh.js","./assets/TwinSummary-Be2GsX0D.js","./assets/VoiceLabPage-BNGCFRff.js","./assets/VoiceScene-Q2jILJW2.js","./assets/VoiceSummary-DIGw7uwG.js","./assets/World3D-CWoBEJMZ.js","./assets/aiot3-B_RW4FmQ.js","./assets/av-Vhc4kxvr.js","./assets/av3-TJIv3Ju6.js","./assets/booth-lY8n805M.js","./assets/clips-CBXQ7wL4.js","./assets/core-DOwCrGXH.js","./assets/csv-CJqa_9ey.js","./assets/engine-Cv8Ck8bj.js","./assets/extra-DJrtfvzm.js","./assets/html2canvas-Bw0OShmD.js","./assets/index-CNspcjHk.js","./assets/index-gCgCTYWA.css","./assets/index.es-DkR8HF4-.js","./assets/int3-CiN_qUSO.js","./assets/integrator-DurZ2vwm.js","./assets/jspdf.es.min-CYckS_Fy.js","./assets/lab-BWbUZGId.js","./assets/missions-CKEkXaa9.js","./assets/mqtt.esm-BZmp_r8e.js","./assets/plat3-DxIyAQ94.js","./assets/platform-DSo4_IHp.js","./assets/preload-helper-CRzLMJPS.js","./assets/purify.es-Dqk5qvad.js","./assets/robotParts-DBeNyGgo.js","./assets/rolldown-runtime-XKyaHtl9.js","./assets/root-Cdc0a0-k.js","./assets/s3-aiot3-PLjVVu1P.js","./assets/s3-av3-BN9EIuJJ.js","./assets/s3-core-C3xwfwk2.js","./assets/s3-int3-AvD0eShp.js","./assets/s3-plat3-DZKuwpvu.js","./assets/s3-twin3-Cw4vAwiY.js","./assets/scan-BAaB4RZq.js","./assets/shared-DO0sfZL6.js","./assets/store-DLFQ4Amh.js","./assets/stream-CVRryLIw.js","./assets/twin-Cq0QHy5F.js","./assets/twin3-PhJ9AtGt.js","./assets/ui-BTmfutmm.js","./assets/vendor-3d-BGNqQTEv.js","./assets/vendor-charts-DwLbkDHi.js","./assets/voice-BtxTbSEq.js","./icon.svg","./index.html","./manifest.webmanifest"]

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
