/** The shared Stage 3 lab page: one instruction at a time, the 3D kit first, the real board one tap away. */
import { HowToButton } from '../../tutorial/HowTo'
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { CAREERS } from '../../content'
import { scoreQuiz } from '../../engine/quiz'
import { saveResult, type ResultRecord } from '../../services/results'
import { sheetsEnabled } from '../../services/sheets'
import { sfx } from '../../services/sound'
import { useLab } from '../../store/lab'
import { Btn, ByteBot, CameraMenu, fmtDuration, Fold, LangToggle, Modal, Section, SoundRow, ThemeToggle, CreditLine } from '../../ui/common'
import { LabSheet } from '../../ui/LabSheet'
import { Quiz } from '../../ui/panels/MissionPanel'
import { useDevice } from '../link/device'
import { adcToLux, adcToPct } from '../link/protocol'
import { KIT_PARTS, type KitPart } from '../scene/kitParts'
import { guideFor, useS3Ctx, type GuideView } from './guide'
import { KitPanel, LinkBadge } from './KitPanel'
import { s3Pick } from './pick'
import { progressStore, type S3ProgressStore } from './progress'
import type { S3Ctx, S3LabDef, S3Part } from './types'

const S3Scene = lazy(() => import('../scene/S3Scene'))

const ACCENT_BAR: Record<S3LabDef<unknown>['accent'], string> = {
  cyan: 'from-cyan-400 to-emerald-400',
  fuchsia: 'from-fuchsia-400 to-cyan-400',
  teal: 'from-teal-400 to-cyan-400',
  amber: 'from-amber-400 to-orange-400',
  indigo: 'from-indigo-400 to-cyan-400',
}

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

let uid = Date.now()
/** save this lab's result for the staff page (same record shape as the other labs) */
export async function saveS3Result<L>(def: S3LabDef<L>, st: S3ProgressStore, silent = false) {
  const p = st.progress
  const id = p.resultId ?? `${def.id}-${(++uid).toString(36)}`
  if (!p.resultId) st.setResultId(id)
  const end = p.finishedAt ?? Date.now()
  const profile = useLab.getState().profile
  const rec: ResultRecord = {
    id,
    lab: def.id,
    nickname: profile.nickname || 'ไม่ระบุชื่อ',
    school: profile.school,
    startedAt: p.startedAt ?? end,
    finishedAt: end,
    inProgress: !p.finishedAt,
    durationS: Math.round((end - (p.startedAt ?? end)) / 1000),
    quizScore: p.quiz.every((a) => a !== null) ? scoreQuiz(def.quiz, p.quiz) : null,
    quizTotal: def.quiz.length,
    missionsPassed: [...p.completed].sort((a, b) => a - b),
    challenge: useDevice.getState().mode,
    autoScore: null,
    hintsUsed: p.hintsUsed,
    guided: st.guided,
  }
  const r = await saveResult(rec, { keepLocal: !silent })
  if (silent) return
  useLab.getState().toast(r.local ? 'ok' : 'error', r.remote === 'ok' ? 'บันทึกผลแล้ว (ในเครื่องและบนฐานข้อมูล)' : r.remote === 'error' ? `บันทึกในเครื่องแล้ว แต่ส่งขึ้นฐานข้อมูลไม่สำเร็จ: ${r.error}` : 'บันทึกผลในเครื่องนี้แล้ว')
}

function TopBar<L>({ def, st }: { def: S3LabDef<L>; st: S3ProgressStore }) {
  const setRoute = useLab((s) => s.setRoute)
  const quality = useLab((s) => s.quality)
  const setQuality = useLab((s) => s.setQuality)
  const presenter = useLab((s) => s.presenter)
  const setPresenter = useLab((s) => s.setPresenter)
  const [menu, setMenu] = useState(false)
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])
  const p = st.progress
  const total = def.missions.length
  const pct = Math.round((p.completed.length / total) * 100)
  return (
    <header className="z-20 flex h-14 shrink-0 items-center gap-2 border-b border-white/10 bg-ink-950/95 px-2 sm:px-3">
      <h1 className="sr-only">{def.name}</h1>
      <button className="flex min-h-11 min-w-11 items-center gap-2 rounded-xl px-2 text-left" onClick={() => setRoute('landing')}>
        <span className="text-xl" aria-hidden>
          🏠
        </span>
        <span className="sr-only">กลับหน้าแรก</span>
        <span className="hidden text-sm font-bold leading-tight text-white md:block">
          {def.name}
          <span className="block text-[11px] font-medium text-slate-300">ด่าน 3 · ภารกิจ {p.current}</span>
        </span>
      </button>
      <div className="flex min-w-0 flex-1 items-center gap-2">
        <div className="h-2.5 min-w-16 flex-1 overflow-hidden rounded-full bg-white/10" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="ความคืบหน้าภารกิจ">
          <div className={`h-full rounded-full bg-gradient-to-r ${ACCENT_BAR[def.accent]} transition-all`} style={{ width: `${pct}%` }} />
        </div>
        <span className="shrink-0 text-xs text-slate-300">
          {p.completed.length}/{total}
        </span>
        <span className="hidden font-mono text-sm tabular-nums text-slate-200 sm:inline">⏱ {fmtDuration(p.startedAt ? ((p.finishedAt ?? now) - p.startedAt) / 1000 : 0)}</span>
      </div>
      <LangToggle />
      <HowToButton />
      <Btn variant="ghost" onClick={() => setMenu(true)} aria-label="เมนูตั้งค่า">
        ⚙️
      </Btn>
      <Modal open={menu} onClose={() => setMenu(false)} title="ตั้งค่าและเมนู">
        <div className="space-y-4 text-sm">
          <div>
            <p className="mb-2 font-semibold">ธีมหน้าจอ (ห้อง 3D เปลี่ยนตามด้วย)</p>
            <ThemeToggle withLabel />
          </div>
          <SoundRow />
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
            <input type="checkbox" className="h-6 w-6 accent-cyan-400" checked={presenter} onChange={(e) => setPresenter(e.target.checked)} />
          </label>
          <div className="flex flex-wrap gap-2">
            <Btn variant="primary" onClick={() => void saveS3Result(def, st)}>
              💾 บันทึกผล
            </Btn>
            <Btn onClick={() => useLab.getState().ask('เริ่มด่านนี้ใหม่ทั้งหมด?', () => {
              st.restartAll()
              def.resetLabState()
              setMenu(false)
            })}>↺ เริ่มด่านใหม่</Btn>
            <Btn onClick={() => setRoute('landing')}>🏠 หน้าแรก</Btn>
          </div>
        </div>
        <CreditLine />
      </Modal>
    </header>
  )
}

/** The one place that says what to do now. */
function GuideCard<L>({ def, st, g, compact }: { def: S3LabDef<L>; st: S3ProgressStore; g: GuideView<L>; compact?: boolean }) {
  const mode = useDevice((s) => s.mode)
  const setRoute = useLab((s) => s.setRoute)
  const m = def.missions[st.progress.current]
  const last = def.missions.length - 1
  const step = g.current
  if (compact)
    return (
      <div className="flex items-center gap-2 px-3 py-1.5">
        <span className="text-xs font-semibold text-cyan-200">🧭 {g.missionDone ? 'สำเร็จ!' : `ขั้น ${g.index + 1}/${g.total}`}</span>
        <span className="min-w-0 flex-1 truncate text-sm text-white">{g.missionDone ? m.title : step?.title}</span>
        {!g.missionDone && step?.action && (
          <Btn variant="primary" className="!min-h-10 shrink-0 !px-2 !py-1 text-xs" onClick={step.action.run}>
            {step.action.label}
          </Btn>
        )}
      </div>
    )
  return (
    <div className="glass pointer-events-auto w-[min(94vw,440px)] rounded-2xl p-3" aria-live="polite">
      <div className="mb-1 flex items-center gap-2">
        <ByteBot size={30} mood={g.missionDone ? 'happy' : 'think'} />
        <p className="min-w-0 flex-1 text-xs font-semibold text-cyan-200">
          ภารกิจ {m.id === last ? 'สุดท้าย' : m.id} · {m.short}
          {!g.missionDone && ` · ขั้น ${g.index + 1}/${g.total}`}
        </p>
      </div>
      <div className="mb-2 h-1.5 overflow-hidden rounded-full bg-white/10">
        <div className="h-full rounded-full bg-cyan-400 transition-all" style={{ width: `${(Math.min(g.index, g.total) / Math.max(1, g.total)) * 100}%` }} />
      </div>
      {g.missionDone ? (
        <>
          <p className="text-base font-bold text-emerald-200">🎉 ภารกิจ "{m.title}" สำเร็จ!</p>
          {m.id < last ? (
            <Btn variant="primary" className="mt-2 w-full" onClick={() => st.goMission(m.id + 1)}>
              ไปภารกิจถัดไป: {def.missions[m.id + 1].title} →
            </Btn>
          ) : (
            <Btn variant="primary" className="mt-2 w-full" onClick={() => setRoute(def.summaryRoute)}>
              🏅 ดูผลและใบประกาศ
            </Btn>
          )}
        </>
      ) : (
        step && (
          <>
            <p className="text-base font-bold leading-snug text-white">{step.title}</p>
            <p className="mt-1 text-xs text-slate-300">💡 {step.why}</p>
            {step.real && mode !== 'virtual' && <p className="mt-1 rounded-lg bg-amber-500/15 px-2 py-1 text-xs text-amber-100">🔧 กับบอร์ดจริง: {step.real}</p>}
            {step.action && (
              <Btn variant="primary" className="mt-2 w-full" onClick={step.action.run}>
                {step.action.label}
              </Btn>
            )}
          </>
        )
      )}
    </div>
  )
}

/** Tap a part -> what it is, its live value, and the controls that make sense for it. */
function PartCard<L>({ def, st }: { def: S3LabDef<L>; st: S3ProgressStore }) {
  const sel = st.selection
  const kit = useDevice((s) => s.state)
  const mode = useDevice((s) => s.mode)
  const send = useDevice((s) => s.send)
  const setEnv = useDevice((s) => s.setEnv)
  const env = useDevice((s) => s.env)
  if (!sel) return null
  const part: S3Part | undefined = (KIT_PARTS as Record<string, S3Part>)[sel] ?? def.parts?.[sel]
  if (!part) return null
  const k = sel as KitPart
  const live: Partial<Record<KitPart, string>> = {
    dht: kit.temp === null ? 'ยังไม่มีค่า' : `${kit.temp.toFixed(1)} °C · ${kit.hum ?? '—'} %`,
    ldr: `${kit.light} (≈${adcToLux(kit.light)} lux)`,
    pot: `${adcToPct(kit.pot)} %`,
    btn: kit.btn ? 'กดอยู่' : 'ปล่อย',
    led: kit.led ? 'เปิด' : 'ปิด',
    relay: kit.relay ? 'พัดลมหมุน' : 'พัดลมหยุด',
    servo: `${Math.round(kit.servo)}°`,
    rgb: kit.rgb,
    buzz: kit.buzz ? `${kit.buzz} Hz` : 'เงียบ',
  }
  return (
    <div className="glass anim-pop pointer-events-auto max-h-full w-[min(92vw,340px)] overflow-y-auto scroll-thin rounded-2xl p-3">
      <div className="mb-1 flex items-start justify-between gap-2">
        <p className="text-base font-bold text-white">{part.name}</p>
        <button className="-mr-1 -mt-1 h-10 w-10 shrink-0 rounded-lg text-slate-300 hover:bg-white/10" onClick={() => st.select(null)} aria-label="ปิดการ์ด">
          ✕
        </button>
      </div>
      <p className="mb-2 text-sm text-slate-200">{part.func}</p>
      {live[k] && <p className="mb-2 rounded-lg bg-ink-800/70 px-2 py-1 font-mono text-sm text-cyan-100">ตอนนี้: {live[k]}</p>}
      <div className="flex flex-wrap gap-2">
        {k === 'led' && <Btn onClick={() => send({ t: 'c', led: kit.led ? 0 : 1 })}>{kit.led ? 'ปิด LED' : 'เปิด LED'}</Btn>}
        {k === 'relay' && <Btn onClick={() => send({ t: 'c', relay: kit.relay ? 0 : 1 })}>{kit.relay ? 'ปิดพัดลม' : 'เปิดพัดลม'}</Btn>}
        {k === 'buzz' && <Btn onClick={() => send({ t: 'c', buzz: 880, ms: 300 })}>🔔 ทดสอบเสียง</Btn>}
        {k === 'rgb' &&
          ['#ff0000', '#00ff00', '#0000ff', '#ffffff', '#000000'].map((c) => (
            <button key={c} className="h-11 w-11 rounded-xl border border-white/20" style={{ background: c }} onClick={() => send({ t: 'c', rgb: c })} aria-label={`สี ${c}`} />
          ))}
        {k === 'btn' && (
          <Btn onPointerDown={() => useDevice.getState().press(true)} onPointerUp={() => useDevice.getState().press(false)}>
            🔘 กดปุ่ม
          </Btn>
        )}
      </div>
      {k === 'servo' && (
        <label className="mt-2 block text-xs text-slate-300">
          สั่งมุม
          <input type="range" min={0} max={180} step={5} defaultValue={Math.round(kit.servo)} onChange={(e) => send({ t: 'c', servo: Number(e.target.value) })} className="w-full accent-cyan-400" />
        </label>
      )}
      {mode === 'virtual' && k === 'pot' && (
        <label className="mt-2 block text-xs text-slate-300">
          หมุนลูกบิด (จำลอง)
          <input type="range" min={0} max={4095} value={env.pot} onChange={(e) => setEnv({ pot: Number(e.target.value) })} className="w-full accent-cyan-400" />
        </label>
      )}
      {mode === 'virtual' && k === 'ldr' && (
        <label className="mt-2 block text-xs text-slate-300">
          แดด (จำลอง)
          <input type="range" min={0} max={1} step={0.05} value={env.sun} onChange={(e) => setEnv({ sun: Number(e.target.value) })} className="w-full accent-cyan-400" />
        </label>
      )}
      {mode === 'virtual' && k === 'dht' && (
        <label className="mt-2 block text-xs text-slate-300">
          อากาศร้อนข้างนอก (จำลอง)
          <input type="range" min={0} max={10} step={0.5} value={env.heat} onChange={(e) => setEnv({ heat: Number(e.target.value) })} className="w-full accent-cyan-400" />
        </label>
      )}
      {mode !== 'virtual' && ['pot', 'ldr', 'dht', 'btn'].includes(k) && <p className="mt-2 text-xs text-amber-200">🔧 ลองกับของจริง: {k === 'pot' ? 'หมุนลูกบิด' : k === 'ldr' ? 'เอามือบังหรือส่องไฟฉาย' : k === 'dht' ? 'กุมเซนเซอร์ไว้ในมือ' : 'กดปุ่มบนบอร์ด'}</p>}
    </div>
  )
}

function MissionPanel<L>({ def, st, g }: { def: S3LabDef<L>; st: S3ProgressStore; g: GuideView<L> }) {
  const p = st.progress
  const m = def.missions[p.current]
  const last = def.missions.length - 1
  const unlocked = (id: number) => id === 0 || p.completed.includes(id - 1) || p.completed.includes(id)
  return (
    <div className="space-y-3">
      <nav className="flex gap-1 overflow-x-auto scroll-thin pb-1" aria-label="ภารกิจ">
        {def.missions.map((x) => {
          const done = p.completed.includes(x.id)
          const cur = x.id === p.current
          return (
            <button
              key={x.id}
              disabled={!unlocked(x.id)}
              onClick={() => st.goMission(x.id)}
              aria-current={cur ? 'step' : undefined}
              className={`min-h-11 shrink-0 rounded-xl border px-2 text-xs font-semibold ${cur ? 'border-cyan-300 bg-cyan-500/25 text-white' : done ? 'border-emerald-400/40 text-emerald-200' : 'border-white/5 text-slate-400'}`}
            >
              {done ? '✅' : unlocked(x.id) ? '🔓' : '🔒'} {x.id === last ? 'สุดท้าย' : x.id}. {x.short}
            </button>
          )
        })}
      </nav>
      <div>
        <p className="text-xs font-semibold text-cyan-300">
          {m.id === last ? 'ภารกิจสุดท้าย' : `ภารกิจที่ ${m.id}`} · ประมาณ {m.minutes} นาที
        </p>
        <h2 className="presenter-xl text-xl font-extrabold text-white">{m.title}</h2>
        <p className="mt-1 text-sm text-slate-300">{m.intro}</p>
      </div>
      <Section title="ขั้นตอน">
        <ol className="space-y-1.5">
          {g.steps.map(({ step, done }, i) => (
            <li key={step.id} className={`flex gap-2 rounded-lg px-1.5 py-1 text-sm ${i === g.index ? 'bg-cyan-500/15 font-semibold text-white' : done ? 'text-emerald-200' : 'text-slate-400'}`}>
              <span aria-hidden>{done ? '✅' : i === g.index ? '👉' : '⬜'}</span>
              <span>{step.title}</span>
            </li>
          ))}
        </ol>
      </Section>
      {m.id === last && (
        <Section title={`แบบทดสอบ ${def.quiz.length} ข้อ`}>
          <Quiz qs={def.quiz} answers={p.quiz} onAnswer={st.answer} oneAtATime />
          {p.quiz.every((a) => a !== null) && (
            <p className="mt-2 text-sm font-bold text-emerald-200">
              คะแนน {scoreQuiz(def.quiz, p.quiz)}/{def.quiz.length}
            </p>
          )}
        </Section>
      )}
      {m.theory.length > 0 && (
        <Fold summary="📘 ความรู้ประกอบภารกิจนี้">
          <ul className="list-disc space-y-1 pl-4 text-sm text-slate-200">
            {m.theory.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </Fold>
      )}
    </div>
  )
}

/** Mission bookkeeping: finish missions, move the camera and panel with the guide. */
function GuideSync<L>({ def, st, g }: { def: S3LabDef<L>; st: S3ProgressStore; g: GuideView<L> }) {
  const last = def.missions.length - 1
  const cur = st.progress.current
  const done = st.progress.completed.includes(cur)
  useEffect(() => {
    if (g.missionDone && !done) {
      st.complete(cur, last)
      sfx.success()
      useLab.getState().toast('ok', `ผ่านภารกิจ "${def.missions[cur].title}" แล้ว เก่งมาก! 🎉`)
    }
  }, [g.missionDone, done, cur])
  const step = g.current
  const stepKey = step ? `${cur}:${step.id}` : null
  const lastKey = useRef<string | null>(null)
  useEffect(() => {
    if (!step || stepKey === lastKey.current) return
    lastKey.current = stepKey
    if (st.guided && step.camera) st.setCamera(step.camera)
    if (st.guided && step.panel && st.panelTab !== step.panel) {
      st.setTab(step.panel)
      if (st.sheet === 'hidden') st.setSheet('peek')
    }
  }, [stepKey])
  return null
}

function Intro<L>({ def, st }: { def: S3LabDef<L>; st: S3ProgressStore }) {
  const nickname = useLab((s) => s.profile.nickname)
  const [page, setPage] = useState(0)
  const open = !st.progress.seenIntro
  const career = CAREERS.find((c) => c.id === def.career)!
  const pages = [
    <div key="0" className="text-center">
      <div className="mb-2 flex justify-center">
        <ByteBot size={86} />
      </div>
      <p className="mb-2 text-lg font-bold text-white">สวัสดี{nickname ? ` ${nickname}` : ''}! ด่านที่ 3: {career.areas[2].th}</p>
      <p className="text-sm text-slate-300">{def.hello}</p>
    </div>,
    <div key="1" className="space-y-2 text-sm">
      <p className="font-bold text-white">🔌 ของจริงกับโลกจำลองเชื่อมกัน</p>
      <p className="text-slate-300">{def.kitUse}</p>
      <p className="rounded-xl bg-cyan-500/15 p-2">ยังไม่มีบอร์ด? ไม่เป็นไร เริ่มด้วย <b>บอร์ดจำลอง</b> ได้ทันที ถ้ามี ESP32 ให้กดป้ายสถานะมุมขวาบนแล้วเลือก USB หรือคลาวด์</p>
    </div>,
    <div key="2" className="space-y-2 text-sm">
      <p className="font-bold text-white">เล่นง่าย ๆ</p>
      <p className="rounded-xl bg-cyan-500/15 p-2 text-base">
        1️⃣ อ่านกล่อง <b>🧭 คำแนะนำ</b> (บอกทีละขั้น)
        <br />
        2️⃣ กด <b>ปุ่มสีฟ้า</b> ในกล่อง หรือลองทำกับของจริง
      </p>
      <p className="text-xs text-slate-400">แตะชิ้นส่วนในฉาก 3D เพื่อดูว่าคืออะไรและสั่งงานได้</p>
    </div>,
  ]
  const close = () => st.seeIntro()
  return (
    <Modal open={open} onClose={close} title={['ยินดีต้อนรับ', 'อุปกรณ์จริง', 'วิธีเล่น'][page]}>
      {pages[page]}
      <div className="mt-4 flex items-center justify-between">
        <span className="text-xs text-slate-400">
          {page + 1}/{pages.length}
        </span>
        <div className="flex gap-2">
          {page > 0 && <Btn onClick={() => setPage(page - 1)}>ย้อนกลับ</Btn>}
          {page < pages.length - 1 ? (
            <Btn variant="primary" onClick={() => setPage(page + 1)}>
              ถัดไป →
            </Btn>
          ) : (
            <Btn variant="primary" onClick={close}>
              เริ่มเลย!
            </Btn>
          )}
        </div>
      </div>
    </Modal>
  )
}

function Runtime<L>({ def }: { def: S3LabDef<L> }) {
  def.useRuntime?.()
  return null
}

export function S3LabPage<L>({ def }: { def: S3LabDef<L> }) {
  const useP = useMemo(() => progressStore(def.id, def.quiz.length), [def.id, def.quiz.length])
  const st = useP()
  const ctx: S3Ctx<L> = useS3Ctx(def, st)
  const g = guideFor(def, st.progress.current, ctx)
  const desktop = useIsDesktop()
  const [ready, setReady] = useState(false)
  // quiet progress update to the Google Sheet each time a mission is completed (same row the final result updates)
  const done = st.progress.completed.length
  useEffect(() => {
    if (!sheetsEnabled || done === 0 || !useP.getState().progress.startedAt) return
    const t = setTimeout(() => void saveS3Result(def, useP.getState(), true), 1500)
    return () => clearTimeout(t)
  }, [done, def, useP])
  // the virtual board is always there; a real one is one tap away
  useEffect(() => {
    if (useDevice.getState().status === 'off') void useDevice.getState().connect('virtual')
    s3Pick.fn = (p) => useP.getState().select(p)
    return () => {
      s3Pick.fn = () => {}
    }
  }, [useP])
  const beaconPart = st.guided && g.current?.part ? ((KIT_PARTS as Record<string, S3Part>)[g.current.part] ?? def.parts?.[g.current.part]) : undefined
  const tabs = [{ id: 'mission', th: 'ภารกิจ', icon: '🎯' }, ...def.tabs.map(({ id, th, icon }) => ({ id, th, icon })), { id: 'kit', th: 'อุปกรณ์', icon: '🔌' }]
  const Tab = def.tabs.find((t) => t.id === st.panelTab)?.Panel
  return (
    <div className="flex h-full flex-col">
      <TopBar def={def} st={st} />
      <div className={`relative flex min-h-0 flex-1 ${desktop ? 'flex-row' : 'flex-col'}`}>
        <div className="relative min-h-0 flex-1 overflow-hidden">
          <Suspense fallback={null}>
            <S3Scene
              title={def.name}
              accentHex={def.accentHex}
              cameras={def.cameras}
              camera={st.camera}
              beacon={beaconPart ? beaconPart.pos : null}
              Extras={def.Extras}
              onPick={(p) => st.select(p)}
              onReady={() => setTimeout(() => setReady(true), 250)}
            />
          </Suspense>
          {!ready && (
            <div className="absolute inset-0 z-10 flex items-center justify-center bg-ink-950">
              <div className="text-center">
                <div className="mx-auto mb-3 h-10 w-10 animate-spin rounded-full border-4 border-cyan-400 border-t-transparent" />
                <p className="text-sm text-cyan-100">กำลังเปิด{def.place}…</p>
              </div>
            </div>
          )}
          <div className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between p-2">
            <div className="flex items-start justify-between gap-2">
              <CameraMenu presets={def.cameras} current={st.camera.preset in def.cameras ? st.camera.preset : Object.keys(def.cameras)[0]} onPick={st.setCamera} />
              <LinkBadge
                onClick={() => {
                  st.setTab('kit')
                  if (st.sheet === 'hidden' || st.sheet === 'peek') st.setSheet('half')
                }}
              />
            </div>
            <div className="flex min-h-0 flex-1 items-start justify-end py-2">
              <PartCard def={def} st={st} />
            </div>
            <div className="hidden justify-center lg:flex">
              <GuideCard def={def} st={st} g={g} />
            </div>
          </div>
        </div>
        <LabSheet
          desktop={desktop}
          sheet={st.sheet}
          setSheet={st.setSheet}
          tabs={tabs}
          tab={st.panelTab}
          setTab={st.setTab}
          accent={def.accent}
          width="w-[440px]"
          hiddenLabel={g.missionDone ? '🎉 สำเร็จ' : `🧭 ขั้น ${g.index + 1}/${g.total}`}
          guide={<GuideCard def={def} st={st} g={g} />}
          guideCompact={<GuideCard def={def} st={st} g={g} compact />}
          body={
            st.panelTab === 'mission' ? (
              <MissionPanel def={def} st={st} g={g} />
            ) : (
              <>
                {/* keeps the heading order h1 > h2 > h3 for screen readers */}
                <h2 className="sr-only">{tabs.find((t) => t.id === st.panelTab)?.th}</h2>
                {st.panelTab === 'kit' ? <KitPanel /> : Tab ? <Tab /> : null}
              </>
            )
          }
        />
      </div>
      <Intro def={def} st={st} />
      <GuideSync def={def} st={st} g={g} />
      <Runtime def={def} />
    </div>
  )
}
