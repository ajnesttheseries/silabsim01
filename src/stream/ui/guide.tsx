import { openMissionQuiz } from '../../ui/LabSheet'
import { useEffect, useMemo, useState } from 'react'
import { create } from 'zustand'
import { useLab } from '../../store/lab'
import { Btn, ByteBot } from '../../ui/common'
import { streamGuide, STREAM_MISSIONS, type StreamGuideStep } from '../engine/missions'
import { streamCtx, useStream } from '../store'

type StreamGuideResult = ReturnType<typeof streamGuide>
export const useStreamGuideView = create<{ g: StreamGuideResult | null }>(() => ({ g: null }))

export function StreamGuideSync() {
  const s = useStream()
  const route = useLab((x) => x.route)
  const g = useMemo(() => (s.guided && route === 'stream' ? streamGuide(s.progress.current, streamCtx(s)) : null), [s, route])
  const sig = g ? `${s.progress.current}|${g.current?.id}|${g.index}|${g.note}|${g.steps.map((x) => (x.done ? 1 : 0)).join('')}` : 'off'
  useEffect(() => {
    useStreamGuideView.setState({ g })
  }, [sig])
  const stepId = g?.current?.id
  useEffect(() => {
    const cur = useStreamGuideView.getState().g?.current
    if (!cur) return
    const st = useStream.getState()
    if (cur.camera && cur.camera !== st.camera.preset && st.progress.tutorial.seenIntro) st.setCamera(cur.camera)
    if (cur.panel && st.panelTab !== cur.panel) {
      st.setTab(cur.panel)
      if (st.sheet === 'peek' || st.sheet === 'hidden') st.setSheet('half')
    }
  }, [stepId])
  return null
}

/** The one button that completes the current step (the same action the part's card offers). */
function Action({ step }: { step: StreamGuideStep }) {
  const s = useStream()
  switch (step.kind) {
    case 'select':
      return <Btn onClick={() => s.select(step.device!)}>👆 เปิดการ์ด</Btn>
    case 'autoLight':
      return (
        <Btn variant="primary" onClick={() => s.set({ autoLight: true })}>
          💡 ปรับไฟอัตโนมัติ
        </Btn>
      )
    case 'noiseAI':
      return (
        <Btn variant="primary" onClick={() => s.set({ noiseAI: true })}>
          🎙️ เปิด AI ตัดเสียงรบกวน
        </Btn>
      )
    case 'ducking':
      return (
        <Btn variant="primary" onClick={() => s.set({ ducking: true, music: Math.max(s.cfg.music, 60) })}>
          🎚️ ลดเพลงอัตโนมัติ
        </Btn>
      )
    case 'autoFrame':
      return (
        <Btn variant="primary" onClick={() => s.set({ autoFrame: true })}>
          🎯 กล้อง AI ตามหน้า
        </Btn>
      )
    case 'blur':
      return (
        <Btn variant="primary" onClick={() => s.set({ background: 'blur' })}>
          🌫️ เบลอฉากหลัง
        </Btn>
      )
    case 'adaptive':
      return (
        <Btn variant="primary" onClick={() => s.set({ adaptive: true })}>
          📶 ปรับความชัดอัตโนมัติ
        </Btn>
      )
    case 'test':
      return (
        <Btn variant="primary" onClick={s.runTest}>
          ▶ จำลองไลฟ์ 1 ชั่วโมง
        </Btn>
      )
    case 'observe':
      return <Btn onClick={() => openMissionQuiz(s)}>📋 เปิดแผงภารกิจ</Btn>
    default:
      return null
  }
}export function StreamGuideCard({ docked = false, compact = false, onExpand }: { docked?: boolean; compact?: boolean; onExpand?: () => void }) {
  const g = useStreamGuideView((s) => s.g)
  const guided = useStream((s) => s.guided)
  const setGuided = useStream((s) => s.setGuided)
  const mission = useStream((s) => s.progress.current)
  const done = useStream((s) => s.progress.completed.includes(s.progress.current))
  const goMission = useStream((s) => s.goMission)
  const [open, setOpen] = useState(true)
  if (!guided || !g) return null
  const step = g.current
  const header = <span className="shrink-0 whitespace-nowrap text-xs font-bold text-fuchsia-300">🧭 พาทำ · {step ? `ขั้น ${g.index + 1}/${g.total}` : 'ครบทุกขั้นแล้ว'}</span>
  const shell = docked ? 'w-full border-b border-fuchsia-400/20 bg-ink-900/90 px-3 py-2' : 'glass anim-pop pointer-events-auto w-[min(94vw,460px)] rounded-2xl p-3'
  if (!open || compact)
    return (
      <button
        className={`${docked ? 'w-full border-b border-fuchsia-400/20 bg-ink-900/90' : 'glass pointer-events-auto rounded-2xl'} flex min-h-11 items-center gap-2 px-3 text-left text-xs`}
        onClick={() => {
          setOpen(true)
          onExpand?.()
        }}
      >
        {header}
        {g.note && <span aria-label="มีคำเตือน">⚠️</span>}
        <span className="truncate text-fuchsia-50">{step?.title ?? 'ไปภารกิจถัดไปได้เลย'}</span>
      </button>
    )
  return (
    <div className={shell} role="region" aria-label="โหมดพาทำ" aria-live="polite">
      <div className="mb-1 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ByteBot size={30} mood={g.note ? 'alert' : step ? 'think' : 'happy'} />
          {header}
        </div>
        <div className="flex gap-1">
          <button className="min-h-11 min-w-11 rounded-lg px-2 text-xs text-slate-300 hover:bg-white/10" onClick={() => setGuided(false)}>
            💪 ทำเอง
          </button>
          <button className="min-h-11 min-w-11 rounded-lg px-2 text-xs text-slate-300 hover:bg-white/10" onClick={() => setOpen(false)} aria-label="ย่อการ์ดพาทำ">
            ▾
          </button>
        </div>
      </div>
      <div className="mb-1 h-1.5 overflow-hidden rounded-full bg-white/10">
        <div className="h-full rounded-full bg-fuchsia-400 transition-all" style={{ width: `${(Math.min(g.index, g.total) / Math.max(1, g.total)) * 100}%` }} />
      </div>
      {step ? (
        <>
          <p className="text-sm font-semibold text-white">{step.title}</p>
          <p className="mt-0.5 text-xs text-slate-300">💡 {step.why}</p>
        </>
      ) : (
        <p className="text-sm font-semibold text-emerald-200">✅ ทำครบทุกขั้นแล้ว! {done ? 'ภารกิจนี้ผ่านแล้ว' : 'รอให้เป้าหมายในแผงภารกิจครบอีกนิด'}</p>
      )}
      {g.note && <p className="mt-1.5 rounded-lg bg-fuchsia-900/60 px-2 py-1 text-xs text-fuchsia-100">⚠️ {g.note}</p>}
      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        {step && <Action step={step} />}
        {!step && done && STREAM_MISSIONS[mission + 1] && (
          <Btn variant="primary" onClick={() => goMission(mission + 1)}>
            ไปภารกิจถัดไป →
          </Btn>
        )}
      </div>
    </div>
  )
}

export function StreamGuidePanelSection() {
  const guided = useStream((s) => s.guided)
  const setGuided = useStream((s) => s.setGuided)
  const g = useStreamGuideView((s) => s.g)
  return (
    <section className="rounded-2xl border border-fuchsia-400/30 bg-ink-900/70 p-3">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-fuchsia-200">วิธีทำภารกิจ</h3>
        <div className="flex gap-1" role="radiogroup" aria-label="เลือกโหมด">
          <Btn variant={guided ? 'primary' : 'soft'} role="radio" aria-checked={guided} onClick={() => setGuided(true)}>
            🧭 พาทำทีละขั้น
          </Btn>
          <Btn variant={!guided ? 'primary' : 'soft'} role="radio" aria-checked={!guided} onClick={() => setGuided(false)}>
            💪 ทำเอง
          </Btn>
        </div>
      </div>
      {guided && g ? (
        <ol className="space-y-1">
          {g.steps.map(({ step, done }, i) => (
            <li key={step.id} className={`flex gap-2 rounded-lg px-1.5 py-1 text-xs ${i === g.index ? 'bg-fuchsia-500/20 font-semibold text-white' : done ? 'text-emerald-200' : 'text-slate-400'}`}>
              <span aria-hidden>{done ? '✅' : i === g.index ? '👉' : '⬜'}</span>
              <span>
                {i + 1}. {step.title}
              </span>
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-xs text-slate-300">โหมดทำเอง: แตะชิ้นส่วนในห้องเพื่อตั้งค่า ดูเป้าหมายด้านล่าง ติดตรงไหนกด "ขอคำใบ้" หรือสลับเป็นโหมดพาทำได้ทุกเมื่อ</p>
      )}
    </section>
  )
}
