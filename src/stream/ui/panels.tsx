import { useEffect, useRef, useState } from 'react'
import { STREAM_LINKS } from '../../content'
import { scoreQuiz } from '../../engine/quiz'
import { useLab } from '../../store/lab'
import { Btn, Modal, Pill, Section, Fold } from '../../ui/common'
import { CurriculumCard } from '../../ui/CurriculumCard'
import { Quiz } from '../../ui/panels/MissionPanel'
import { DEVICE_INFO, STREAM_FIND_LIST, STREAM_FIND_TARGET, STREAM_FINAL_QUIZ, STREAM_MINI_QUIZ, STREAM_MISSIONS, streamObjectives } from '../engine/missions'
import { PHASE_TH, PHASES } from '../engine/stream'
import { drawPreview } from '../preview'
import { streamCtx, useStream } from '../store'
import { streamView, type StreamView } from '../view'
import { DeviceControls } from './controls'
import { StreamGuidePanelSection } from './guide'

/** The live view, refreshed a few times a second (it changes during the replay). */
export function useView(): StreamView {
  const s = useStream()
  const [now, setNow] = useState(performance.now())
  useEffect(() => {
    const t = setInterval(() => setNow(performance.now()), 200)
    return () => clearInterval(t)
  }, [])
  return streamView(s, now)
}

/** What the viewers see on their phones, redrawn live. */
export function ViewerPreview() {
  const ref = useRef<HTMLCanvasElement>(null)
  const phase = useStream((s) => s.phase)
  const setPhase = useStream((s) => s.setPhase)
  const replaying = useStream((s) => s.replayAt !== null)
  useEffect(() => {
    let raf = 0
    let last = 0
    const loop = (t: number) => {
      raf = requestAnimationFrame(loop)
      if (t - last < 120) return
      last = t
      const g = ref.current?.getContext('2d')
      if (!g) return
      const s = useStream.getState()
      drawPreview(g, 640, 360, streamView(s, performance.now()), s.cfg, performance.now())
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [])
  return (
    <Section title="📱 ภาพที่คนดูเห็น">
      <canvas ref={ref} width={640} height={360} className="w-full rounded-lg" aria-label="ภาพไลฟ์ที่คนดูเห็น" />
      {!replaying && (
        <div className="mt-2 flex flex-wrap items-center gap-1">
          <span className="text-xs text-slate-300">ลองดูช่วงเวลา:</span>
          {PHASES.map((p) => (
            <button key={p} onClick={() => setPhase(p)} aria-pressed={phase === p} className={`min-h-9 rounded-lg px-2 text-xs font-bold ${phase === p ? 'bg-fuchsia-500 text-on-accent' : 'bg-white/10'}`}>
              {PHASE_TH[p]}
            </button>
          ))}
        </div>
      )}
    </Section>
  )
}

/* ---------------- mission ---------------- */
export function StreamMissionPanel() {
  const s = useStream()
  const p = s.progress
  const m = STREAM_MISSIONS[p.current]
  const st = streamObjectives(m, streamCtx(s))
  const done = p.completed.includes(m.id)
  const next = STREAM_MISSIONS[m.id + 1]
  const level = p.hintLevel[m.id] ?? 0
  const hasSolution = m.id >= 2 && m.id <= 5
  return (
    <div className="space-y-3">
      <div className="flex gap-1 overflow-x-auto scroll-thin pb-1">
        {STREAM_MISSIONS.map((x) => {
          const d = p.completed.includes(x.id)
          const unlocked = x.id === 0 || p.completed.includes(x.id - 1)
          return (
            <button
              key={x.id}
              onClick={() => s.goMission(x.id)}
              className={`min-h-11 shrink-0 rounded-xl border px-2 text-xs font-semibold ${p.current === x.id ? 'border-fuchsia-300 bg-fuchsia-500/25 text-white' : d ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-100' : unlocked ? 'border-white/15 text-slate-200' : 'border-white/5 text-slate-400'}`}
            >
              {d ? '✅' : unlocked ? '🔓' : '🔒'} {x.id === 6 ? 'สุดท้าย' : x.id}. {x.short}
            </button>
          )
        })}
      </div>
      <div>
        <p className="text-xs font-semibold text-fuchsia-300">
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
      {m.id >= 2 && m.id <= 5 && <ViewerPreview />}
      <CurriculumCard career="av" link={STREAM_LINKS[m.id]} done={done} />
      <StreamGuidePanelSection />
      {m.id === 1 && (
        <>
          <Section title={`อุปกรณ์ที่ดูแล้ว (${p.found.length}/${STREAM_FIND_TARGET} ขึ้นไป)`}>
            <div className="flex flex-wrap gap-1">
              {STREAM_FIND_LIST.map((d) => (
                <button key={d} onClick={() => s.select(d)} className="min-h-9">
                  <Pill className={p.found.includes(d) ? 'bg-emerald-500/25 text-emerald-100' : 'bg-white/5 text-slate-300'}>
                    {p.found.includes(d) ? '✔' : '○'} {DEVICE_INFO[d].nameTh}
                  </Pill>
                </button>
              ))}
            </div>
          </Section>
          <Section title="Mini quiz">
            <Quiz qs={STREAM_MINI_QUIZ} answers={p.miniAnswers} onAnswer={s.answerMini} />
          </Section>
        </>
      )}
      {m.id === 5 && <LiveResults />}
      {m.id === 6 && (
        <Section title={`แบบทดสอบ ${STREAM_FINAL_QUIZ.length} ข้อ`}>
          <Quiz qs={STREAM_FINAL_QUIZ} answers={p.finalAnswers} onAnswer={s.answerFinal} oneAtATime />
          {p.finalAnswers.every((a) => a !== null) && (
            <div className="mt-3 rounded-xl bg-emerald-900/40 p-3 text-center">
              <p className="mb-2 text-lg font-bold">
                คะแนน {scoreQuiz(STREAM_FINAL_QUIZ, p.finalAnswers)}/{STREAM_FINAL_QUIZ.length}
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
        {m.theory.formula && <p className="mb-3 rounded-xl bg-ink-800 p-3 text-center font-mono text-base text-fuchsia-100">{m.theory.formula}</p>}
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

/* ---------------- look / sound / live ---------------- */
export function StreamLookPanel() {
  const mission = useStream((s) => s.progress.current)
  if (mission < 2) return <Locked at={2} />
  return (
    <div className="space-y-2">
      <p className="text-sm text-slate-300">แตะอุปกรณ์ในฉากก็ตั้งค่าได้เหมือนกัน</p>
      <DeviceControls d="sensor" mission={mission} />
      <DeviceControls d="camera" mission={mission} />
      <DeviceControls d="poster" mission={mission} />
      <ViewerPreview />
    </div>
  )
}

export function StreamSoundPanel() {
  const mission = useStream((s) => s.progress.current)
  if (mission < 3) return <Locked at={3} />
  return (
    <div className="space-y-2">
      <DeviceControls d="mic" mission={mission} />
      <DeviceControls d="pc" mission={mission} />
      <ViewerPreview />
    </div>
  )
}

function LiveResults() {
  const r = useStream((s) => s.testResults)
  const score = useStream((s) => s.progress.testScore)
  const run = useStream((s) => s.runTest)
  return (
    <Section title="จำลองไลฟ์ 1 ชั่วโมง (5 ข้อ)" right={<Btn variant="primary" onClick={run}>▶ จำลองไลฟ์</Btn>}>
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
        <p className="text-xs text-slate-300">กดปุ่มเพื่อดูไลฟ์ผ่าน 6 เหตุการณ์ แล้วดูภาพที่คนดูเห็นพร้อมแชตบนจอโฮโลแกรม</p>
      )}
    </Section>
  )
}

export function StreamLivePanel() {
  const mission = useStream((s) => s.progress.current)
  if (mission < 5) return <Locked at={5} />
  return (
    <div className="space-y-2">
      <DeviceControls d="router" mission={mission} />
      <LiveResults />
      <ViewerPreview />
    </div>
  )
}
