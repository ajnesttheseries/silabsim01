import { SCAN_LINKS } from '../../content'
import { scoreQuiz } from '../../engine/quiz'
import { useLab } from '../../store/lab'
import { Btn, Modal, Pill, Section, Fold } from '../../ui/common'
import { CurriculumCard } from '../../ui/CurriculumCard'
import { Quiz } from '../../ui/panels/MissionPanel'
import { DEVICE_INFO, SCAN_FIND_LIST, SCAN_FIND_TARGET, SCAN_FINAL_QUIZ, SCAN_MINI_QUIZ, SCAN_MISSIONS, scanObjectives } from '../engine/missions'
import { photoCount } from '../engine/scan'
import { scanCtx, useScan } from '../store'
import { DeviceControls, ModelStats } from './controls'
import { ScanGuidePanelSection } from './guide'

function ModelSection() {
  const c = useScan((s) => s.cfg)
  return (
    <Section title={`🧊 โมเดล 3D จากรูป ${photoCount(c)} รูป (ดูโฮโลแกรมข้างรองเท้าในฉาก)`}>
      <ModelStats />
    </Section>
  )
}
/* ---------------- mission ---------------- */
export function ScanMissionPanel() {
  const s = useScan()
  const p = s.progress
  const m = SCAN_MISSIONS[p.current]
  const st = scanObjectives(m, scanCtx(s))
  const done = p.completed.includes(m.id)
  const next = SCAN_MISSIONS[m.id + 1]
  const level = p.hintLevel[m.id] ?? 0
  const hasSolution = m.id >= 2 && m.id <= 5
  return (
    <div className="space-y-3">
      <div className="flex gap-1 overflow-x-auto scroll-thin pb-1">
        {SCAN_MISSIONS.map((x) => {
          const d = p.completed.includes(x.id)
          const unlocked = x.id === 0 || p.completed.includes(x.id - 1)
          return (
            <button
              key={x.id}
              onClick={() => s.goMission(x.id)}
              className={`min-h-11 shrink-0 rounded-xl border px-2 text-xs font-semibold ${p.current === x.id ? 'border-teal-300 bg-teal-500/25 text-white' : d ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-100' : unlocked ? 'border-white/15 text-slate-200' : 'border-white/5 text-slate-400'}`}
            >
              {d ? '✅' : unlocked ? '🔓' : '🔒'} {x.id === 6 ? 'สุดท้าย' : x.id}. {x.short}
            </button>
          )
        })}
      </div>
      <div>
        <p className="text-xs font-semibold text-teal-300">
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
      {m.id >= 2 && m.id <= 4 && <ModelSection />}
      <CurriculumCard career="twin" link={SCAN_LINKS[m.id]} done={done} />
      <ScanGuidePanelSection />
      {m.id === 1 && (
        <>
          <Section title={`อุปกรณ์ที่ดูแล้ว (${p.found.length}/${SCAN_FIND_TARGET} ขึ้นไป)`}>
            <div className="flex flex-wrap gap-1">
              {SCAN_FIND_LIST.map((d) => (
                <button key={d} onClick={() => s.select(d)} className="min-h-9">
                  <Pill className={p.found.includes(d) ? 'bg-emerald-500/25 text-emerald-100' : 'bg-white/5 text-slate-300'}>
                    {p.found.includes(d) ? '✔' : '○'} {DEVICE_INFO[d].nameTh}
                  </Pill>
                </button>
              ))}
            </div>
          </Section>
          <Section title="Mini quiz">
            <Quiz qs={SCAN_MINI_QUIZ} answers={p.miniAnswers} onAnswer={s.answerMini} />
          </Section>
        </>
      )}
      {m.id === 5 && <ShopResults />}
      {m.id === 6 && (
        <Section title={`แบบทดสอบ ${SCAN_FINAL_QUIZ.length} ข้อ`}>
          <Quiz qs={SCAN_FINAL_QUIZ} answers={p.finalAnswers} onAnswer={s.answerFinal} oneAtATime />
          {p.finalAnswers.every((a) => a !== null) && (
            <div className="mt-3 rounded-xl bg-emerald-900/40 p-3 text-center">
              <p className="mb-2 text-lg font-bold">
                คะแนน {scoreQuiz(SCAN_FINAL_QUIZ, p.finalAnswers)}/{SCAN_FINAL_QUIZ.length}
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
        {m.theory.formula && <p className="mb-3 rounded-xl bg-ink-800 p-3 text-center font-mono text-base text-teal-100">{m.theory.formula}</p>}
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

/* ---------------- shoot / build / shop ---------------- */
export function ScanShootPanel() {
  const mission = useScan((s) => s.progress.current)
  if (mission < 2) return <Locked at={2} />
  return (
    <div className="space-y-2">
      <p className="text-sm text-slate-300">แตะอุปกรณ์ในฉากก็ตั้งค่าได้เหมือนกัน ทุกครั้งที่เปลี่ยน ระบบจะถ่ายใหม่และสร้างโมเดลให้ทันที</p>
      <DeviceControls d="phone" mission={mission} />
      <DeviceControls d="lights" mission={mission} />
      <DeviceControls d="turntable" mission={mission} />
      <ModelSection />
    </div>
  )
}

export function ScanBuildPanel() {
  const mission = useScan((s) => s.progress.current)
  if (mission < 4) return <Locked at={4} />
  return (
    <div className="space-y-2">
      <DeviceControls d="pc" mission={mission} />
    </div>
  )
}

function ShopResults() {
  const r = useScan((s) => s.testResults)
  const score = useScan((s) => s.progress.testScore)
  const run = useScan((s) => s.runTest)
  return (
    <Section title="จำลองลูกค้า 5 คนเปิดดูในแอป (5 ข้อ)" right={<Btn variant="primary" onClick={run}>▶ จำลองลูกค้า</Btn>}>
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
        <p className="text-xs text-slate-300">กดปุ่มเพื่อดูลูกค้า 5 คนใช้โมเดลในแอป แล้วดูผลบนมือถือลูกค้าในฉาก</p>
      )}
    </Section>
  )
}

export function ScanShopPanel() {
  const mission = useScan((s) => s.progress.current)
  if (mission < 5) return <Locked at={5} />
  return (
    <div className="space-y-2">
      <DeviceControls d="marker" mission={mission} />
      <ShopResults />
    </div>
  )
}