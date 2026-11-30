import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { CAREER_QUESTIONS, rankCareers, scoreCareers, type Bi } from './careerMatch'
import type { RoomId } from './RoomArt'

export interface QuizRoom {
  id: RoomId
  icon: string
  accent: string
  career: Bi
  desc: Bi
  doors: Array<{ area: Bi; minutes: number; finished: boolean; started: boolean; done: number; total: number; onStart: () => void; onResult: () => void }>
}

/** "Which career suits you?" dialog: 5 taps, then a result with a one-tap start. */
export function CareerQuiz({
  lang,
  rooms,
  onClose,
  onResult,
  onTour,
}: {
  lang: 'th' | 'en'
  rooms: QuizRoom[]
  onClose: () => void
  /** best match first */
  onResult: (ranked: RoomId[]) => void
  onTour: (id: RoomId) => void
}) {
  const L = (th: string, en: string) => (lang === 'en' ? en : th)
  const pick = (b: Bi) => (lang === 'en' ? b.en : b.th)
  const [answers, setAnswers] = useState<Array<number | null>>(() => CAREER_QUESTIONS.map(() => null))
  const [step, setStep] = useState(0)
  const panel = useRef<HTMLDivElement>(null)
  const done = step >= CAREER_QUESTIONS.length

  const closeRef = useRef(onClose)
  closeRef.current = onClose
  // once: focus into the dialog, Esc closes, Tab stays inside, focus returns to the opener
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null
    panel.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') return closeRef.current()
      if (e.key !== 'Tab' || !panel.current) return
      const f = [...panel.current.querySelectorAll<HTMLElement>('button:not([disabled])')]
      if (!f.length) return
      if (e.shiftKey && (document.activeElement === f[0] || document.activeElement === panel.current)) {
        e.preventDefault()
        f[f.length - 1].focus()
      } else if (!e.shiftKey && document.activeElement === f[f.length - 1]) {
        e.preventDefault()
        f[0].focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      if (before?.isConnected) before.focus()
    }
  }, [])
  // after each answer, put keyboard focus on the first choice of the next question
  useEffect(() => {
    if (step > 0) panel.current?.querySelector<HTMLElement>('.cin-quiz-choice, .cin-btn')?.focus()
  }, [step])

  const choose = (k: number) => {
    const next = answers.map((a, i) => (i === step ? k : a))
    setAnswers(next)
    // a short beat so the tap is seen before the next question slides in
    window.setTimeout(() => {
      setStep((s) => s + 1)
      if (step === CAREER_QUESTIONS.length - 1) onResult(rankCareers(next))
    }, 220)
  }
  const restart = () => {
    setAnswers(CAREER_QUESTIONS.map(() => null))
    setStep(0)
  }

  const ranked = rankCareers(answers)
  const scores = scoreCareers(answers)
  const best = rooms.find((r) => r.id === ranked[0])!
  const q = CAREER_QUESTIONS[Math.min(step, CAREER_QUESTIONS.length - 1)]

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-4" onClick={onClose}>
      <div
        ref={panel}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={L('แบบทดสอบ สายไหนใช่เรา', 'Which career suits you? quiz')}
        className="cin-quiz max-h-[92svh] w-full max-w-lg overflow-y-auto rounded-t-3xl p-4 outline-none sm:rounded-3xl sm:p-6"
        style={{ '--accent': done ? best.accent : '#67e8f9' } as CSSProperties}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between gap-2">
          <p className="cin-kicker">🤔 {L('สายไหนใช่เรา?', 'Which career suits you?')}</p>
          <button className="cin-btn-ghost !min-h-11 !min-w-11 !px-0" onClick={onClose} aria-label={L('ปิด', 'Close')}>
            ✕
          </button>
        </div>

        {!done ? (
          <>
            <div className="mb-4 flex gap-1.5" aria-hidden>
              {CAREER_QUESTIONS.map((_, i) => (
                <span key={i} className={`h-1.5 flex-1 rounded-full ${i < step ? 'bg-cyan-300' : i === step ? 'bg-white' : 'bg-white/15'}`} />
              ))}
            </div>
            <p className="text-xs font-semibold text-white/60">
              {L('ข้อ', 'Question')} {step + 1}/{CAREER_QUESTIONS.length}
            </p>
            <h3 key={step} className="cin-quiz-q mt-1 text-xl font-extrabold leading-snug text-white sm:text-2xl">
              {pick(q.q)}
            </h3>
            <div key={`c${step}`} className="cin-quiz-q mt-4 grid gap-2">
              {q.choices.map((c, k) => (
                <button
                  key={k}
                  className={`cin-quiz-choice flex min-h-12 items-center gap-3 rounded-2xl px-3 py-2.5 text-left text-sm text-white ${answers[step] === k ? 'is-picked' : ''}`}
                  onClick={() => choose(k)}
                >
                  <span className="text-2xl leading-none" aria-hidden>
                    {c.icon}
                  </span>
                  <span>{pick(c.text)}</span>
                </button>
              ))}
            </div>
            <div className="mt-4 flex items-center justify-between">
              <button className="cin-btn-ghost !min-h-11" disabled={step === 0} onClick={() => setStep(step - 1)}>
                ← {L('ย้อนกลับ', 'Back')}
              </button>
              <p className="text-xs text-white/50">{L('ไม่มีถูกผิด ตอบตามใจได้เลย', 'No right or wrong answers')}</p>
            </div>
          </>
        ) : (
          <div className="cin-quiz-q">
            <p className="text-sm font-semibold text-white/70">⭐ {L('สายที่เข้ากับน้องที่สุดคือ', 'Your best match is')}</p>
            <div className="mt-2 flex items-center gap-3">
              <span className="text-5xl leading-none">{best.icon}</span>
              <div>
                <h3 className="text-2xl font-black leading-tight" style={{ color: 'var(--accent-ink)' }}>
                  {pick(best.career)}
                </h3>
                <p className="text-xs text-white/60">{lang === 'en' ? best.career.th : best.career.en}</p>
              </div>
            </div>
            <p className="mt-3 text-sm text-white/85">{pick(best.desc)}</p>

            <div className="mt-4 grid gap-2">
              {best.doors.map((d, k) => (
                <button key={k} className={k === 0 ? 'cin-btn w-full justify-between' : 'cin-btn-ghost w-full justify-between'} onClick={d.finished ? d.onResult : d.onStart}>
                  <span className="text-left">
                    {d.finished ? '🏅' : d.started ? '▶' : '🚪'} {L('ด่าน', 'Stage')} {k + 1} · {pick(d.area)}
                  </span>
                  <span className="shrink-0 text-xs opacity-80">
                    {d.finished ? L('ผ่านแล้ว', 'finished') : d.started ? `${d.done}/${d.total}` : `~${d.minutes} ${L('นาที', 'min')}`}
                  </span>
                </button>
              ))}
            </div>

            <p className="mt-5 text-xs font-semibold text-white/60">{L('ความเข้ากันกับแต่ละสาย', 'How well each career matches')}</p>
            <ul className="mt-2 grid gap-1.5">
              {ranked.map((id) => {
                const r = rooms.find((x) => x.id === id)!
                const pct = Math.round((scores[id] / CAREER_QUESTIONS.length) * 100)
                return (
                  <li key={id}>
                    <button className="flex w-full items-center gap-2 rounded-lg px-1 py-1 text-left hover:bg-white/5" onClick={() => onTour(id)} title={L('ดูห้องนี้', 'See this lab')}>
                      <span className="w-6 text-center">{r.icon}</span>
                      <span className="w-28 shrink-0 truncate text-xs text-white/80 sm:w-40">{pick(r.career)}</span>
                      <span className="h-2 flex-1 overflow-hidden rounded-full bg-white/10">
                        <span className="block h-full rounded-full transition-all duration-700" style={{ width: `${Math.max(pct, 4)}%`, background: r.accent }} />
                      </span>
                      <span className="w-10 text-right text-xs tabular-nums text-white/70">{pct}%</span>
                    </button>
                  </li>
                )
              })}
            </ul>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
              <button className="cin-btn-ghost !min-h-11" onClick={restart}>
                ↺ {L('ทำใหม่', 'Try again')}
              </button>
              <button className="cin-btn-ghost !min-h-11" onClick={() => onTour(best.id)}>
                🎬 {L('ดูห้องนี้แบบภาพยนตร์', 'See this lab in the tour')}
              </button>
            </div>
            <p className="mt-3 text-center text-xs text-white/50">{L('ผลนี้เป็นแค่จุดเริ่มต้นสนุก ๆ ทุกห้องลองได้หมด!', 'Just a fun starting point. Every lab is open to you!')}</p>
          </div>
        )}
      </div>
    </div>
  )
}
