import { lazy, Suspense, useEffect, useState } from 'react'
import { PLAT_STAGES } from '../../content'
import { useLab } from '../../store/lab'
import { Btn, ByteBot, fmtDuration, Modal, Pill, ThemeToggle, LangToggle } from '../../ui/common'
import { LabSheet } from '../../ui/LabSheet'
import { DEVICE_INFO, PLAT_MISSIONS } from '../engine/missions'
import { PLAT_CAMERAS } from '../scene/cameras'
import { usePlat, type PlatCamera, type PlatTab } from '../store'
import { DeviceControls } from './controls'
import { PlatGuideCard, PlatGuideSync, usePlatGuideView } from './guide'
import { PlatBuildPanel, PlatDataPanel, PlatDayPanel, PlatMissionPanel, useView } from './panels'

const PlatScene = lazy(() => import('../scene/PlatScene'))

const TABS: Array<{ id: PlatTab; th: string; icon: string }> = [
  { id: 'mission', th: 'ภารกิจ', icon: '🎯' },
  { id: 'build', th: 'ระบบหลัก', icon: '🖥️' },
  { id: 'data', th: 'ข้อมูล', icon: '🗄️' },
  { id: 'day', th: 'วันเด็ก', icon: '🎈' },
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
  const completed = usePlat((s) => s.progress.completed)
  const current = usePlat((s) => s.progress.current)
  const startedAt = usePlat((s) => s.progress.startedAt)
  const finishedAt = usePlat((s) => s.progress.finishedAt)
  const save = usePlat((s) => s.saveResult)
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
  const pct = Math.round((completed.length / PLAT_MISSIONS.length) * 100)
  return (
    <header className="z-20 flex h-14 shrink-0 items-center gap-2 border-b border-white/10 bg-ink-950/95 px-2 sm:px-3">
      <button className="flex min-h-11 min-w-11 items-center gap-2 rounded-xl px-2 text-left" onClick={() => setRoute('landing')}>
        <span className="text-xl" aria-hidden>🏠</span>
        <span className="sr-only">กลับหน้าแรก</span>
        <span className="hidden text-sm font-bold leading-tight text-indigo-100 md:block">
          Digital Platform Lab
          <span className="block text-[11px] font-medium text-indigo-300">ด่าน 1 · ภารกิจ {current}</span>
        </span>
      </button>
      <div className="flex min-w-0 flex-1 items-center gap-2">
        <div className="h-2.5 min-w-16 flex-1 overflow-hidden rounded-full bg-white/10" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="ความคืบหน้าภารกิจ">
          <div className="h-full rounded-full bg-gradient-to-r from-indigo-400 to-orange-400 transition-all" style={{ width: `${pct}%` }} />
        </div>
        <span className="shrink-0 text-xs text-slate-300">
          {completed.length}/{PLAT_MISSIONS.length}
        </span>
        <span className="font-mono text-sm tabular-nums text-indigo-100">⏱ {fmtDuration(startedAt ? ((finishedAt ?? now) - startedAt) / 1000 : 0)}</span>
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
            <input type="checkbox" className="h-6 w-6 accent-indigo-400" checked={presenter} onChange={(e) => setPresenter(e.target.checked)} />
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
        <PlatScene onReady={() => setTimeout(() => setReady(true), 300)} />
      </Suspense>
      {!ready && (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-ink-950">
          <div className="text-center">
            <div className="mx-auto mb-3 h-10 w-10 animate-spin rounded-full border-4 border-indigo-400 border-t-transparent" />
            <p className="text-sm text-indigo-100">กำลังเปิดห้องควบคุมคลาวด์…</p>
          </div>
        </div>
      )}
    </>
  )
}

/** Tap a part → this card: what it is, its status, and the buttons that matter right now. */
function DeviceCard() {
  const sel = usePlat((s) => s.selection)
  const select = usePlat((s) => s.select)
  const mission = usePlat((s) => s.progress.current)
  const stepIndex = usePlatGuideView((s) => s.g?.index)
  // guided mode: once the step for this part is done, close the card so the arrow can lead to the next part
  const [lastStep, setLastStep] = useState(stepIndex)
  useEffect(() => {
    if (stepIndex === lastStep) return
    const prev = lastStep
    setLastStep(stepIndex)
    const g = usePlatGuideView.getState().g
    const doneStep = prev !== undefined && g ? g.steps[prev]?.step : null
    if (doneStep?.device && doneStep.device === usePlat.getState().selection && doneStep.kind !== 'select') {
      const t = setTimeout(() => usePlat.getState().select(null), 700)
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
      <p className="mb-2 text-xs text-indigo-200">⚠️ {d.caution}</p>
      <div className="mt-2 space-y-2">
        <DeviceControls d={sel} mission={mission} />
      </div>
    </div>
  )
}

function Overlay() {
  const camera = usePlat((s) => s.camera.preset)
  const setCamera = usePlat((s) => s.setCamera)
  const v = useView()
  return (
    <div className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between p-2">
      <div className="flex items-start justify-between gap-2">
        <div className="pointer-events-auto flex gap-1 overflow-x-auto scroll-thin">
          {(Object.keys(PLAT_CAMERAS) as PlatCamera[]).map((k) => (
            <button
              key={k}
              onClick={() => setCamera(k)}
              className={`min-h-11 shrink-0 rounded-xl px-3 text-xs font-semibold ${camera === k ? 'bg-[#818cf8] text-on-accent' : 'border border-white/10 bg-ink-900/80 text-indigo-100'}`}
            >
              🎥 {PLAT_CAMERAS[k].th}
            </button>
          ))}
        </div>
      </div>
      <div className="flex min-h-0 flex-1 items-start justify-end py-2">
        <DeviceCard />
      </div>
      <div className="flex flex-col items-center gap-2">
        <div className="hidden lg:block">
          <PlatGuideCard />
        </div>
        <div className="glass rounded-2xl px-3 py-1.5 text-center text-xs text-slate-200" aria-live="polite">
          <b className="text-indigo-100">{v.label}</b> ·{' '}
          {v.online ? (
            <>
              {Math.round(v.rps).toLocaleString()} คน/วินาที · ตอบ <b className={v.latencyMs > 800 ? 'text-rose-300' : 'text-emerald-300'}>{v.latencyMs} ms</b> · ล้มเหลว{' '}
              <b className={v.errors > 0.01 ? 'text-rose-300' : 'text-emerald-300'}>{Math.round(v.errors * 100)}%</b>
            </>
          ) : (
            <b className="text-rose-300">แอปยังใช้ไม่ได้</b>
          )}
        </div>
      </div>
    </div>
  )
}

function Panel({ desktop }: { desktop: boolean }) {
  const tab = usePlat((s) => s.panelTab)
  const setTab = usePlat((s) => s.setTab)
  const sheet = usePlat((s) => s.sheet)
  const setSheet = usePlat((s) => s.setSheet)
  const guided = usePlat((s) => s.guided)
  const g = usePlatGuideView((s) => s.g)
  const hiddenLabel = guided && g ? (g.current ? `🧭 ขั้น ${g.index + 1}/${g.total}` : '🧭 ครบทุกขั้นแล้ว') : undefined
  return (
    <LabSheet
      desktop={desktop}
      sheet={sheet}
      setSheet={setSheet}
      tabs={TABS}
      tab={tab}
      setTab={setTab}
      accent="indigo"
      width="w-[440px]"
      hiddenLabel={hiddenLabel}
      guide={<PlatGuideCard docked />}
      guideCompact={<PlatGuideCard docked compact onExpand={() => setSheet('half')} />}
      body={
        <>
          {tab === 'mission' && <PlatMissionPanel />}
          {tab === 'build' && <PlatBuildPanel />}
          {tab === 'data' && <PlatDataPanel />}
          {tab === 'day' && <PlatDayPanel />}
          
        </>
      }
    />
  )
}

function Intro() {
  const seen = usePlat((s) => s.progress.tutorial.seenIntro)
  const current = usePlat((s) => s.progress.current)
  const flag = usePlat((s) => s.tutorialFlag)
  const nickname = useLab((s) => s.profile.nickname)
  const [step, setStep] = useState(0)
  const open = !seen && current === 0
  const close = () => {
    flag('seenIntro')
    const p = usePlat.getState().progress
    if (p.current === 0 && p.completed.includes(0)) usePlat.getState().goMission(1)
  }
  const pages = [
    <div key="0" className="text-center">
      <div className="mb-2 flex justify-center">
        <ByteBot size={90} />
      </div>
      <p className="mb-2 text-lg font-bold text-white">สวัสดี{nickname ? ` ${nickname}` : ''}! วันเด็กนี้คนจะแห่เข้าแอป</p>
      <p className="text-sm text-slate-300">
        แอป <b>NOVA Friends</b> เปิดให้เด็กทั้งประเทศจองคิวถ่ายรูปกับหุ่น NOVA-1 วันปกติมีคนเข้าไม่กี่ร้อยคน แต่วันเด็กจะพุ่งเป็นหลายพันคนต่อวินาที วันนี้น้องคือ <b className="text-indigo-200">วิศวกรแพลตฟอร์มดิจิทัล</b> (Digital Platform Engineer) ที่ต้องวางระบบคลาวด์ให้แอปไม่ล่ม ปลอดภัยจากบอทและแฮกเกอร์ และไม่เกินงบ
      </p>
    </div>,
    <div key="1" className="space-y-2">
      <p className="text-sm text-slate-300">สายแพลตฟอร์มดิจิทัลมี 3 ด่าน วันนี้เริ่มที่ด่านที่ 1</p>
      {PLAT_STAGES.map((s) => (
        <div key={s.id} className={`rounded-xl border p-3 ${s.open ? 'border-indigo-400 bg-indigo-500/10' : 'border-white/10 opacity-70'}`}>
          <div className="flex items-center justify-between">
            <b>
              ด่านที่ {s.id}: {s.th}
            </b>
            {s.open ? <Pill className="bg-emerald-500/25">เปิด</Pill> : <Pill className="bg-slate-600/40">🔒 เร็ว ๆ นี้</Pill>}
          </div>
          <p className="text-xs text-indigo-300">{s.en}</p>
          <p className="text-xs text-slate-300">{s.desc}</p>
        </div>
      ))}
    </div>,
    <div key="2" className="space-y-2 text-sm">
      <p className="font-bold text-white">ใช้งานง่าย ๆ 2 ขั้น</p>
      <p className="rounded-xl bg-indigo-500/15 p-2 text-base">
        1️⃣ <b>แตะชิ้นส่วนที่ลูกศรสีเหลืองชี้</b>
        <br />
        2️⃣ <b>กดปุ่มในการ์ดที่เด้งขึ้นมา</b>
      </p>
      <p>หรือกดปุ่มสีฟ้าในกล่อง "🧭 พาทำ" ได้เลยทันที</p>
      <p>💡 จุดเล็ก ๆ ที่วิ่งในฉากคือคำขอของผู้ใช้: 🔵 ไปถึงแล้ว · 🔴 ล้มเหลว ถ้ามีจุดแดงเยอะ แปลว่าระบบรับไม่ไหว</p>
      <p className="text-xs text-slate-400">ทุกอย่างเป็นแบบจำลอง ตั้งผิดได้ ไม่มีเงินจริงหาย ระบบจะอธิบายว่าเกิดอะไรขึ้น</p>
    </div>,
  ]
  return (
    <Modal open={open} onClose={close} title={['ยินดีต้อนรับสู่ห้องควบคุมคลาวด์', 'แผนที่ด่าน', 'วิธีเล่น'][step]}>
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
              เริ่มเลย! ☁️
            </Btn>
          )}
        </div>
      </div>
    </Modal>
  )
}

export default function PlatLabPage() {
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
      <PlatGuideSync />
    </div>
  )
}
