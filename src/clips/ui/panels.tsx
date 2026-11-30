import { useEffect, useRef } from 'react'
import { CLIPS_LINKS } from '../../content'
import { scoreQuiz } from '../../engine/quiz'
import { useLab } from '../../store/lab'
import { Btn, Modal, Pill, Section, Fold } from '../../ui/common'
import { CurriculumCard } from '../../ui/CurriculumCard'
import { Quiz } from '../../ui/panels/MissionPanel'
import { drawDashboard, drawFeed } from '../draw'
import { CLIPS_FIND_LIST, CLIPS_FIND_TARGET, CLIPS_FINAL_QUIZ, CLIPS_MINI_QUIZ, CLIPS_MISSIONS, clipsObjectives, DEVICE_INFO } from '../engine/missions'
import { clipsCtx, useClips } from '../store'
import { clipsView } from '../view'
import { DeviceControls } from './controls'
import { ClipsGuidePanelSection } from './guide'

function useCanvasLoop(draw: (g: CanvasRenderingContext2D) => void, every = 120) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    let raf = 0
    let last = 0
    const loop = (t: number) => {
      raf = requestAnimationFrame(loop)
      if (t - last < every) return
      last = t
      const g = ref.current?.getContext('2d')
      if (g) draw(g)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [draw, every])
  return ref
}

const feedDraw = (g: CanvasRenderingContext2D) => {
  const s = useClips.getState()
  drawFeed(g, 300, 520, clipsView(s, performance.now()), performance.now())
}
const dashDraw = (g: CanvasRenderingContext2D) => {
  const s = useClips.getState()
  drawDashboard(g, 720, 300, s.cfg, clipsView(s, performance.now()).result.minutes)
}

/** The feed a user sees on their phone, live. */
export function FeedSection() {
  const ref = useCanvasLoop(feedDraw)
  return (
    <Section title="📱 ฟีดที่ผู้ใช้เห็น">
      <canvas ref={ref} width={300} height={520} className="mx-auto block w-full max-w-[220px] rounded-2xl" aria-label="ฟีดคลิปบนมือถือผู้ใช้" />
    </Section>
  )
}

/** The team's dashboard, live. */
export function DashboardSection() {
  const ref = useCanvasLoop(dashDraw, 400)
  return (
    <Section title="📊 แดชบอร์ดของทีม">
      <canvas ref={ref} width={720} height={300} className="w-full rounded-lg" aria-label="แดชบอร์ดข้อมูลการใช้งาน" />
    </Section>
  )
}
/* ---------------- mission ---------------- */
export function ClipsMissionPanel() {
  const s = useClips()
  const p = s.progress
  const m = CLIPS_MISSIONS[p.current]
  const st = clipsObjectives(m, clipsCtx(s))
  const done = p.completed.includes(m.id)
  const next = CLIPS_MISSIONS[m.id + 1]
  const level = p.hintLevel[m.id] ?? 0
  const hasSolution = m.id >= 2 && m.id <= 5
  return (
    <div className="space-y-3">
      <div className="flex gap-1 overflow-x-auto scroll-thin pb-1">
        {CLIPS_MISSIONS.map((x) => {
          const d = p.completed.includes(x.id)
          const unlocked = x.id === 0 || p.completed.includes(x.id - 1)
          return (
            <button
              key={x.id}
              onClick={() => s.goMission(x.id)}
              className={`min-h-11 shrink-0 rounded-xl border px-2 text-xs font-semibold ${p.current === x.id ? 'border-indigo-300 bg-indigo-500/25 text-white' : d ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-100' : unlocked ? 'border-white/15 text-slate-200' : 'border-white/5 text-slate-400'}`}
            >
              {d ? '✅' : unlocked ? '🔓' : '🔒'} {x.id === 6 ? 'สุดท้าย' : x.id}. {x.short}
            </button>
          )
        })}
      </div>
      <div>
        <p className="text-xs font-semibold text-indigo-300">
          ด่าน 2 · {m.id === 6 ? 'ภารกิจสุดท้าย' : `ภารกิจที่ ${m.id}`} · ประมาณ {m.minutes} นาที
        </p>
        <h2 className="presenter-xl text-xl font-extrabold text-white">{m.title}</h2>
        <p className="mt-1 text-sm text-slate-300">{m.intro}</p>
      </div>
      <Section title="เป้าหมาย">
        <ul className="space-y-1.5">
          {m.objectives.map((o) => (
            <li key={o.id} className={`flex gap-2 text-sm ${st[o.id] ? 'text-emerald-200' : 'text-slate-200'}`}>
              <span aria-hidden>{st[o.id] ? '✅' : '⬜'}</span>
              <span>{o.th}</span>
            </li>
          ))}
        </ul>
        {done && next && (
          <Btn variant="primary" className="mt-3 w-full" onClick={() => s.goMission(next.id)}>
            ไปภารกิจถัดไป: {next.title} →
          </Btn>
        )}
      </Section>
      {m.id === 2 && <DashboardSection />}
      {m.id >= 3 && m.id <= 4 && <FeedSection />}
      <CurriculumCard career="platform" link={CLIPS_LINKS[m.id]} done={done} />
      <ClipsGuidePanelSection />
      {m.id === 1 && (
        <>
          <Section title={`อุปกรณ์ที่ดูแล้ว (${p.found.length}/${CLIPS_FIND_TARGET} ขึ้นไป)`}>
            <div className="flex flex-wrap gap-1">
              {CLIPS_FIND_LIST.map((d) => (
                <button key={d} onClick={() => s.select(d)} className="min-h-9">
                  <Pill className={p.found.includes(d) ? 'bg-emerald-500/25 text-emerald-100' : 'bg-white/5 text-slate-300'}>
                    {p.found.includes(d) ? '✔' : '○'} {DEVICE_INFO[d].nameTh}
                  </Pill>
                </button>
              ))}
            </div>
          </Section>
          <Section title="Mini quiz">
            <Quiz qs={CLIPS_MINI_QUIZ} answers={p.miniAnswers} onAnswer={s.answerMini} />
          </Section>
        </>
      )}
      {m.id === 5 && <WeekResults />}
      {m.id === 6 && (
        <Section title={`แบบทดสอบ ${CLIPS_FINAL_QUIZ.length} ข้อ`}>
          <Quiz qs={CLIPS_FINAL_QUIZ} answers={p.finalAnswers} onAnswer={s.answerFinal} oneAtATime />
          {p.finalAnswers.every((a) => a !== null) && (
            <div className="mt-3 rounded-xl bg-emerald-900/40 p-3 text-center">
              <p className="mb-2 text-lg font-bold">
                คะแนน {scoreQuiz(CLIPS_FINAL_QUIZ, p.finalAnswers)}/{CLIPS_FINAL_QUIZ.length}
              </p>
              <Btn variant="primary" onClick={s.finishLab}>
                🎓 ดูผลสรุปและรับใบประกาศ
              </Btn>
            </div>
          )}
        </Section>
      )}
      <Fold summary="🧰 ตัวช่วย: คำใบ้ · ทฤษฎี · เริ่มภารกิจใหม่">
        <div className="mb-2 flex flex-wrap gap-2">
          <Btn onClick={() => s.setTheory(true)}>📘 ทฤษฎี</Btn>
          <Btn onClick={() => useLab.getState().ask('เริ่มภารกิจนี้ใหม่?', s.resetMission)}>↺ เริ่มภารกิจใหม่</Btn>
          <Btn onClick={() => void s.saveResult()}>💾 บันทึกผล</Btn>
        </div>
        <div className="space-y-2">
          {level >= 1 && <p className="rounded-lg bg-sky-900/40 p-2 text-sm">💡 ใบ้เบา: {m.hints[0]}</p>}
          {level >= 2 && <p className="rounded-lg bg-sky-900/60 p-2 text-sm">🔦 ใบ้ชัด: {m.hints[1]}</p>}
          {level >= 3 && (
            <div className="rounded-lg bg-violet-900/50 p-2 text-sm">
              🧩 เฉลย:{' '}
              {hasSolution ? (
                <Btn variant="primary" onClick={() => useLab.getState().ask('ตั้งค่าตามเฉลยของภารกิจนี้ให้เลย?', () => s.loadSolution(m.id))}>
                  ตั้งค่าตามเฉลย
                </Btn>
              ) : (
                <span className="text-slate-300">ภารกิจนี้ไม่มีเฉลยแบบตั้งให้ ทำตามคำใบ้ด้านบนได้เลย</span>
              )}
            </div>
          )}
          {level < 3 && (
            <Btn variant="ghost" onClick={() => s.useHint()}>
              🙋 ขอคำใบ้ ({['เบา', 'ชัด', 'เฉลย'][level]})
            </Btn>
          )}
        </div>
      </Fold>
      <Modal open={s.showTheory} onClose={() => s.setTheory(false)} title={`📘 ทฤษฎี: ${m.theory.title}`}>
        {m.theory.formula && <p className="mb-3 rounded-xl bg-ink-800 p-3 text-center font-mono text-base text-indigo-100">{m.theory.formula}</p>}
        <ul className="space-y-2 text-sm text-slate-200">
          {m.theory.body.map((b) => (
            <li key={b}>• {b}</li>
          ))}
        </ul>
      </Modal>
    </div>
  )
}

function Locked({ at }: { at: number }) {
  return <p className="rounded-xl bg-white/5 p-3 text-sm text-slate-300">🔒 ส่วนนี้จะเปิดให้ใช้ในภารกิจที่ {at} ตอนนี้ทำตามลูกศรไปก่อนได้เลย</p>
}

/* ---------------- data / AI / exam week ---------------- */
export function ClipsDataPanel() {
  const mission = useClips((s) => s.progress.current)
  if (mission < 2) return <Locked at={2} />
  return (
    <div className="space-y-2">
      <p className="text-sm text-slate-300">แตะชิ้นส่วนในฉากก็ตั้งค่าได้เหมือนกัน</p>
      <DeviceControls d="data" mission={mission} />
      <DeviceControls d="dashboard" mission={mission} />
      <DashboardSection />
    </div>
  )
}

export function ClipsAiPanel() {
  const mission = useClips((s) => s.progress.current)
  if (mission < 3) return <Locked at={3} />
  return (
    <div className="space-y-2">
      <DeviceControls d="ai" mission={mission} />
      <DeviceControls d="moderation" mission={mission} />
      <DeviceControls d="reviewer" mission={mission} />
      <FeedSection />
    </div>
  )
}

function WeekResults() {
  const r = useClips((s) => s.testResults)
  const score = useClips((s) => s.progress.testScore)
  const run = useClips((s) => s.runTest)
  return (
    <Section title="จำลองสัปดาห์สอบ ผู้ใช้ 5 แบบ (5 ข้อ)" right={<Btn variant="primary" onClick={run}>▶ จำลองสัปดาห์สอบ</Btn>}>
      {score && (
        <p className="mb-2 text-sm font-bold">
          ผลล่าสุด: <span className={score.score >= score.total ? 'text-emerald-300' : 'text-amber-300'}>{score.score}/{score.total}</span>
        </p>
      )}
      {r ? (
        <ul className="space-y-1.5">
          {r.checkpoints.map((cp) => (
            <li key={cp.id} className={`rounded-lg p-2 text-xs ${cp.pass ? 'bg-emerald-900/40' : 'bg-ink-800'}`}>
              <p className="font-semibold">
                {cp.pass ? '✅' : '⬜'} {cp.th}
              </p>
              <p className="mt-0.5 text-slate-300">↳ {cp.note}</p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-xs text-slate-300">กดปุ่มเพื่อดูผู้ใช้ 5 แบบใช้แอป แล้วดูฟีดของแต่ละคนบนจอโฮโลแกรม</p>
      )}
    </Section>
  )
}

export function ClipsWeekPanel() {
  const mission = useClips((s) => s.progress.current)
  if (mission < 5) return <Locked at={5} />
  return (
    <div className="space-y-2">
      <DeviceControls d="ai" mission={mission} />
      <WeekResults />
    </div>
  )
}