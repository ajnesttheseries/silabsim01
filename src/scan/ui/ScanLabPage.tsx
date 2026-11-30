import { lazy, Suspense, useEffect, useState } from 'react'
import { TWIN_STAGES2 } from '../../content'
import { useLab } from '../../store/lab'
import { Btn, ByteBot, fmtDuration, Modal, Pill, ThemeToggle, LangToggle } from '../../ui/common'
import { LabSheet } from '../../ui/LabSheet'
import { DEVICE_INFO, SCAN_MISSIONS, type ScanCamera } from '../engine/missions'
import { SCAN_CAMERAS } from '../scene/cameras'
import { useScan, type ScanTab } from '../store'
import { DeviceControls } from './controls'
import { ScanGuideCard, ScanGuideSync, useScanGuideView } from './guide'
import { ScanBuildPanel, ScanMissionPanel, ScanShootPanel, ScanShopPanel } from './panels'
import { scanView } from '../view'

const ScanScene = lazy(() => import('../scene/ScanScene'))

const TABS: Array<{ id: ScanTab; th: string; icon: string }> = [
  { id: 'mission', th: 'ภารกิจ', icon: '🎯' },
  { id: 'shoot', th: 'ถ่ายรูป', icon: '📸' },
  { id: 'build', th: 'โมเดล', icon: '🧊' },
  { id: 'shop', th: 'ร้านค้า', icon: '🛍️' },
]

function useIsDesktop() {
  const q = '(min-width: 1024px)'
  const [d, setD] = useState(() => window.matchMedia(q).matches)
  useEffect(() => {
    const m = window.matchMedia(q)
    const f = () => setD(m.matches)
    m.addEventListener('change', f)
    return () => m.removeEventListener('change', f)
  }, [])
  return d
}

function TopBar() {
  const completed = useScan((s) => s.progress.completed)
  const current = useScan((s) => s.progress.current)
  const startedAt = useScan((s) => s.progress.startedAt)
  const finishedAt = useScan((s) => s.progress.finishedAt)
  const save = useScan((s) => s.saveResult)
  const soundOn = useLab((s) => s.soundOn)
  const setSound = useLab((s) => s.setSound)
  const setRoute = useLab((s) => s.setRoute)
  const presenter = useLab((s) => s.presenter)
  const setPresenter = useLab((s) => s.setPresenter)
  const quality = useLab((s) => s.quality)
  const setQuality = useLab((s) => s.setQuality)
  const [now, setNow] = useState(Date.now())
  const [menu, setMenu] = useState(false)
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])
  const pct = Math.round((completed.length / SCAN_MISSIONS.length) * 100)
  return (
    <header className="z-20 flex h-14 shrink-0 items-center gap-2 border-b border-white/10 bg-ink-950/95 px-2 sm:px-3">
      <button className="flex min-h-11 min-w-11 items-center gap-2 rounded-xl px-2 text-left" onClick={() => setRoute('landing')}>
        <span className="text-xl" aria-hidden>🏠</span>
        <span className="sr-only">กลับหน้าแรก</span>
        <span className="hidden text-sm font-bold leading-tight text-teal-100 md:block">
          Digital Twin Lab · 3D
          <span className="block text-[11px] font-medium text-teal-300">ด่าน 2 · ภารกิจ {current}</span>
        </span>
      </button>
      <div className="flex min-w-0 flex-1 items-center gap-2">
        <div className="h-2.5 min-w-16 flex-1 overflow-hidden rounded-full bg-white/10" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="ความคืบหน้าภารกิจ">
          <div className="h-full rounded-full bg-gradient-to-r from-teal-400 to-orange-400 transition-all" style={{ width: `${pct}%` }} />
        </div>
        <span className="shrink-0 text-xs text-slate-300">
          {completed.length}/{SCAN_MISSIONS.length}
        </span>
        <span className="font-mono text-sm tabular-nums text-teal-100">⏱ {fmtDuration(startedAt ? ((finishedAt ?? now) - startedAt) / 1000 : 0)}</span>
      </div>
      <LangToggle />
      <Btn variant="ghost" onClick={() => setSound(!soundOn)} aria-label={soundOn ? 'ปิดเสียง' : 'เปิดเสียง'}>
        {soundOn ? '🔊' : '🔇'}
      </Btn>
      <Btn variant="ghost" onClick={() => setMenu(true)} aria-label="เมนูตั้งค่า">
        ⚙️
      </Btn>
      <Modal open={menu} onClose={() => setMenu(false)} title="ตั้งค่าและเมนู">
        <div className="space-y-4 text-sm">
          <div>
            <p className="mb-2 font-semibold">ธีมหน้าจอ (ห้องควบคุม 3D เปลี่ยนตามด้วย)</p>
            <ThemeToggle withLabel />
          </div>
          <div>
            <p className="mb-2 font-semibold">คุณภาพกราฟิก</p>
            <div className="flex flex-wrap gap-2">
              {(['auto', 'low', 'mid', 'high'] as const).map((q) => (
                <Btn key={q} variant={quality === q ? 'primary' : 'soft'} onClick={() => setQuality(q)}>
                  {{ auto: 'อัตโนมัติ', low: 'ต่ำ', mid: 'กลาง', high: 'สูง' }[q]}
                </Btn>
              ))}
            </div>
          </div>
          <label className="flex min-h-11 items-center justify-between gap-3">
            <span>โหมดนำเสนอ (ตัวอักษรใหญ่ + QR Code)</span>
            <input type="checkbox" className="h-6 w-6 accent-teal-400" checked={presenter} onChange={(e) => setPresenter(e.target.checked)} />
          </label>
          <div className="flex flex-wrap gap-2">
            <Btn variant="primary" onClick={() => void save()}>
              💾 บันทึกผล
            </Btn>
            <Btn onClick={() => setRoute('landing')}>🏠 หน้าแรก</Btn>
          </div>
        </div>
      </Modal>
    </header>
  )
}

function SceneStage() {
  const [ready, setReady] = useState(false)
  return (
    <>
      <Suspense fallback={null}>
        <ScanScene onReady={() => setTimeout(() => setReady(true), 300)} />
      </Suspense>
      {!ready && (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-ink-950">
          <div className="text-center">
            <div className="mx-auto mb-3 h-10 w-10 animate-spin rounded-full border-4 border-teal-400 border-t-transparent" />
            <p className="text-sm text-teal-100">กำลังเปิดสตูดิโอสแกน 3D…</p>
          </div>
        </div>
      )}
    </>
  )
}

/** Tap a part → this card: what it is, its status, and the buttons that matter right now. */
function DeviceCard() {
  const sel = useScan((s) => s.selection)
  const select = useScan((s) => s.select)
  const mission = useScan((s) => s.progress.current)
  const stepIndex = useScanGuideView((s) => s.g?.index)
  // guided mode: once the step for this part is done, close the card so the arrow can lead to the next part
  const [lastStep, setLastStep] = useState(stepIndex)
  useEffect(() => {
    if (stepIndex === lastStep) return
    const prev = lastStep
    setLastStep(stepIndex)
    const g = useScanGuideView.getState().g
    const doneStep = prev !== undefined && g ? g.steps[prev]?.step : null
    if (doneStep?.device && doneStep.device === useScan.getState().selection && doneStep.kind !== 'select') {
      const t = setTimeout(() => useScan.getState().select(null), 700)
      return () => clearTimeout(t)
    }
  }, [stepIndex])
  if (!sel) return null
  const d = DEVICE_INFO[sel]
  return (
    <div className="glass anim-pop pointer-events-auto max-h-full w-[min(92vw,350px)] overflow-y-auto scroll-thin rounded-2xl p-3">
      <div className="mb-1 flex items-start justify-between gap-2">
        <p className="text-base font-bold text-white">{d.nameTh}</p>
        <button className="-mr-1 -mt-1 h-10 w-10 shrink-0 rounded-lg text-slate-300 hover:bg-white/10" onClick={() => select(null)} aria-label="ปิดการ์ด">
          ✕
        </button>
      </div>
      <p className="mb-1 text-sm text-slate-200">{d.func}</p>
      <p className="mb-2 text-xs text-teal-200">⚠️ {d.caution}</p>
      <div className="mt-2 space-y-2">
        <DeviceControls d={sel} mission={mission} />
      </div>
    </div>
  )
}

function useScanView() {
  const s = useScan()
  const [now, setNow] = useState(performance.now())
  useEffect(() => {
    const t = setInterval(() => setNow(performance.now()), 250)
    return () => clearInterval(t)
  }, [])
  return scanView(s, now)
}

function Overlay() {
  const camera = useScan((s) => s.camera.preset)
  const setCamera = useScan((s) => s.setCamera)
  const v = useScanView()
  return (
    <div className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between p-2">
      <div className="flex items-start justify-between gap-2">
        <div className="pointer-events-auto flex gap-1 overflow-x-auto scroll-thin">
          {(Object.keys(SCAN_CAMERAS) as ScanCamera[]).map((k) => (
            <button
              key={k}
              onClick={() => setCamera(k)}
              className={`min-h-11 shrink-0 rounded-xl px-3 text-xs font-semibold ${camera === k ? 'bg-teal-500 text-on-accent' : 'border border-white/10 bg-ink-900/80 text-teal-100'}`}
            >
              🎥 {SCAN_CAMERAS[k].th}
            </button>
          ))}
        </div>
      </div>
      <div className="flex min-h-0 flex-1 items-start justify-end py-2">
        <DeviceCard />
      </div>
      <div className="flex flex-col items-center gap-2">
        <div className="hidden lg:block">
          <ScanGuideCard />
        </div>
        <div className="glass rounded-2xl px-3 py-1.5 text-center text-xs text-slate-200" aria-live="polite">
          <b className={v.ok === false ? 'text-rose-300' : v.ok ? 'text-emerald-300' : 'text-teal-100'}>{v.label}</b>
        </div>
      </div>
    </div>
  )
}

function Panel({ desktop }: { desktop: boolean }) {
  const tab = useScan((s) => s.panelTab)
  const setTab = useScan((s) => s.setTab)
  const sheet = useScan((s) => s.sheet)
  const setSheet = useScan((s) => s.setSheet)
  const guided = useScan((s) => s.guided)
  const g = useScanGuideView((s) => s.g)
  const hiddenLabel = guided && g ? (g.current ? `🧭 ขั้น ${g.index + 1}/${g.total}` : '🧭 ครบทุกขั้นแล้ว') : undefined
  return (
    <LabSheet
      desktop={desktop}
      sheet={sheet}
      setSheet={setSheet}
      tabs={TABS}
      tab={tab}
      setTab={setTab}
      accent="teal"
      width="w-[440px]"
      hiddenLabel={hiddenLabel}
      guide={<ScanGuideCard docked />}
      guideCompact={<ScanGuideCard docked compact onExpand={() => setSheet('half')} />}
      body={
        <>
          {tab === 'mission' && <ScanMissionPanel />}
          {tab === 'shoot' && <ScanShootPanel />}
          {tab === 'build' && <ScanBuildPanel />}
          {tab === 'shop' && <ScanShopPanel />}
          
        </>
      }
    />
  )
}

function Intro() {
  const seen = useScan((s) => s.progress.tutorial.seenIntro)
  const current = useScan((s) => s.progress.current)
  const flag = useScan((s) => s.tutorialFlag)
  const nickname = useLab((s) => s.profile.nickname)
  const [step, setStep] = useState(0)
  const open = !seen && current === 0
  const close = () => {
    flag('seenIntro')
    const p = useScan.getState().progress
    if (p.current === 0 && p.completed.includes(0)) useScan.getState().goMission(1)
  }
  const pages = [
    <div key="0" className="text-center">
      <div className="mb-2 flex justify-center">
        <ByteBot size={90} />
      </div>
      <p className="mb-2 text-lg font-bold text-white">สวัสดี{nickname ? ` ${nickname}` : ''}! มาเปลี่ยนของจริงเป็นโมเดล 3D กัน</p>
      <p className="text-sm text-slate-300">
        ร้านรองเท้าออนไลน์อยากให้ลูกค้า <b>หมุนดูรองเท้าแบบ 3D</b> และ <b>ลองวางบนพื้นห้องด้วย AR</b> น้องคือ <b className="text-teal-200">วิศวกรดิจิทัลทวิน</b> ที่ต้องเปลี่ยนรองเท้าจริงให้เป็นโมเดล 3D ด้วยแค่รูปถ่ายจากมือถือ (Photogrammetry) แบบที่ใช้ทำเกม หนัง และพิพิธภัณฑ์จริง
      </p>
    </div>,
    <div key="1" className="space-y-2">
      <p className="text-sm text-slate-300">สายดิจิทัลทวินมี 3 ด่าน ด่านนี้คือด่านที่ 2</p>
      {TWIN_STAGES2.map((s) => (
        <div key={s.id} className={`rounded-xl border p-3 ${s.open ? 'border-teal-400 bg-teal-500/10' : 'border-white/10 opacity-70'}`}>
          <div className="flex items-center justify-between">
            <b>
              ด่านที่ {s.id}: {s.th}
            </b>
            {s.open ? <Pill className="bg-emerald-500/25">เปิด</Pill> : <Pill className="bg-slate-600/40">🔒 เร็ว ๆ นี้</Pill>}
          </div>
          <p className="text-xs text-teal-300">{s.en}</p>
          <p className="text-xs text-slate-300">{s.desc}</p>
        </div>
      ))}
    </div>,
    <div key="2" className="space-y-2 text-sm">
      <p className="font-bold text-white">ใช้งานง่าย ๆ 2 ขั้น</p>
      <p className="rounded-xl bg-teal-500/15 p-2 text-base">
        1️⃣ <b>แตะชิ้นส่วนที่ลูกศรสีเหลืองชี้</b>
        <br />
        2️⃣ <b>กดปุ่มในการ์ดที่เด้งขึ้นมา</b>
      </p>
      <p>หรือกดปุ่มสีฟ้าในกล่อง "🧭 พาทำ" ได้เลยทันที</p>
      <p>💡 จุดสีฟ้ารอบรองเท้าคือตำแหน่งที่ถ่ายรูป (สีแดง = รูปที่ AI ต่อไม่ติด) โฮโลแกรมบนแท่นขวามือคือโมเดล 3D ที่ได้ เห็นทันทีว่ามีรูหรือข้อบกพร่องตรงไหน</p>
      <p className="text-xs text-slate-400">ทุกอย่างเป็นแบบจำลอง ลองผิดได้ ระบบจะอธิบายว่าทำไมโมเดลออกมาแบบนั้น</p>
    </div>,
  ]
  return (
    <Modal open={open} onClose={close} title={['ยินดีต้อนรับสู่สตูดิโอสแกน 3D', 'แผนที่ด่าน', 'วิธีเล่น'][step]}>
      {pages[step]}
      <div className="mt-4 flex items-center justify-between">
        <span className="text-xs text-slate-400">
          {step + 1}/{pages.length}
        </span>
        <div className="flex gap-2">
          {step > 0 && <Btn onClick={() => setStep(step - 1)}>ย้อนกลับ</Btn>}
          {step < pages.length - 1 ? (
            <Btn variant="primary" onClick={() => setStep(step + 1)}>
              ถัดไป →
            </Btn>
          ) : (
            <Btn variant="primary" onClick={close}>
              เริ่มเลย! 📸
            </Btn>
          )}
        </div>
      </div>
    </Modal>
  )
}

export default function ScanLabPage() {
  const desktop = useIsDesktop()
  return (
    <div className="flex h-full flex-col">
      <TopBar />
      <div className={`relative flex min-h-0 flex-1 ${desktop ? 'flex-row' : 'flex-col'}`}>
        <div className="relative min-h-0 flex-1 overflow-hidden">
          <SceneStage />
          <Overlay />
        </div>
        <Panel desktop={desktop} />
      </div>
      <Intro />
      <ScanGuideSync />
    </div>
  )
}
