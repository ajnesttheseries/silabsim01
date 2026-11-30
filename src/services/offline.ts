/**
 * Offline support: registers dist/sw.js (production builds only), which saves the whole
 * lab on the first visit so it keeps working when event Wi-Fi drops.
 * A new version installs in the background and only takes over while the student is
 * on the home page, so nobody is reloaded in the middle of a lab.
 */
import { useLab } from '../store/lab'

export function registerOffline() {
  if (import.meta.env.DEV || !('serviceWorker' in navigator)) return

  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('./sw.js')
      .then((reg) => {
        const switchWhenSafe = (worker: ServiceWorker) => {
          const go = () => {
            worker.postMessage('SKIP_WAITING')
            return true
          }
          if (useLab.getState().route === 'landing') return void go()
          const stop = useLab.subscribe((s) => {
            if (s.route === 'landing' && go()) stop()
          })
        }
        // an update that finished installing earlier and is still waiting
        if (reg.waiting && navigator.serviceWorker.controller) switchWhenSafe(reg.waiting)
        reg.addEventListener('updatefound', () => {
          const w = reg.installing
          w?.addEventListener('statechange', () => {
            // first install: nothing to replace, it just starts saving files
            if (w.state === 'installed' && navigator.serviceWorker.controller) switchWhenSafe(w)
          })
        })
        // event kiosks stay open for hours: look for a new version now and then
        setInterval(() => void reg.update().catch(() => undefined), 30 * 60 * 1000)
      })
      .catch(() => undefined)

    // on the very first visit the worker simply takes control: no reload needed then
    const hadController = !!navigator.serviceWorker.controller
    let reloading = false
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (reloading || !hadController) return
      reloading = true
      location.reload()
    })
  })

  const say = (kind: 'info' | 'ok', th: string) => useLab.getState().toast(kind, th)
  window.addEventListener('offline', () => say('info', '📴 อินเทอร์เน็ตหลุด แต่ยังเล่นแล็บต่อได้ตามปกติ ผลจะบันทึกไว้ในเครื่องนี้'))
  window.addEventListener('online', () => say('ok', '📶 กลับมาออนไลน์แล้ว'))
}
