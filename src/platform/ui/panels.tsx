import { useEffect, useState } from 'react'
import { PLAT_LINKS } from '../../content'
import { scoreQuiz } from '../../engine/quiz'
import { useLab } from '../../store/lab'
import { Btn, Modal, Pill, Section, Fold } from '../../ui/common'
import { CurriculumCard } from '../../ui/CurriculumCard'
import { Quiz } from '../../ui/panels/MissionPanel'
import { BUDGET, PRICE } from '../engine/cloud'
import { DEVICE_INFO, PLAT_FIND_LIST, PLAT_FIND_TARGET, PLAT_FINAL_QUIZ, PLAT_MINI_QUIZ, PLAT_MISSIONS, platObjectives } from '../engine/missions'
import { platCtx, usePlat } from '../store'
import { platView, type PlatView } from '../view'
import { DeviceControls } from './controls'
import { PlatGuidePanelSection } from './guide'

/** The live view, refreshed a few times a second (it changes during the day replay). */
export function useView(): PlatView {
  const s = usePlat()
  const [now, setNow] = useState(performance.now())
  useEffect(() => {
    const t = setInterval(() => setNow(performance.now()), 250)
    return () => clearInterval(t)
  }, [])
  return platView(s, now)
}

function Gauge({ label, value, sub }: { label: string; value: number; sub: string }) {
  const pct = Math.round(Math.min(2, value) * 100)
  const col = value > 1 ? 'bg-rose-500' : value > 0.75 ? 'bg-amber-400' : 'bg-emerald-400'
  return (
    <div>
      <p className="text-sm">
        {label}: <b className="font-mono">{Number.isFinite(value) ? `${pct}%` : '—'}</b> <span className="text-xs text-slate-400">{sub}</span>
      </p>
      <div className="h-3 overflow-hidden rounded-full bg-white/10">
        <div className={`h-full rounded-full ${col}`} style={{ width: `${Math.min(100, pct)}%` }} />
      </div>
    </div>
  )
}

export function LiveStatus() {
  const v = useView()
  return (
    <Section title={`สถานะตอนนี้ · ${v.label}`}>
      {!v.online ? (
        <p className="text-sm font-semibold text-rose-300">❌ แอปยังใช้ไม่ได้: {v.offline}</p>
      ) : (
        <div className="space-y-2">
          <p className="text-sm">
            คนเข้า <b className="font-mono">{Math.round(v.rps).toLocaleString()}</b> ครั้ง/วินาที · ตอบใน <b className={v.latencyMs > 800 ? 'text-rose-300' : 'text-emerald-300'}>{v.latencyMs} ms</b> · ล้มเหลว <b className={v.errors > 0.01 ? 'text-rose-300' : 'text-emerald-300'}>{Math.round(v.errors * 100)}%</b>
          </p>
          <Gauge label="ภาระเซิร์ฟเวอร์" value={v.serverLoad} sub={`(${v.serving} เครื่องรับงาน)`} />
          <Gauge label="ภาระฐานข้อมูล" value={v.dbLoad} sub={`(${Math.round(v.dbQps).toLocaleString()} คำถาม/วินาที)`} />
        </div>
      )}
    </Section>
  )
}

/* ---------------- mission ---------------- */
export function PlatMissionPanel() {
  const s = usePlat()
  const p = s.progress
  const m = PLAT_MISSIONS[p.current]
  const st = platObjectives(m, platCtx(s))
  const done = p.completed.includes(m.id)
  const next = PLAT_MISSIONS[m.id + 1]
  const level = p.hintLevel[m.id] ?? 0
  const hasSolution = m.id >= 2 && m.id <= 6
  return (
    <div className="space-y-3">
      <div className="flex gap-1 overflow-x-auto scroll-thin pb-1">
        {PLAT_MISSIONS.map((x) => {
          const d = p.completed.includes(x.id)
          const unlocked = x.id === 0 || p.completed.includes(x.id - 1)
          return (
            <button
              key={x.id}
              onClick={() => s.goMission(x.id)}
              className={`min-h-11 shrink-0 rounded-xl border px-2 text-xs font-semibold ${p.current === x.id ? 'border-indigo-300 bg-indigo-500/25 text-white' : d ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-100' : unlocked ? 'border-white/15 text-slate-200' : 'border-white/5 text-slate-400'}`}
            >
              {d ? '✅' : unlocked ? '🔓' : '🔒'} {x.id === 7 ? 'สุดท้าย' : x.id}. {x.short}
            </button>
          )
        })}
      </div>
      <div>
        <p className="text-xs font-semibold text-indigo-300">
          {m.id === 7 ? 'ภารกิจสุดท้าย' : `ภารกิจที่ ${m.id}`} · ประมาณ {m.minutes} นาที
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
      {m.id >= 2 && m.id <= 5 && <LiveStatus />}
      <CurriculumCard career="platform" link={PLAT_LINKS[m.id]} done={done} />
      <PlatGuidePanelSection />
      {m.id === 1 && (
        <>
          <Section title={`ชิ้นส่วนที่ดูแล้ว (${p.found.length}/${PLAT_FIND_TARGET} ขึ้นไป)`}>
            <div className="flex flex-wrap gap-1">
              {PLAT_FIND_LIST.map((d) => (
                <button key={d} onClick={() => s.select(d)} className="min-h-9">
                  <Pill className={p.found.includes(d) ? 'bg-emerald-500/25 text-emerald-100' : 'bg-white/5 text-slate-300'}>
                    {p.found.includes(d) ? '✔' : '○'} {DEVICE_INFO[d].nameTh}
                  </Pill>
                </button>
              ))}
            </div>
          </Section>
          <Section title="Mini quiz">
            <Quiz qs={PLAT_MINI_QUIZ} answers={p.miniAnswers} onAnswer={s.answerMini} />
          </Section>
        </>
      )}
      {m.id === 6 && <DayResults />}
      {m.id === 7 && (
        <Section title={`แบบทดสอบ ${PLAT_FINAL_QUIZ.length} ข้อ`}>
          <Quiz qs={PLAT_FINAL_QUIZ} answers={p.finalAnswers} onAnswer={s.answerFinal} oneAtATime />
          {p.finalAnswers.every((a) => a !== null) && (
            <div className="mt-3 rounded-xl bg-emerald-900/40 p-3 text-center">
              <p className="mb-2 text-lg font-bold">
                คะแนน {scoreQuiz(PLAT_FINAL_QUIZ, p.finalAnswers)}/{PLAT_FINAL_QUIZ.length}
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

/* ---------------- build & data ---------------- */
export function PlatBuildPanel() {
  const mission = usePlat((s) => s.progress.current)
  return (
    <div className="space-y-2">
      <p className="text-sm text-slate-300">แตะชิ้นส่วนในฉากก็ตั้งค่าได้เหมือนกัน</p>
      <DeviceControls d="dns" mission={mission} />
      {mission >= 5 && <DeviceControls d="shield" mission={mission} />}
      <DeviceControls d="db" mission={mission} />
      <DeviceControls d="lb" mission={mission} />
      <DeviceControls d="servers" mission={Math.min(4, mission)} />
      <LiveStatus />
    </div>
  )
}

function Locked({ at }: { at: number }) {
  return <p className="rounded-xl bg-white/5 p-3 text-sm text-slate-300">🔒 ส่วนนี้จะเปิดให้ใช้ในภารกิจที่ {at} ตอนนี้ทำตามลูกศรไปก่อนได้เลย</p>
}

export function PlatDataPanel() {
  const mission = usePlat((s) => s.progress.current)
  return (
    <div className="space-y-2">
      {mission < 4 && <Locked at={4} />}
      <DeviceControls d="cache" mission={mission} />
      <DeviceControls d="cdn" mission={mission} />
      <DeviceControls d="backup" mission={mission} />
      <LiveStatus />
    </div>
  )
}

/* ---------------- Children's Day ---------------- */
function DayResults() {
  const r = usePlat((s) => s.testResults)
  const live = usePlat((s) => s.testLive)
  const score = usePlat((s) => s.progress.testScore)
  const run = usePlat((s) => s.runTest)
  const show = r ?? live
  return (
    <Section title={`จำลองวันเด็ก 09:00–21:00 (${show.total} ข้อ)`} right={<Btn variant="primary" onClick={run}>▶ จำลองวันเด็กทั้งวัน</Btn>}>
      {score && (
        <p className="mb-2 text-sm font-bold">
          ผลล่าสุด: <span className={score.score >= score.total ? 'text-emerald-300' : 'text-amber-300'}>{score.score}/{score.total}</span> · ค่าคลาวด์ {show.cost.toLocaleString()} / {BUDGET.toLocaleString()} บาท
        </p>
      )}
      <ul className="space-y-1.5">
        {show.checkpoints.map((cp) => (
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

export function PlatDayPanel() {
  const mission = usePlat((s) => s.progress.current)
  if (mission < 6) return <Locked at={6} />
  return (
    <div className="space-y-2">
      <DeviceControls d="servers" mission={mission} />
      <p className="text-xs text-slate-400">
        ราคา: เซิร์ฟเวอร์ {PRICE.serverHour} บาท/เครื่อง/ชม. · ฐานข้อมูล {PRICE.db} · Load Balancer {PRICE.lb} · แคช {PRICE.cache} · CDN {PRICE.cdn} · WAF {PRICE.waf} · สำรองข้อมูล {PRICE.backup} บาท/วัน
      </p>
      <DayResults />
    </div>
  )
}
