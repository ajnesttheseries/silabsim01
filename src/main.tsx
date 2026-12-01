import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './index.css'
import { registerOffline } from './services/offline'
import { startSheetsSync } from './services/sheets'
import { startProgressSync, STORES } from './services/autoSync'
import { sim, useLab } from './store/lab'

registerOffline()
startSheetsSync()
startProgressSync()

// dev-only handle for scripted end-to-end checks; stripped from production builds
if (import.meta.env.DEV) {
  Object.assign(window, { __lab: useLab, __sim: sim, __stores: STORES })
  void import('./ui/guide').then((m) => Object.assign(window, { __guide: m.useGuideView }))
  void import('./av/store').then((m) => Object.assign(window, { __av: m.useAv }))
  void import('./twin/store').then((m) => Object.assign(window, { __twin: m.useTwin }))
  void import('./integrator/store').then((m) => Object.assign(window, { __int: m.useInt }))
  void import('./platform/store').then((m) => Object.assign(window, { __plat: m.usePlat }))
  void import('./platform/ui/guide').then((m) => Object.assign(window, { __platGuide: m.usePlatGuideView }))
  void import('./voice/store').then((m) => Object.assign(window, { __voice: m.useVoice }))
  void import('./voice/ui/guide').then((m) => Object.assign(window, { __voiceGuide: m.useVoiceGuideView }))
  void import('./stream/store').then((m) => Object.assign(window, { __stream: m.useStream }))
  void import('./stream/ui/guide').then((m) => Object.assign(window, { __streamGuide: m.useStreamGuideView }))
  void import('./scan/store').then((m) => Object.assign(window, { __scan: m.useScan }))
  void import('./scan/ui/guide').then((m) => Object.assign(window, { __scanGuide: m.useScanGuideView }))
  void import('./booth/store').then((m) => Object.assign(window, { __booth: m.useBooth }))
  void import('./booth/ui/guide').then((m) => Object.assign(window, { __boothGuide: m.useBoothGuideView }))
  void import('./clips/store').then((m) => Object.assign(window, { __clips: m.useClips }))
  void import('./clips/ui/guide').then((m) => Object.assign(window, { __clipsGuide: m.useClipsGuideView }))
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
