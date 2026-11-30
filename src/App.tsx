import { Component, Fragment, lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react'
import { applyLanguage, patchCanvasText } from './i18n/dom'
import { loadEnglish } from './i18n/translate'
import { clearTextureCache } from './scene/textures'
import { useLab } from './store/lab'
import { ConfirmDialog, Toasts } from './ui/common'
import { Landing } from './ui/Landing'
import { PresenterOverlay } from './ui/Presenter'
import { useTutorial } from './tutorial/store'

const LabPage = lazy(() => import('./ui/LabPage'))
const TutorialCenter = lazy(() => import('./tutorial/TutorialCenter'))
const Summary = lazy(() => import('./ui/Summary'))
const Staff = lazy(() => import('./ui/Staff'))
const AvLabPage = lazy(() => import('./av/ui/AvLabPage'))
const AvSummary = lazy(() => import('./av/ui/AvSummary'))
const TwinLabPage = lazy(() => import('./twin/ui/TwinLabPage'))
const TwinSummary = lazy(() => import('./twin/ui/TwinSummary'))
const IntLabPage = lazy(() => import('./integrator/ui/IntLabPage'))
const IntSummary = lazy(() => import('./integrator/ui/IntSummary'))
const PlatLabPage = lazy(() => import('./platform/ui/PlatLabPage'))
const PlatSummary = lazy(() => import('./platform/ui/PlatSummary'))
const VoiceLabPage = lazy(() => import('./voice/ui/VoiceLabPage'))
const VoiceSummary = lazy(() => import('./voice/ui/VoiceSummary'))
const StreamLabPage = lazy(() => import('./stream/ui/StreamLabPage'))
const StreamSummary = lazy(() => import('./stream/ui/StreamSummary'))
const ScanLabPage = lazy(() => import('./scan/ui/ScanLabPage'))
const ScanSummary = lazy(() => import('./scan/ui/ScanSummary'))
const BoothLabPage = lazy(() => import('./booth/ui/BoothLabPage'))
const BoothSummary = lazy(() => import('./booth/ui/BoothSummary'))
const ClipsLabPage = lazy(() => import('./clips/ui/ClipsLabPage'))
const ClipsSummary = lazy(() => import('./clips/ui/ClipsSummary'))
const Aiot3Page = lazy(() => import('./stage3/labs/aiot3'))
const Aiot3Summary = lazy(() => import('./stage3/labs/aiot3').then((m) => ({ default: m.Aiot3Summary })))
const Av3Page = lazy(() => import('./stage3/labs/av3'))
const Av3Summary = lazy(() => import('./stage3/labs/av3').then((m) => ({ default: m.Av3Summary })))
const Twin3Page = lazy(() => import('./stage3/labs/twin3'))
const Twin3Summary = lazy(() => import('./stage3/labs/twin3').then((m) => ({ default: m.Twin3Summary })))
const Int3Page = lazy(() => import('./stage3/labs/int3'))
const Int3Summary = lazy(() => import('./stage3/labs/int3').then((m) => ({ default: m.Int3Summary })))
const Plat3Page = lazy(() => import('./stage3/labs/plat3'))
const Plat3Summary = lazy(() => import('./stage3/labs/plat3').then((m) => ({ default: m.Plat3Summary })))

class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null }
  static getDerivedStateFromError(error: Error) {
    return { error }
  }
  componentDidCatch(error: Error) {
    console.error(error)
  }
  render() {
    if (!this.state.error) return this.props.children
    return (
      <div className="flex min-h-full items-center justify-center p-6">
        <div className="glass max-w-md rounded-3xl p-6 text-center">
          <div className="mb-2 text-4xl">🛠️</div>
          <h1 className="mb-2 text-xl font-bold text-cyan-100">ขออภัย เกิดข้อผิดพลาดในแล็บ</h1>
          <p className="mb-4 text-sm text-slate-300">ข้อมูลความคืบหน้าถูกบันทึกไว้แล้ว ลองโหลดหน้าใหม่อีกครั้ง ถ้ายังไม่หาย ให้ลองเปลี่ยนเบราว์เซอร์เป็น Chrome, Edge หรือ Safari รุ่นล่าสุด</p>
          <pre className="mb-4 max-h-24 overflow-auto rounded-lg bg-black/40 p-2 text-left text-xs text-rose-300">{String(this.state.error.message)}</pre>
          <button className="min-h-11 rounded-xl bg-cyan-500 px-4 font-bold text-on-accent" onClick={() => location.reload()}>
            โหลดหน้าใหม่
          </button>
        </div>
      </div>
    )
  }
}

function PageLoading({ text }: { text: string }) {
  return (
    <div className="flex h-full items-center justify-center">
      <div className="text-center">
        <div className="mx-auto mb-3 h-10 w-10 animate-spin rounded-full border-4 border-cyan-400 border-t-transparent" />
        <p className="text-sm text-cyan-100">{text}</p>
      </div>
    </div>
  )
}

export default function App() {
  const route = useLab((s) => s.route)
  const presenter = useLab((s) => s.presenter)
  const setRoute = useLab((s) => s.setRoute)
  const tutorialOpen = useTutorial((s) => s.open)

  const theme = useLab((s) => s.theme)
  const lang = useLab((s) => s.lang)
  // remount the open lab after a language switch so its 3D text is drawn again
  const [langKey, setLangKey] = useState(0)
  const first = useRef(true)
  useEffect(() => {
    let alive = true
    patchCanvasText()
    void (async () => {
      if (lang === 'en') await loadEnglish()
      if (!alive) return
      clearTextureCache()
      applyLanguage(lang)
      if (first.current) first.current = false
      else setLangKey((k) => k + 1)
    })()
    return () => {
      alive = false
    }
  }, [lang])

  useEffect(() => {
    document.documentElement.classList.toggle('presenter', presenter)
  }, [presenter])

  useEffect(() => {
    document.documentElement.classList.toggle('light', theme === 'light')
  }, [theme])

  // #staff opens the staff page directly (e.g. bookmarked by the event team)
  useEffect(() => {
    const onHash = () => {
      if (location.hash === '#staff') setRoute('staff')
      if (location.hash === '#tutorial' || location.hash === '#howto') useTutorial.getState().show({ kind: 'site' })
    }
    onHash()
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [setRoute])

  return (
    <ErrorBoundary>
      <main className="h-full">
      <Suspense fallback={<PageLoading text="กำลังโหลด..." />}>
        <Fragment key={route === 'landing' ? 'landing' : `lang-${langKey}`}>
          {route === 'landing' && <Landing />}
          {route === 'lab' && <LabPage />}
          {route === 'summary' && <Summary />}
          {route === 'staff' && <Staff />}
          {route === 'av' && <AvLabPage />}
          {route === 'avsummary' && <AvSummary />}
          {route === 'twin' && <TwinLabPage />}
          {route === 'twinsummary' && <TwinSummary />}
          {route === 'integrator' && <IntLabPage />}
          {route === 'intsummary' && <IntSummary />}
          {route === 'platform' && <PlatLabPage />}
          {route === 'platsummary' && <PlatSummary />}
          {route === 'voice' && <VoiceLabPage />}
          {route === 'voicesummary' && <VoiceSummary />}
          {route === 'stream' && <StreamLabPage />}
          {route === 'streamsummary' && <StreamSummary />}
          {route === 'scan' && <ScanLabPage />}
          {route === 'scansummary' && <ScanSummary />}
          {route === 'booth' && <BoothLabPage />}
          {route === 'boothsummary' && <BoothSummary />}
          {route === 'clips' && <ClipsLabPage />}
          {route === 'clipssummary' && <ClipsSummary />}
          {route === 'aiot3' && <Aiot3Page />}
          {route === 'aiot3summary' && <Aiot3Summary />}
          {route === 'av3' && <Av3Page />}
          {route === 'av3summary' && <Av3Summary />}
          {route === 'twin3' && <Twin3Page />}
          {route === 'twin3summary' && <Twin3Summary />}
          {route === 'int3' && <Int3Page />}
          {route === 'int3summary' && <Int3Summary />}
          {route === 'plat3' && <Plat3Page />}
          {route === 'plat3summary' && <Plat3Summary />}
        </Fragment>
      </Suspense>
      </main>
      {tutorialOpen && (
        <Suspense fallback={null}>
          <TutorialCenter />
        </Suspense>
      )}
      <PresenterOverlay />
      <Toasts />
      <ConfirmDialog />
    </ErrorBoundary>
  )
}
