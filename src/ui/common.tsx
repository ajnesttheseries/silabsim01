import { useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { DEVELOPER } from '../content'
import { useLab } from '../store/lab'

/** Name on the certificate, editable right above it (for students who skipped it on the home page). */
export function CertNameFields() {
  const profile = useLab((s) => s.profile)
  const setProfile = useLab((s) => s.setProfile)
  const [nick, setNick] = useState(profile.nickname)
  const [school, setSchool] = useState(profile.school)
  // redraw the certificate shortly after typing stops
  useEffect(() => {
    const t = setTimeout(() => {
      const next = { nickname: nick.trim().slice(0, 30), school: school.trim().slice(0, 60) }
      if (next.nickname !== profile.nickname || next.school !== profile.school) setProfile(next)
    }, 400)
    return () => clearTimeout(t)
  }, [nick, school, profile.nickname, profile.school, setProfile])
  const input = 'min-h-11 w-full rounded-xl border border-white/15 bg-ink-900/70 px-3 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none'
  return (
    <div className="mb-3 rounded-xl bg-ink-800/60 p-3">
      <p className="mb-2 text-sm font-semibold text-white">✏️ ชื่อบนใบประกาศ</p>
      <div className="grid gap-2 sm:grid-cols-2">
        <input aria-label="ชื่อเล่น" value={nick} onChange={(e) => setNick(e.target.value)} maxLength={30} placeholder="ชื่อเล่น เช่น น้องฟ้า" className={input} />
        <input aria-label="โรงเรียน" value={school} onChange={(e) => setSchool(e.target.value)} maxLength={60} placeholder="โรงเรียน (ไม่บังคับ)" className={input} />
      </div>
      <p className="mt-1.5 text-xs text-slate-400">พิมพ์แล้วใบประกาศด้านล่างจะเปลี่ยนตามทันที</p>
    </div>
  )
}

type Variant = 'primary' | 'ghost' | 'danger' | 'success' | 'soft'

const VARIANT: Record<Variant, string> = {
  primary: 'bg-cyan-500 text-on-accent hover:bg-cyan-400 shadow-[0_0_18px_rgba(34,211,238,0.35)]',
  ghost: 'bg-transparent text-cyan-100 border border-cyan-400/40 hover:bg-cyan-400/10',
  danger: 'bg-rose-600 text-on-danger hover:bg-rose-500',
  success: 'bg-emerald-500 text-on-accent hover:bg-emerald-400',
  soft: 'bg-ink-700/70 text-cyan-50 hover:bg-ink-700 border border-white/10',
}

/** Light/dark switch for the 2D interface (the 3D scenes always stay dark). */
/** TH | EN switch. Thai is the source text; English comes from the translation dictionary. */
export function LangToggle({ className = '' }: { className?: string }) {
  const lang = useLab((s) => s.lang)
  const setLang = useLab((s) => s.setLang)
  return (
    <div className={`inline-flex min-h-11 items-center overflow-hidden rounded-xl border border-white/15 bg-white/5 text-xs font-bold ${className}`} role="group" aria-label="Language / ภาษา" data-no-tr>
      {(['th', 'en'] as const).map((l) => (
        <button key={l} type="button" onClick={() => setLang(l)} aria-pressed={lang === l} className={`min-h-11 min-w-11 px-2 transition focus-visible:[outline-offset:-3px] ${lang === l ? 'bg-cyan-500 text-on-accent' : 'text-slate-300 hover:bg-white/10'}`}>
          {l === 'th' ? 'ไทย' : 'EN'}
        </button>
      ))}
    </div>
  )
}

/** Light/dark switch: shows what a press will do (sun + "light" while dark, moon + "dark" while light). */
export function ThemeToggle({ withLabel = false, className = '' }: { withLabel?: boolean | 'sm'; className?: string }) {
  const theme = useLab((s) => s.theme)
  const setTheme = useLab((s) => s.setTheme)
  const en = useLab((s) => s.lang) === 'en'
  const light = theme === 'light'
  // labelled in both languages here: the home page carries its own Thai/English (no translator there)
  const label = light ? (en ? 'Dark' : 'มืด') : en ? 'Light' : 'สว่าง'
  return (
    <Btn variant="ghost" className={className} onClick={() => setTheme(light ? 'dark' : 'light')} title={light ? (en ? 'Switch to dark theme' : 'เปลี่ยนเป็นธีมมืด') : en ? 'Switch to light theme' : 'เปลี่ยนเป็นธีมสว่าง'}>
      <span aria-hidden>{light ? '🌙' : '☀️'}</span>
      <span className={withLabel === 'sm' ? 'sr-only sm:not-sr-only' : withLabel ? '' : 'sr-only'}>{label}</span>
    </Btn>
  )
}

export function Btn({ variant = 'soft', className = '', children, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      type="button"
      className={`inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold transition active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-40 ${VARIANT[variant]} ${className}`}
      {...rest}
    >
      {children}
    </button>
  )
}

export function Pill({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ${className}`}>{children}</span>
}

export function Section({ title, children, right }: { title: ReactNode; children: ReactNode; right?: ReactNode }) {
  return (
    <section className="rounded-2xl border border-white/10 bg-ink-900/70 p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-cyan-200">{title}</h3>
        {right}
      </div>
      {children}
    </section>
  )
}

export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: ReactNode; children: ReactNode; wide?: boolean }) {
  const titleId = useId()
  const panel = useRef<HTMLDivElement>(null)
  const closeRef = useRef(onClose)
  closeRef.current = onClose
  // keyboard: focus moves into the dialog, Esc closes, Tab stays inside, focus returns afterwards
  useEffect(() => {
    if (!open) return
    const before = document.activeElement as HTMLElement | null
    panel.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') return closeRef.current()
      if (e.key !== 'Tab' || !panel.current) return
      const f = [...panel.current.querySelectorAll<HTMLElement>('button:not([disabled]), input, select, textarea, a[href], [tabindex]:not([tabindex="-1"])')]
      if (!f.length) return
      const first = f[0]
      const last = f[f.length - 1]
      if (e.shiftKey && (document.activeElement === first || document.activeElement === panel.current)) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      if (before?.isConnected) before.focus()
    }
  }, [open])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-4" onClick={onClose} role="dialog" aria-modal="true" aria-labelledby={titleId}>
      <div
        ref={panel}
        tabIndex={-1}
        className={`glass anim-pop max-h-[92vh] w-full overflow-y-auto rounded-t-3xl p-4 outline-none sm:rounded-3xl sm:p-6 ${wide ? 'sm:max-w-3xl' : 'sm:max-w-lg'}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-start justify-between gap-3">
          <h2 id={titleId} className="text-lg font-bold text-cyan-100">{title}</h2>
          <Btn variant="ghost" onClick={onClose} aria-label="ปิด">
            ✕
          </Btn>
        </div>
        {children}
      </div>
    </div>
  )
}

export function Toasts() {
  const toasts = useLab((s) => s.toasts)
  const dismiss = useLab((s) => s.dismissToast)
  const color = { ok: 'border-emerald-400 bg-emerald-950/90', error: 'border-rose-400 bg-rose-950/90', warn: 'border-amber-400 bg-amber-950/90', info: 'border-cyan-400 bg-slate-900/90' }
  const icon = { ok: '✅', error: '⛔', warn: '⚠️', info: '💡' }
  return (
    <div className="pointer-events-none fixed inset-x-2 top-16 z-[60] flex flex-col items-center gap-2" aria-live="polite">
      {toasts.map((t) => (
        <button
          key={t.id}
          type="button"
          onClick={() => dismiss(t.id)}
          className={`anim-pop pointer-events-auto max-w-xl rounded-xl border-l-4 px-4 py-2 text-left text-sm shadow-xl ${color[t.kind]}`}
        >
          {icon[t.kind]} {t.text}
        </button>
      ))}
    </div>
  )
}

export function ConfirmDialog() {
  const c = useLab((s) => s.confirm)
  const close = useLab((s) => s.closeConfirm)
  return (
    <Modal open={!!c} onClose={close} title="ยืนยัน">
      <p className="mb-4 text-sm text-slate-200">{c?.text}</p>
      <div className="flex justify-end gap-2">
        <Btn variant="ghost" onClick={close}>
          ยกเลิก
        </Btn>
        <Btn
          variant="primary"
          onClick={() => {
            c?.onYes()
            close()
          }}
        >
          ตกลง
        </Btn>
      </div>
    </Modal>
  )
}

/** Original helper character: a small robot called "น้องไบต์". */
export function ByteBot({ size = 64, mood = 'happy' }: { size?: number; mood?: 'happy' | 'think' | 'alert' }) {
  const eye = mood === 'alert' ? '#fb7185' : '#22d3ee'
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" className="anim-float">
      <line x1="32" y1="6" x2="32" y2="14" stroke="#7dd3fc" strokeWidth="3" strokeLinecap="round" />
      <circle cx="32" cy="5" r="4" fill={mood === 'alert' ? '#fb7185' : '#facc15'} />
      <rect x="10" y="14" width="44" height="32" rx="12" fill="#1e40af" stroke="#7dd3fc" strokeWidth="2.5" />
      <rect x="16" y="20" width="32" height="18" rx="8" fill="#0b1226" />
      {mood === 'think' ? (
        <>
          <rect x="21" y="28" width="8" height="3" rx="1.5" fill={eye} />
          <rect x="35" y="28" width="8" height="3" rx="1.5" fill={eye} />
        </>
      ) : (
        <>
          <circle cx="25" cy="29" r="4" fill={eye} />
          <circle cx="39" cy="29" r="4" fill={eye} />
        </>
      )}
      <path d={mood === 'alert' ? 'M27 36 h10' : 'M26 35 q6 4 12 0'} stroke={eye} strokeWidth="2" fill="none" strokeLinecap="round" />
      <rect x="20" y="46" width="24" height="10" rx="4" fill="#1e3a8a" stroke="#7dd3fc" strokeWidth="2" />
      <rect x="4" y="24" width="6" height="12" rx="3" fill="#38bdf8" />
      <rect x="54" y="24" width="6" height="12" rx="3" fill="#38bdf8" />
      <circle cx="32" cy="51" r="2.2" fill="#22c55e" />
    </svg>
  )
}

export const fmtDuration = (s: number) => {
  const m = Math.floor(s / 60)
  const ss = Math.floor(s % 60)
  return `${m}:${String(ss).padStart(2, '0')}`
}

/** A tidy "show more" section: closed by default so the panel shows only what matters now. */
export function Fold({ summary, children, defaultOpen = false }: { summary: ReactNode; children: ReactNode; defaultOpen?: boolean }) {
  return (
    <details className="group rounded-2xl border border-white/10 bg-ink-900/50" open={defaultOpen}>
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded-2xl px-3 text-sm font-semibold text-slate-200 hover:bg-white/5 [&::-webkit-details-marker]:hidden">
        <span>{summary}</span>
        <span aria-hidden className="text-slate-400 transition group-open:rotate-180">
          ▾
        </span>
      </summary>
      <div className="px-3 pb-3">{children}</div>
    </details>
  )
}

/** One 🎥 button instead of a row of camera buttons (the guide still moves the camera by itself). */
export function CameraMenu<K extends string>({ presets, current, onPick }: { presets: Record<K, { th: string }>; current: K; onPick: (k: K) => void }) {
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const close = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false)
    }
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('pointerdown', close)
    window.addEventListener('keydown', esc)
    return () => {
      window.removeEventListener('pointerdown', close)
      window.removeEventListener('keydown', esc)
    }
  }, [open])
  const keys = Object.keys(presets) as K[]
  return (
    <div ref={box} className="pointer-events-auto relative">
      <button
        type="button"
        className="flex min-h-11 items-center gap-1.5 rounded-xl border border-white/10 bg-ink-900/85 px-3 text-xs font-semibold text-cyan-100 backdrop-blur hover:bg-ink-800"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-haspopup="menu"
      >
        <span aria-hidden>🎥</span>
        <span className="sr-only">มุมกล้อง: </span>
        {presets[current]?.th ?? ''}
        <span aria-hidden className="text-slate-400">
          ▾
        </span>
      </button>
      {open && (
        <div role="menu" className="glass anim-pop absolute left-0 top-12 z-30 w-48 rounded-2xl p-1">
          {keys.map((k) => (
            <button
              key={k}
              type="button"
              role="menuitemradio"
              aria-checked={k === current}
              className={`flex min-h-11 w-full items-center gap-2 rounded-xl px-3 text-left text-sm ${k === current ? 'bg-cyan-500/20 font-semibold text-white' : 'text-slate-200 hover:bg-white/5'}`}
              onClick={() => {
                onPick(k)
                setOpen(false)
              }}
            >
              {presets[k].th}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

/** Sound on/off for the ⚙️ settings menu (moved out of the top bar). */
export function SoundRow() {
  const soundOn = useLab((s) => s.soundOn)
  const setSound = useLab((s) => s.setSound)
  return (
    <label className="flex min-h-11 items-center justify-between gap-3">
      <span className="font-semibold">{soundOn ? '🔊' : '🔇'} เสียงประกอบ</span>
      <input type="checkbox" className="h-6 w-6 accent-cyan-400" checked={soundOn} onChange={(e) => setSound(e.target.checked)} />
    </label>
  )
}

/** Developer credit at the bottom of each lab's ⚙️ menu */
export function CreditLine() {
  const d = DEVELOPER[useLab((s) => s.lang)]
  return (
    <p className="mt-5 border-t border-white/10 pt-3 text-xs text-slate-400">
      <span className="block font-semibold text-slate-300">{d.label}</span>
      {d.name} · {d.role}
    </p>
  )
}
