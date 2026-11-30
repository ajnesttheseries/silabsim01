/** "How to play" for one stage: the shared guide view, and the ❓ button every lab's top bar shows. */
import { useState } from 'react'
import { useLab } from '../store/lab'
import { Btn, Fold, Modal } from '../ui/common'
import { CAREER_NAME, guideByRoute, LAB_SCREEN, type LabGuide } from './guides'
import { useT, useTutorial } from './store'

export function LabGuideView({ g }: { g: LabGuide }) {
  const t = useT()
  const c = CAREER_NAME[g.career]
  const last = g.missions.length - 1
  return (
    <div className="space-y-4 text-sm" data-no-tr>
      <div className="flex items-start gap-3">
        <span className="text-4xl leading-none" aria-hidden>
          {g.icon}
        </span>
        <div className="min-w-0">
          <p className="text-xs text-slate-400">
            {c.icon} {t(c.name)}
          </p>
          <h3 className="text-base font-bold text-white">{t(g.title)}</h3>
          <p className="text-xs text-slate-400">
            ⏱ ~{g.minutes} {t(['นาที', 'min'])} · {g.missions.length} {t(['ภารกิจ', 'missions'])}
            {g.kit ? ` · 🔌 ${t(['ใช้บอร์ดจำลองหรือ ESP32 จริงก็ได้', 'virtual board or a real ESP32'])}` : ''}
          </p>
        </div>
      </div>
      <p className="rounded-xl bg-ink-800/60 p-3 text-slate-200">{t(g.story)}</p>

      <section aria-label={t(['ภารกิจทีละขั้น', 'Missions step by step'])}>
        <h4 className="mb-2 font-semibold text-cyan-100">🗺️ {t(['ภารกิจทีละขั้น', 'Missions step by step'])}</h4>
        <ol className="space-y-1.5">
          {g.missions.map((m, i) => (
            <li key={i} className="flex gap-2">
              <span
                className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${i === last ? 'bg-amber-400/25 text-amber-100' : 'bg-cyan-500/20 text-cyan-100'}`}
                aria-hidden
              >
                {i === last ? '🏆' : i}
              </span>
              <span className="text-slate-200">
                <span className="sr-only">{t(['ภารกิจ', 'Mission'])} {i}: </span>
                {t(m)}
              </span>
            </li>
          ))}
        </ol>
      </section>

      <section>
        <h4 className="mb-2 font-semibold text-cyan-100">🧰 {t(['แท็บในแผงควบคุม', 'Panel tabs'])}</h4>
        <ul className="space-y-1.5">
          {g.tabs.map((x, i) => (
            <li key={i} className="rounded-lg bg-ink-800/50 px-3 py-2 text-slate-200">
              {t(x)}
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h4 className="mb-2 font-semibold text-cyan-100">💡 {t(['เคล็ดลับ', 'Tips'])}</h4>
        <ul className="list-disc space-y-1 pl-5 text-slate-200">
          {g.tips.map((x, i) => (
            <li key={i}>{t(x)}</li>
          ))}
        </ul>
      </section>
    </div>
  )
}

/** what every lab screen has in common */
export function ScreenGuide() {
  const t = useT()
  return (
    <ul className="grid gap-2 sm:grid-cols-2" data-no-tr>
      {LAB_SCREEN.map((x) => (
        <li key={x.icon} className="flex gap-3 rounded-xl border border-white/10 bg-ink-800/50 p-3">
          <span className="text-2xl leading-none" aria-hidden>
            {x.icon}
          </span>
          <span className="min-w-0 text-sm">
            <b className="block text-white">{t(x.title)}</b>
            <span className="text-slate-300">{t(x.text)}</span>
          </span>
        </li>
      ))}
    </ul>
  )
}

/** ❓ in a lab's top bar: how to play the stage that is open now */
export function HowToButton({ heading = false }: { heading?: boolean }) {
  const route = useLab((s) => s.route)
  const showAll = useTutorial((s) => s.show)
  const t = useT()
  const [open, setOpen] = useState(false)
  const g = guideByRoute(route)
  if (!g) return null
  const label = t(['วิธีเล่นด่านนี้', 'How to play this stage'])
  return (
    <>
      {/* labs whose top bar has no page heading get one here, for screen readers */}
      {heading && (
        <h1 className="sr-only" data-no-tr>
          {t(CAREER_NAME[g.career].name)} · {t(g.title)}
        </h1>
      )}
      <Btn variant="ghost" onClick={() => setOpen(true)} aria-label={label} title={label} data-no-tr>
        ❓
      </Btn>
      <Modal open={open} onClose={() => setOpen(false)} wide title={<span data-no-tr>❓ {label}</span>}>
        <LabGuideView g={g} />
        <div className="mt-4">
          <Fold summary={<span data-no-tr>🎮 {t(['หน้าจอในแล็บใช้อย่างไร', 'How the lab screen works'])}</span>}>
            <ScreenGuide />
          </Fold>
        </div>
        <div className="mt-4 flex flex-wrap gap-2" data-no-tr>
          <Btn variant="primary" onClick={() => setOpen(false)}>
            {t(['เข้าใจแล้ว เล่นต่อ', 'Got it, back to the lab'])}
          </Btn>
          <Btn
            onClick={() => {
              setOpen(false)
              showAll({ kind: 'site' })
            }}
          >
            📘 {t(['คู่มือใช้งานทั้งหมด', 'Full user guide'])}
          </Btn>
        </div>
      </Modal>
    </>
  )
}
