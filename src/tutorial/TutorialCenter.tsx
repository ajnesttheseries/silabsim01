/** 📘 The full user guide: using the site, the lab screen, and how to play each of the 15 stages. Opens anywhere (also from #tutorial). */
import { useLab } from '../store/lab'
import { Btn, Modal } from '../ui/common'
import { CAREER_NAME, CAREER_ORDER, GUIDES, guideById, SITE_GUIDE, type T } from './guides'
import { LabGuideView, ScreenGuide } from './HowTo'
import { useT, useTutorial, type TutorialView } from './store'

const TABS: Array<{ kind: TutorialView['kind']; icon: string; label: T }> = [
  { kind: 'site', icon: '🌐', label: ['ใช้งานเว็บไซต์', 'Using the site'] },
  { kind: 'screen', icon: '🎮', label: ['หน้าจอในแล็บ', 'Lab screen'] },
  { kind: 'stages', icon: '🗺️', label: ['วิธีเล่นแต่ละด่าน', 'Stage guides'] },
]

function SiteGuide() {
  const t = useT()
  return (
    <div className="space-y-3">
      {SITE_GUIDE.map((ch) => (
        <section key={ch.icon} className="rounded-2xl border border-white/10 bg-ink-800/50 p-3">
          <h3 className="mb-2 flex items-center gap-2 font-bold text-white">
            <span className="text-xl" aria-hidden>
              {ch.icon}
            </span>
            {t(ch.title)}
          </h3>
          <ol className="space-y-1.5 text-sm">
            {ch.steps.map((s, i) => (
              <li key={i} className="flex gap-2">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-cyan-500/20 text-[11px] font-bold text-cyan-100" aria-hidden>
                  {i + 1}
                </span>
                <span className="text-slate-200">{t(s)}</span>
              </li>
            ))}
          </ol>
        </section>
      ))}
    </div>
  )
}

function StagePicker() {
  const t = useT()
  const setView = useTutorial((s) => s.setView)
  return (
    <div className="space-y-2">
      <p className="text-sm text-slate-300">{t(['เลือกด่านเพื่อดูว่าต้องทำอะไรบ้าง ใช้เวลาเท่าไร และมีเคล็ดลับอะไร', 'Pick a stage to see what you will do, how long it takes and some tips'])}</p>
      {CAREER_ORDER.map((c) => (
        <section key={c} className="rounded-2xl border border-white/10 bg-ink-800/50 p-2.5">
          <h3 className="mb-2 flex items-center gap-2 text-sm font-bold text-white">
            <span aria-hidden>{CAREER_NAME[c].icon}</span>
            {t(CAREER_NAME[c].name)}
          </h3>
          <div className="grid gap-1.5 sm:grid-cols-3">
            {GUIDES.filter((g) => g.career === c).map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => setView({ kind: 'stages', id: g.id })}
                className="flex min-h-11 items-center gap-2 rounded-xl border border-white/10 bg-ink-900/60 px-2.5 py-2 text-left text-xs hover:border-cyan-400/60 hover:bg-ink-700/60"
              >
                <span className="text-lg" aria-hidden>
                  {g.icon}
                </span>
                <span className="min-w-0">
                  <span className="block font-semibold text-white">{t(g.title)}</span>
                  <span className="text-slate-400">
                    ⏱ ~{g.minutes} {t(['นาที', 'min'])}
                    {g.kit ? ' · 🔌 ESP32' : ''}
                  </span>
                </span>
              </button>
            ))}
          </div>
        </section>
      ))}
    </div>
  )
}

export default function TutorialCenter() {
  const view = useTutorial((s) => s.view)
  const setView = useTutorial((s) => s.setView)
  const close = useTutorial((s) => s.close)
  const start = useTutorial((s) => s.start)
  const route = useLab((s) => s.route)
  const t = useT()
  const guide = view.kind === 'stages' && view.id ? guideById(view.id) : null
  return (
    <Modal open onClose={close} wide title={<span data-no-tr>📘 {t(['คู่มือใช้งาน Virtual SI Lab', 'Virtual SI Lab user guide'])}</span>}>
      <div data-no-tr>
        <div role="tablist" aria-label={t(['หัวข้อคู่มือ', 'Guide sections'])} className="mb-4 grid grid-cols-3 gap-1 rounded-2xl bg-ink-800/70 p-1">
          {TABS.map((x) => {
            const on = view.kind === x.kind
            return (
              <button
                key={x.kind}
                type="button"
                role="tab"
                aria-selected={on}
                onClick={() => setView({ kind: x.kind })}
                className={`flex min-h-11 flex-col items-center justify-center rounded-xl px-1 text-xs font-semibold sm:flex-row sm:gap-1.5 sm:text-sm ${on ? 'bg-cyan-500 text-on-accent' : 'text-slate-200 hover:bg-white/10'}`}
              >
                <span aria-hidden>{x.icon}</span>
                {t(x.label)}
              </button>
            )
          })}
        </div>

        <div role="tabpanel">
          {view.kind === 'site' && <SiteGuide />}
          {view.kind === 'screen' && (
            <>
              <p className="mb-3 text-sm text-slate-300">{t(['ทุกแล็บใช้หน้าจอแบบเดียวกัน รู้จักครั้งเดียวเล่นได้ทั้ง 15 ด่าน', 'Every lab uses the same screen layout: learn it once, play all 15 stages'])}</p>
              <ScreenGuide />
            </>
          )}
          {view.kind === 'stages' && !guide && <StagePicker />}
          {guide && (
            <>
              <Btn variant="ghost" className="mb-3" onClick={() => setView({ kind: 'stages' })}>
                ← {t(['ทุกด่าน', 'All stages'])}
              </Btn>
              <LabGuideView g={guide} />
              <div className="mt-4 flex flex-wrap gap-2">
                {route === guide.route ? (
                  <Btn variant="primary" onClick={close}>
                    {t(['กลับไปเล่นต่อ', 'Back to the lab'])}
                  </Btn>
                ) : (
                  start && (
                    <Btn
                      variant="primary"
                      onClick={() => {
                        close()
                        start(guide)
                      }}
                    >
                      ▶ {t(['เริ่มด่านนี้', 'Start this stage'])}
                    </Btn>
                  )
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </Modal>
  )
}
