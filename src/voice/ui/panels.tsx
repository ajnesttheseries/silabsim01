import { useEffect, useRef, useState } from 'react'
import { VOICE_LINKS } from '../../content'
import { scoreQuiz } from '../../engine/quiz'
import { useLab } from '../../store/lab'
import { Btn, Modal, Pill, Section, Fold } from '../../ui/common'
import { CurriculumCard } from '../../ui/CurriculumCard'
import { Quiz } from '../../ui/panels/MissionPanel'
import { DEVICE_INFO, VOICE_FIND_LIST, VOICE_FIND_TARGET, VOICE_FINAL_QUIZ, VOICE_MINI_QUIZ, VOICE_MISSIONS, voiceObjectives } from '../engine/missions'
import { BACKGROUND_TH, BACKGROUNDS, BOARD_KB, delivery, evaluate, MODELS, SPEAKER_TH, SPEAKERS, staleModel, type Background } from '../engine/voice'
import { useVoice, voiceCtx } from '../store'
import { drawSpectro, type SoundKind } from '../spectro'
import { voiceView, type VoiceView } from '../view'
import { DeviceControls } from './controls'
import { VoiceGuidePanelSection } from './guide'

/** The live view, refreshed a few times a second (it changes while recording, training and replaying). */
export function useView(): VoiceView {
  const s = useVoice()
  const [now, setNow] = useState(performance.now())
  useEffect(() => {
    const t = setInterval(() => setNow(performance.now()), 200)
    return () => clearInterval(t)
  }, [])
  return voiceView(s, now)
}

function Spectro({ kind, label, count }: { kind: SoundKind; label: string; count: number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const g = ref.current?.getContext('2d')
    if (g) drawSpectro(g, 160, 64, kind)
  }, [kind])
  return (
    <figure className={`rounded-lg border p-1 ${count > 0 ? 'border-cyan-400/40' : 'border-white/10 opacity-50'}`}>
      <canvas ref={ref} width={160} height={64} className="h-16 w-full rounded" aria-label={`ภาพของเสียง ${label}`} />
      <figcaption className="mt-0.5 text-[11px] text-slate-300">
        {label} · <b>{count}</b> คลิป
      </figcaption>
    </figure>
  )
}

export function SoundGallery() {
  const c = useVoice((s) => s.cfg)
  return (
    <Section title="🎨 ภาพของเสียงที่ AI เห็น (สเปกโตรแกรม)">
      <p className="mb-2 text-xs text-slate-300">แนวนอนคือเวลา แนวตั้งคือเสียงสูง-ต่ำ สีสว่างคือเสียงดัง คำสั่งมี 2 ก้อน ("เฮ้ไบต์" + "เปิดไฟ") เสียงเด็กอยู่สูงกว่าเสียงผู้ใหญ่</p>
      <div className="grid grid-cols-3 gap-1.5">
        {SPEAKERS.map((w) => (
          <Spectro key={w} kind={w} label={SPEAKER_TH[w]} count={c.rec[w]} />
        ))}
        {BACKGROUNDS.map((b) => (
          <Spectro key={b} kind={b} label={BACKGROUND_TH[b]} count={c.bg[b]} />
        ))}
      </div>
    </Section>
  )
}

/* ---------------- AI status ---------------- */
function Bar({ label, value, good, fmt = (v) => `${Math.round(v * 100)}%`, invert = false, max = 1 }: { label: string; value: number; good: boolean; fmt?: (v: number) => string; invert?: boolean; max?: number }) {
  const w = Math.min(100, (value / max) * 100)
  return (
    <div>
      <p className="flex justify-between text-xs">
        <span>{label}</span>
        <b className={`font-mono ${good ? 'text-emerald-300' : 'text-amber-300'}`}>{fmt(value)}</b>
      </p>
      <div className="h-2.5 overflow-hidden rounded-full bg-white/10">
        <div className={`h-full rounded-full ${good ? 'bg-emerald-400' : invert ? 'bg-rose-400' : 'bg-amber-400'}`} style={{ width: `${w}%` }} />
      </div>
    </div>
  )
}

export function AiStatus() {
  const cfg = useVoice((s) => s.cfg)
  const trained = useVoice((s) => s.trained)
  const mission = useVoice((s) => s.progress.current)
  const v = useView()
  if (v.training !== null)
    return (
      <Section title="🧠 กำลังฝึก AI">
        <div className="h-3 overflow-hidden rounded-full bg-white/10">
          <div className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-fuchsia-400" style={{ width: `${v.training * 100}%` }} />
        </div>
        <p className="mt-1 text-xs text-slate-300">AI กำลังดูภาพของเสียงทีละคลิป แล้วปรับตัวเองให้แยกคำสั่งออกจากเสียงอื่น…</p>
      </Section>
    )
  if (!trained) return <Section title="🧠 สถานะ AI">{mission >= 3 ? 'ยังไม่ได้ฝึก กด "🧠 ฝึก AI" ที่โน้ตบุ๊ก' : 'อัดเสียงตัวอย่างให้ครบก่อน แล้วค่อยฝึก AI ในภารกิจที่ 3'}</Section>
  const m = evaluate(trained, cfg.threshold)
  const stale = staleModel(cfg, trained)
  const d = delivery(trained, cfg.deploy)
  return (
    <Section title={`🧠 สถานะ AI · โมเดล${MODELS[trained.model].th} ${MODELS[trained.model].kb.toLocaleString()} KB ${m.fitsBoard ? '✓ ใส่บอร์ดได้' : `✗ เกิน ${BOARD_KB} KB`}`}>
      {stale && <p className="mb-2 rounded-lg bg-amber-900/40 p-2 text-xs text-amber-100">⚠️ ข้อมูลหรือการตั้งค่าเปลี่ยนหลังฝึก ตัวเลขด้านล่างเป็นของ AI ตัวเดิม กด "ฝึก AI" ใหม่</p>}
      <div className="space-y-1.5">
        <Bar label="ข้อสอบที่ AI เคยเห็น (ข้อมูลฝึก)" value={m.trainAcc} good={m.trainAcc >= 0.9} />
        <Bar label="ข้อสอบที่ AI ไม่เคยเห็น (ชุดทดสอบ)" value={m.testAcc} good={m.testAcc >= 0.9} />
        {m.fit === 'over' && <p className="text-xs text-amber-200">ฝึกนานไป: ข้อมูลฝึกเกือบเต็ม แต่ชุดทดสอบต่ำ = ท่องจำ (Overfitting)</p>}
        {m.fit === 'under' && <p className="text-xs text-amber-200">ฝึกน้อยรอบไป AI ยังไม่เข้าใจ (Underfitting)</p>}
        {mission >= 4 && (
          <>
            <p className="pt-1 text-xs font-semibold text-slate-200">ได้ยินคำสั่ง (ความมั่นใจ {cfg.threshold.toFixed(2)})</p>
            {SPEAKERS.filter((w) => mission >= 5 || w !== 'elder').map((w) => (
              <Bar key={w} label={SPEAKER_TH[w]} value={m.recall[w]} good={m.recall[w] >= (w === 'elder' ? 0.85 : 0.9)} />
            ))}
            <p className="pt-1 text-xs font-semibold text-slate-200">ไฟเปิดเองมั่ว (ครั้ง/ชั่วโมง ควรไม่เกิน 1)</p>
            {(['tv', 'music'] as Background[]).map((b) => (
              <Bar key={b} label={BACKGROUND_TH[b]} value={m.falsePerHour[b]} max={6} invert good={m.falsePerHour[b] <= 1} fmt={(x) => x.toFixed(1)} />
            ))}
          </>
        )}
        {mission >= 5 && (
          <>
            <Bar label="ได้ยินในห้องเสียงดัง (ปาร์ตี้)" value={m.noisyRecall} good={m.noisyRecall >= 0.8} />
            <p className="text-xs">
              ใส่ AI ที่: <b>{cfg.deploy === 'edge' ? '📟 บอร์ดในโคมไฟ' : cfg.deploy === 'cloud' ? '☁️ คลาวด์' : 'ยังไม่ได้ใส่'}</b>
              {d.works ? ` · ตอบใน ${d.ms} ms` : d.why ? ` · ${d.why}` : ''}
            </p>
          </>
        )}
      </div>
    </Section>
  )
}

/* ---------------- mission ---------------- */
export function VoiceMissionPanel() {
  const s = useVoice()
  const p = s.progress
  const m = VOICE_MISSIONS[p.current]
  const st = voiceObjectives(m, voiceCtx(s))
  const done = p.completed.includes(m.id)
  const next = VOICE_MISSIONS[m.id + 1]
  const level = p.hintLevel[m.id] ?? 0
  const hasSolution = m.id >= 2 && m.id <= 5
  return (
    <div className="space-y-3">
      <div className="flex gap-1 overflow-x-auto scroll-thin pb-1">
        {VOICE_MISSIONS.map((x) => {
          const d = p.completed.includes(x.id)
          const unlocked = x.id === 0 || p.completed.includes(x.id - 1)
          return (
            <button
              key={x.id}
              onClick={() => s.goMission(x.id)}
              className={`min-h-11 shrink-0 rounded-xl border px-2 text-xs font-semibold ${p.current === x.id ? 'border-cyan-300 bg-cyan-500/25 text-white' : d ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-100' : unlocked ? 'border-white/15 text-slate-200' : 'border-white/5 text-slate-400'}`}
            >
              {d ? '✅' : unlocked ? '🔓' : '🔒'} {x.id === 6 ? 'สุดท้าย' : x.id}. {x.short}
            </button>
          )
        })}
      </div>
      <div>
        <p className="text-xs font-semibold text-cyan-300">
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
      {m.id >= 3 && m.id <= 4 && <AiStatus />}
      <CurriculumCard career="aiot" link={VOICE_LINKS[m.id]} done={done} />
      <VoiceGuidePanelSection />
      {m.id === 1 && (
        <>
          <Section title={`ชิ้นส่วนที่ดูแล้ว (${p.found.length}/${VOICE_FIND_TARGET} ขึ้นไป)`}>
            <div className="flex flex-wrap gap-1">
              {VOICE_FIND_LIST.map((d) => (
                <button key={d} onClick={() => s.select(d)} className="min-h-9">
                  <Pill className={p.found.includes(d) ? 'bg-emerald-500/25 text-emerald-100' : 'bg-white/5 text-slate-300'}>
                    {p.found.includes(d) ? '✔' : '○'} {DEVICE_INFO[d].nameTh}
                  </Pill>
                </button>
              ))}
            </div>
          </Section>
          <Section title="Mini quiz">
            <Quiz qs={VOICE_MINI_QUIZ} answers={p.miniAnswers} onAnswer={s.answerMini} />
          </Section>
        </>
      )}
      {m.id === 2 && <SoundGallery />}
      {m.id === 5 && <DayResults />}
      {m.id === 6 && (
        <Section title={`แบบทดสอบ ${VOICE_FINAL_QUIZ.length} ข้อ`}>
          <Quiz qs={VOICE_FINAL_QUIZ} answers={p.finalAnswers} onAnswer={s.answerFinal} oneAtATime />
          {p.finalAnswers.every((a) => a !== null) && (
            <div className="mt-3 rounded-xl bg-emerald-900/40 p-3 text-center">
              <p className="mb-2 text-lg font-bold">
                คะแนน {scoreQuiz(VOICE_FINAL_QUIZ, p.finalAnswers)}/{VOICE_FINAL_QUIZ.length}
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
        {m.theory.formula && <p className="mb-3 rounded-xl bg-ink-800 p-3 text-center font-mono text-base text-cyan-100">{m.theory.formula}</p>}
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

/* ---------------- data / train / day ---------------- */
export function VoiceDataPanel() {
  const mission = useVoice((s) => s.progress.current)
  if (mission < 2) return <Locked at={2} />
  return (
    <div className="space-y-2">
      <p className="text-sm text-slate-300">แตะไมโครโฟนหรือทีวีในฉากก็อัดเสียงได้เหมือนกัน</p>
      <DeviceControls d="mic" mission={mission} />
      <DeviceControls d="tv" mission={mission} />
      <SoundGallery />
    </div>
  )
}

export function VoiceTrainPanel() {
  const mission = useVoice((s) => s.progress.current)
  if (mission < 3) return <Locked at={3} />
  return (
    <div className="space-y-2">
      <DeviceControls d="laptop" mission={mission} />
      <AiStatus />
    </div>
  )
}

function DayResults() {
  const r = useVoice((s) => s.testResults)
  const score = useVoice((s) => s.progress.testScore)
  const run = useVoice((s) => s.runTest)
  return (
    <Section title="จำลองหนึ่งวันในห้องนอน (5 ข้อ)" right={<Btn variant="primary" onClick={run}>▶ จำลองหนึ่งวัน</Btn>}>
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
        <p className="text-xs text-slate-300">กดปุ่มเพื่อดูโคมไฟผ่าน 6 เหตุการณ์ตั้งแต่เช้าจนค่ำ แล้วดูภาพย้อนในฉาก</p>
      )}
    </Section>
  )
}

export function VoiceDayPanel() {
  const mission = useVoice((s) => s.progress.current)
  if (mission < 4) return <Locked at={4} />
  return (
    <div className="space-y-2">
      <DeviceControls d="board" mission={mission} />
      {mission >= 5 ? <DayResults /> : <AiStatus />}
    </div>
  )
}
