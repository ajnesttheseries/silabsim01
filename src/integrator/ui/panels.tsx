import { INT_LINKS } from '../../content'
import { scoreQuiz } from '../../engine/quiz'
import { useLab } from '../../store/lab'
import { Btn, Modal, Pill, Section, Fold } from '../../ui/common'
import { CurriculumCard } from '../../ui/CurriculumCard'
import { Quiz } from '../../ui/panels/MissionPanel'
import { DEVICE_INFO, INT_FIND_LIST, INT_FIND_TARGET, INT_FINAL_QUIZ, INT_MINI_QUIZ, INT_MISSIONS, intObjectives } from '../engine/missions'
import { hex, JOINT_MAP, JOINT_TH, JOINTS, SENSORS } from '../engine/system'
import { intCtx, useInt } from '../store'
import { DeviceControls } from './controls'
import { IntGuidePanelSection } from './guide'

/* ---------------- mission ---------------- */
export function IntMissionPanel() {
  const s = useInt()
  const p = s.progress
  const m = INT_MISSIONS[p.current]
  const st = intObjectives(m, intCtx(s))
  const done = p.completed.includes(m.id)
  const next = INT_MISSIONS[m.id + 1]
  const level = p.hintLevel[m.id] ?? 0
  const hasSolution = m.id >= 2 && m.id <= 5
  return (
    <div className="space-y-3">
      <div className="flex gap-1 overflow-x-auto scroll-thin pb-1">
        {INT_MISSIONS.map((x) => {
          const d = p.completed.includes(x.id)
          const unlocked = x.id === 0 || p.completed.includes(x.id - 1)
          return (
            <button
              key={x.id}
              onClick={() => s.goMission(x.id)}
              className={`min-h-11 shrink-0 rounded-xl border px-2 text-xs font-semibold ${p.current === x.id ? 'border-amber-300 bg-amber-500/25 text-white' : d ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-100' : unlocked ? 'border-white/15 text-slate-200' : 'border-white/5 text-slate-400'}`}
            >
              {d ? '✅' : unlocked ? '🔓' : '🔒'} {x.id === 6 ? 'สุดท้าย' : x.id}. {x.short}
            </button>
          )
        })}
      </div>
      <div>
        <p className="text-xs font-semibold text-amber-300">
          {m.id === 6 ? 'ภารกิจสุดท้าย' : `ภารกิจที่ ${m.id}`} · ประมาณ {m.minutes} นาที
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
      <CurriculumCard career="integrator" link={INT_LINKS[m.id]} done={done} />
      <IntGuidePanelSection />
      {m.id === 1 && (
        <>
          <Section title={`ชิ้นส่วนที่ดูแล้ว (${p.found.length}/${INT_FIND_TARGET} ขึ้นไป)`}>
            <div className="flex flex-wrap gap-1">
              {INT_FIND_LIST.map((d) => (
                <button key={d} onClick={() => s.select(d)} className="min-h-9">
                  <Pill className={p.found.includes(d) ? 'bg-emerald-500/25 text-emerald-100' : 'bg-white/5 text-slate-300'}>
                    {p.found.includes(d) ? '✔' : '○'} {DEVICE_INFO[d].nameTh}
                  </Pill>
                </button>
              ))}
            </div>
          </Section>
          <Section title="Mini quiz">
            <Quiz qs={INT_MINI_QUIZ} answers={p.miniAnswers} onAnswer={s.answerMini} />
          </Section>
        </>
      )}
      {m.id === 5 && <TestResults />}
      {m.id === 6 && (
        <Section title="แบบทดสอบ 5 ข้อ">
          <Quiz qs={INT_FINAL_QUIZ} answers={p.finalAnswers} onAnswer={s.answerFinal} oneAtATime />
          {p.finalAnswers.every((a) => a !== null) && (
            <div className="mt-3 rounded-xl bg-emerald-900/40 p-3 text-center">
              <p className="mb-2 text-lg font-bold">
                คะแนน {scoreQuiz(INT_FINAL_QUIZ, p.finalAnswers)}/{INT_FINAL_QUIZ.length}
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
        {m.theory.formula && <p className="mb-3 rounded-xl bg-ink-800 p-3 text-center font-mono text-base text-amber-100">{m.theory.formula}</p>}
        <ul className="space-y-2 text-sm text-slate-200">
          {m.theory.body.map((b) => (
            <li key={b}>• {b}</li>
          ))}
        </ul>
      </Modal>
    </div>
  )
}

/* ---------------- power ---------------- */
export function IntPowerPanel() {
  const rails = useInt((s) => s.st.power.rails)
  return (
    <div className="space-y-3">
      <p className="text-sm text-slate-300">แบตเตอรี่ 24V → แผงจ่ายไฟแปลงเป็นราง 12V และ 5V · แตะชิ้นส่วนในฉากก็ตั้งค่าได้เหมือนกัน</p>
      <div className="space-y-2">
        <DeviceControls d="shoulderR" mission={2} />
        <DeviceControls d="controller" mission={2} />
        <DeviceControls d="camera" mission={2} />
        <DeviceControls d="powerBoard" mission={2} />
      </div>
      <Section title="กระแสที่ใช้ (ตอนหมุนปกติ)">
        {rails.map((r) => (
          <div key={r.rail} className="mb-2">
            <p className="text-sm">
              ราง {r.rail}: <b className="font-mono">{r.runA.toFixed(1)} A</b> จากที่จ่ายได้ {r.cap} A
            </p>
            <div className="h-3 overflow-hidden rounded-full bg-white/10">
              <div className={`h-full rounded-full ${r.runA > r.cap ? 'bg-rose-500' : 'bg-emerald-400'}`} style={{ width: `${Math.min(100, (r.runA / r.cap) * 100)}%` }} />
            </div>
          </div>
        ))}
      </Section>
    </div>
  )
}

/* ---------------- CAN ---------------- */
export function IntCanPanel() {
  const can = useInt((s) => s.st.can)
  const nodes = useInt((s) => s.cfg.nodes)
  return (
    <div className="space-y-3">
      <Section title="มิเตอร์วัดบัส: CAN-H ↔ CAN-L">
        <p className={`font-mono text-3xl font-extrabold ${can.term === 'ok' ? 'text-emerald-300' : 'text-amber-300'}`}>{Number.isFinite(can.ohms) ? `${can.ohms.toFixed(0)} Ω` : '∞ Ω'}</p>
        <p className="text-sm text-slate-300">{can.termMsg}</p>
      </Section>
      <Section title="ตารางของโปรแกรม (ID ที่ต้องตั้ง)">
        <div className="grid grid-cols-3 gap-1 text-center text-xs">
          {JOINTS.map((j) => (
            <div key={j} className={`rounded-lg p-1.5 ${nodes[j].id === JOINT_MAP[j] ? 'bg-emerald-900/40' : 'bg-ink-800'}`}>
              <p className="text-slate-300">{JOINT_TH[j]}</p>
              <p className="font-mono text-base font-bold">
                ID {JOINT_MAP[j]} {nodes[j].id === JOINT_MAP[j] ? '✅' : `(ตอนนี้ ${nodes[j].id})`}
              </p>
            </div>
          ))}
        </div>
      </Section>
      <DeviceControls d="controller" mission={3} />
      {JOINTS.map((j) => (
        <Section key={j} title={`${JOINT_TH[j]}${j === 'kneeL' ? ' (ปลายสาย)' : ''}`}>
          <div className="space-y-2">
            <DeviceControls d={j} mission={3} />
          </div>
        </Section>
      ))}
    </div>
  )
}

/* ---------------- I2C ---------------- */
export function IntI2cPanel() {
  const i2c = useInt((s) => s.st.i2c)
  return (
    <div className="space-y-3">
      <DeviceControls d="controller" mission={4} />
      <DeviceControls d="imuHead" mission={4} />
      <Section title="ผลสแกนบัส I2C">
        <ul className="space-y-1 text-sm">
          {i2c.sensors.map((x) => (
            <li key={x.sensor} className={x.state === 'ok' ? 'text-emerald-200' : x.state === 'conflict' ? 'text-rose-300' : 'text-slate-300'}>
              {x.state === 'ok' ? '✅' : x.state === 'conflict' ? '⚠️' : '○'} <span className="font-mono">{hex(x.addr)}</span> {SENSORS[x.sensor].nameTh}: {x.message}
            </li>
          ))}
        </ul>
        <p className="mt-2 text-xs text-slate-400">พบ {i2c.found.length}/4 ตัว</p>
      </Section>
    </div>
  )
}

/* ---------------- integration test ---------------- */
function TestResults() {
  const results = useInt((s) => s.testResults)
  const live = useInt((s) => s.testLive)
  const score = useInt((s) => s.progress.testScore)
  const run = useInt((s) => s.runTest)
  const list = results ?? live.checkpoints
  return (
    <Section title="ทดสอบระบบรวม 4 ข้อ" right={<Btn variant="primary" onClick={run}>🧪 ทดสอบระบบรวม</Btn>}>
      {score && (
        <p className="mb-2 text-sm font-bold">
          ผลทดสอบล่าสุด: <span className={score.score >= score.total ? 'text-emerald-300' : 'text-amber-300'}>{score.score}/{score.total}</span>
        </p>
      )}
      <ul className="space-y-1.5">
        {list.map((cp) => (
          <li key={cp.id} className={`rounded-lg p-2 text-xs ${cp.pass ? 'bg-emerald-900/40' : 'bg-ink-800'}`}>
            <p className="font-semibold">
              {cp.pass ? '✅' : '⬜'} {cp.th}
            </p>
            <p className="mt-0.5 text-slate-300">↳ {cp.note}</p>
          </li>
        ))}
      </ul>
    </Section>
  )
}

export function IntTestPanel() {
  return (
    <div className="space-y-3">
      <DeviceControls d="estop" mission={5} />
      <DeviceControls d="powerBoard" mission={5} />
      <DeviceControls d="touch" mission={5} />
      <TestResults />
    </div>
  )
}
