/**
 * Home page as a movie-teaser parallax: a prologue, then one full-screen "room" per
 * career of the Intelligent Systems and Digital Innovation Engineering program, each
 * with layered art that moves at different speeds, title-card reveals and two doors
 * (stage 1 and stage 2). Thai and English throughout.
 */
import { lazy, Suspense, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { AV_MISSIONS } from '../av/engine/missions'
import { useAv } from '../av/store'
import { BOOTH_MISSIONS } from '../booth/engine/missions'
import { useBooth } from '../booth/store'
import { CLIPS_MISSIONS } from '../clips/engine/missions'
import { useClips } from '../clips/store'
import { CAREERS, DEVELOPER, PROGRAM } from '../content'
import { MISSIONS } from '../engine/missions'
import { INT_MISSIONS } from '../integrator/engine/missions'
import { useInt } from '../integrator/store'
import { PLAT_MISSIONS } from '../platform/engine/missions'
import { usePlat } from '../platform/store'
import { SCAN_MISSIONS } from '../scan/engine/missions'
import { useScan } from '../scan/store'
import { useLab } from '../store/lab'
import { STREAM_MISSIONS } from '../stream/engine/missions'
import { useStream } from '../stream/store'
import { TWIN_MISSIONS } from '../twin/engine/missions'
import { useTwin } from '../twin/store'
import { VOICE_MISSIONS } from '../voice/engine/missions'
import { useVoice } from '../voice/store'
import './cinema.css'
import { ByteBot, LangToggle, ThemeToggle } from './common'
import { hasPlayerData, NEW_PLAYER_CONFIRM, startNewPlayer } from '../services/newPlayer'
import { S3_META, s3Store, type S3Meta } from '../stage3/registry'
import { CareerQuiz } from './landing/CareerQuiz'
import { useTutorial } from '../tutorial/store'
import { quizMsg, sendToSheet, sheetsEnabled } from '../services/sheets'
import { JOURNEY, ROOM_COURSES, type Course } from './landing/courses'
import { RoomFg, RoomMid, type RoomId } from './landing/RoomArt'
import { STATIONS, world } from './landing/worldState'

const World3D = lazy(() => import('./landing/World3D'))

function hasWebGL() {
  try {
    const c = document.createElement('canvas')
    return !!(c.getContext('webgl2') || c.getContext('webgl'))
  } catch {
    return false
  }
}

type Bi = { th: string; en: string }
interface Door {
  area: Bi
  desc: Bi
  done: number
  total: number
  started: boolean
  finished: boolean
  /** whole-lab estimate from the missions' own minutes */
  minutes: number
  onStart: () => void
  onRestart: () => void
  onResult: () => void
}
interface Room {
  id: RoomId
  accent: string
  icon: string
  career: Bi
  hook: Bi
  desc: Bi
  doors: Door[]
  /** Stage 3 still to come (null when it is playable) */
  locked: Bi | null
}

const PROGRAM_EN = {
  name: 'Intelligent Systems and Digital Innovation Engineering',
  faculty: 'School of Engineering, Bangkok University',
  intro:
    'For students who love technology and want to build it, not just use it: smart devices, AI, 3D worlds, sound and light, robots and the apps millions of people use. Try being a real engineer here in 15–20 minutes, no experience needed.',
}

export function Landing() {
  const lang = useLab((s) => s.lang)
  const L = (th: string, en: string) => (lang === 'en' ? en : th)
  const pick = (b: Bi) => (lang === 'en' ? b.en : b.th)
  const profile = useLab((s) => s.profile)
  const progress = useLab((s) => s.progress)
  const setProfile = useLab((s) => s.setProfile)
  const startLab = useLab((s) => s.startLab)
  const restartAll = useLab((s) => s.restartAll)
  const ask = useLab((s) => s.ask)
  const presenter = useLab((s) => s.presenter)
  const setPresenter = useLab((s) => s.setPresenter)
  const setRoute = useLab((s) => s.setRoute)
  const av = useAv((s) => s.progress)
  const twin = useTwin((s) => s.progress)
  const int = useInt((s) => s.progress)
  const plat = usePlat((s) => s.progress)
  const voice = useVoice((s) => s.progress)
  const stream = useStream((s) => s.progress)
  const scan = useScan((s) => s.progress)
  const booth = useBooth((s) => s.progress)
  const clips = useClips((s) => s.progress)
  const [nick, setNick] = useState(profile.nickname)
  const [school, setSchool] = useState(profile.school)
  // follow outside changes (a new player clears the name; the certificate page can edit it)
  useEffect(() => {
    setNick(profile.nickname)
    setSchool(profile.school)
  }, [profile.nickname, profile.school])
  const [webgl] = useState(hasWebGL)
  const [active, setActive] = useState(0)
  const [quizOpen, setQuizOpen] = useState(false)
  /** best-matching career from the quiz (highlighted on the picker) */
  const [match, setMatch] = useState<RoomId | null>(null)
  const scroller = useRef<HTMLDivElement>(null)
  const showTutorial = useTutorial((s) => s.show)

  const saveProfile = () => setProfile({ nickname: nick.trim().slice(0, 30), school: school.trim().slice(0, 60) })
  /** start a lab: remember the name, stamp the start time once, open the room */
  const go = <P extends { startedAt: number | null }>(store: { setState: (p: { progress: P }) => void }, p: P, route: Parameters<typeof setRoute>[0]) => () => {
    saveProfile()
    if (!p.startedAt) store.setState({ progress: { ...p, startedAt: Date.now() } })
    setRoute(route)
  }
  const restart = (name: string, fn: () => void) => () => ask(L(`เริ่ม${name}ใหม่ทั้งหมด? ความคืบหน้าในเครื่องนี้จะถูกล้าง`, `Restart ${name} from scratch? Progress on this device will be cleared.`), fn)
  const s3p = [s3Store(S3_META[0])((s) => s.progress), s3Store(S3_META[1])((s) => s.progress), s3Store(S3_META[2])((s) => s.progress), s3Store(S3_META[3])((s) => s.progress), s3Store(S3_META[4])((s) => s.progress)]
  const area = (id: string, i: number): Bi => {
    const a = CAREERS.find((c) => c.id === id)!.areas[i]
    return { th: a.th, en: a.en }
  }
  const door = (
    id: string,
    i: number,
    desc: Bi,
    p: { completed: number[]; startedAt: number | null; finishedAt: number | null },
    missions: Array<{ minutes: number }>,
    onStart: () => void,
    onRestart: () => void,
    result: Parameters<typeof setRoute>[0],
  ): Door => ({
    area: area(id, i),
    desc,
    done: p.completed.length,
    total: missions.length,
    started: p.startedAt !== null,
    finished: p.finishedAt !== null,
    minutes: missions.reduce((a, m) => a + m.minutes, 0),
    onStart,
    onRestart,
    onResult: () => {
      saveProfile()
      setRoute(result)
    },
  })

  /** the career's Stage 3 door when that lab is playable */
  const s3doors = (career: string): Door[] => {
    const i = S3_META.findIndex((m) => m.career === career && m.ready)
    if (i < 0) return []
    const m: S3Meta = S3_META[i]
    const p = s3p[i]
    return [
      door(
        career,
        2,
        m.desc,
        p,
        m.minutes.map((minutes) => ({ minutes })),
        () => {
          saveProfile()
          setRoute(m.route)
        },
        restart(L('ด่าน 3', 'Stage 3'), () => {
          s3Store(m).getState().restartAll()
        }),
        m.summaryRoute,
      ),
    ]
  }
  const s3locked = (career: string) => (S3_META.some((m) => m.career === career && m.ready) ? null : area(career, 2))
  const rooms: Room[] = [
    {
      id: 'aiot',
      accent: '#22d3ee',
      icon: '🤖',
      career: { th: 'วิศวกรระบบ AIoT และสมองกลฝังตัว', en: 'AIoT & Embedded Control Systems Engineer' },
      hook: { th: 'ถ้าสิ่งของรอบตัว… คิดเองได้', en: 'What if everything around you could think?' },
      desc: { th: 'ต่อวงจร ติดเซนเซอร์ แล้วฝัง AI ลงชิป ให้อุปกรณ์คิดและทำงานเองได้', en: 'Wire circuits, add sensors, then put AI on a chip so devices think and act on their own.' },
      doors: [
        door('aiot', 0, { th: 'ต่อวงจร LED ติดเซนเซอร์อุณหภูมิและแสง แล้วตั้งกฎให้ระบบคิดเอง', en: 'Wire LEDs, add temperature and light sensors, and set rules so the system decides.' }, progress, MISSIONS, () => { saveProfile(); startLab() }, restart('แล็บ AIoT', restartAll), 'summary'),
        door('aiot', 1, { th: 'โคมไฟสั่งด้วยเสียง: สอน AI ฟัง "เฮ้ไบต์ เปิดไฟ" แล้วฝังลงชิปให้ทำงานแม้เน็ตล่ม', en: 'Voice lamp: teach an AI to hear "Hey Byte, lights on" and run it on a chip, even offline.' }, voice, VOICE_MISSIONS, go(useVoice, voice, 'voice'), restart('ด่าน 2 AIoT', useVoice.getState().restartAll), 'voicesummary'),
        ...s3doors('aiot'),
      ],
      locked: s3locked('aiot'),
    },
    {
      id: 'av',
      accent: '#e879f9',
      icon: '🎛️',
      career: { th: 'วิศวกรระบบภาพ เสียง และแสงอัจฉริยะ', en: 'Intelligent AV & Lighting Systems Engineer' },
      hook: { th: 'แสง เสียง ภาพ… ที่รู้ใจผู้ชม', en: 'Light, sound and screens that read the room.' },
      desc: { th: 'คุมไฟเวที เสียง และจอ LED แล้วให้เซนเซอร์กับ AI ช่วยไลฟ์ให้ปังทุกครั้ง', en: 'Run stage lights, sound and LED walls, then let sensors and AI make every live stream shine.' },
      doors: [
        door('av', 0, { th: 'เวทีคอนเสิร์ตและนิทรรศการ: ไฟ DMX ระบบเสียง ปราบเสียงหอน และจอ LED', en: 'Concert and exhibition: DMX lighting, stage sound, feedback control and LED walls.' }, av, AV_MISSIONS, go(useAv, av, 'av'), restart('แล็บ AV', useAv.getState().restartAll), 'avsummary'),
        door('av', 1, { th: 'ห้องไลฟ์สตรีมเมอร์: เซนเซอร์แสง AI ตัดเสียงรบกวน กล้อง AI และเบลอฉากหลัง', en: 'Streamer room: light sensor, AI noise removal, AI camera and background blur.' }, stream, STREAM_MISSIONS, go(useStream, stream, 'stream'), restart('ด่าน 2 AV', useStream.getState().restartAll), 'streamsummary'),
        ...s3doors('av'),
      ],
      locked: s3locked('av'),
    },
    {
      id: 'twin',
      accent: '#2dd4bf',
      icon: '🪞',
      career: { th: 'วิศวกรดิจิทัลทวิน', en: 'Digital Twin Engineer' },
      hook: { th: 'ทุกสิ่งจริง… มีแฝดในโลกดิจิทัล', en: 'Every real thing has a digital twin.' },
      desc: { th: 'ส่งข้อมูลจริงให้ร่างแฝด 3 มิติ แล้วสแกนของจริงเป็นโมเดลด้วยมือถือ', en: 'Feed real data into a 3D twin, then scan real objects into 3D with just a phone.' },
      doors: [
        door('twin', 0, { th: 'แฝดดิจิทัลของหุ่น NOVA-1: ติดเซนเซอร์ ตั้งอัตราการวัด ปรับเทียบ และเฝ้าระวัง', en: "NOVA-1's twin: place sensors, set sampling, calibrate and keep watch." }, twin, TWIN_MISSIONS, go(useTwin, twin, 'twin'), restart('แล็บดิจิทัลทวิน', useTwin.getState().restartAll), 'twinsummary'),
        door('twin', 1, { th: 'สแกนรองเท้าเป็นโมเดล 3D ด้วยมือถือ ขึ้นร้านออนไลน์ และวางด้วย AR ขนาดเท่าของจริง', en: 'Scan a sneaker into 3D with a phone, for an online shop and true-size AR.' }, scan, SCAN_MISSIONS, go(useScan, scan, 'scan'), restart('ด่าน 2 ดิจิทัลทวิน', useScan.getState().restartAll), 'scansummary'),
        ...s3doors('twin'),
      ],
      locked: s3locked('twin'),
    },
    {
      id: 'integrator',
      accent: '#fbbf24',
      icon: '🧩',
      career: { th: 'วิศวกรบูรณาการระบบอัจฉริยะ', en: 'Intelligent System Integrator' },
      hook: { th: 'ชิ้นส่วนนับร้อย… ต้องทำงานเป็นหนึ่งเดียว', en: 'Hundreds of parts. One system.' },
      desc: { th: 'ทำให้ฮาร์ดแวร์หลายยี่ห้อคุยกันรู้เรื่อง แล้วต่อ AI เข้ากับระบบจริงให้ใช้ได้ทุกวัน', en: 'Make hardware from many makers talk to each other, then wire AI into real systems people use every day.' },
      doors: [
        door('integrator', 0, { th: 'ประกอบระบบหุ่น NOVA-1: ระบบไฟ บัส CAN และ I2C ปุ่มหยุดฉุกเฉิน', en: 'Bring NOVA-1 to life: power, CAN and I2C buses, emergency stop.' }, int, INT_MISSIONS, go(useInt, int, 'integrator'), restart('แล็บบูรณาการระบบ', useInt.getState().restartAll), 'intsummary'),
        door('integrator', 1, { th: 'ตู้ถ่ายรูปสติกเกอร์ AI: หาหน้า จับรอยยิ้ม ยิงแฟลช และจ่ายเงิน QR', en: 'AI photo booth: find faces, catch smiles, fire the flash and take QR payments.' }, booth, BOOTH_MISSIONS, go(useBooth, booth, 'booth'), restart('ด่าน 2 บูรณาการระบบ', useBooth.getState().restartAll), 'boothsummary'),
        ...s3doors('integrator'),
      ],
      locked: s3locked('integrator'),
    },
    {
      id: 'platform',
      accent: '#818cf8',
      icon: '☁️',
      career: { th: 'วิศวกรแพลตฟอร์มดิจิทัล', en: 'Digital Platform Engineer' },
      hook: { th: 'แอปที่คนเป็นล้าน… ต้องไม่ล่ม', en: 'Millions of users. Zero downtime.' },
      desc: { th: 'วางระบบคลาวด์ให้รับคนทั้งประเทศ แล้วใช้ข้อมูลกับ AI ทำแอปที่ทุกคนใช้ทุกวัน', en: 'Build cloud systems for a whole country, then use data and AI in apps everyone uses daily.' },
      doors: [
        door('platform', 0, { th: 'คลาวด์วันเด็ก: เพิ่มเซิร์ฟเวอร์ แคช CDN ความปลอดภัยไซเบอร์ และ Autoscaling', en: "Children's Day cloud: servers, cache, CDN, cyber security and autoscaling." }, plat, PLAT_MISSIONS, go(usePlat, plat, 'platform'), restart('แล็บแพลตฟอร์มดิจิทัล', usePlat.getState().restartAll), 'platsummary'),
        door('platform', 1, { th: 'แอปคลิปสั้น NOVA Clips: ข้อมูลการใช้งาน AI แนะนำคลิป และกรองคลิปอันตราย', en: 'NOVA Clips: usage data, AI recommendations and harmful-clip moderation.' }, clips, CLIPS_MISSIONS, go(useClips, clips, 'clips'), restart('ด่าน 2 แพลตฟอร์มดิจิทัล', useClips.getState().restartAll), 'clipssummary'),
        ...s3doors('platform'),
      ],
      locked: s3locked('platform'),
    },
  ]

  // ---- parallax: each section gets --p in [-1.2, 1.2] (0 = centred on screen) ----
  useEffect(() => {
    const root = scroller.current
    if (!root) return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    world.reduce = reduce
    const sections = [...root.querySelectorAll<HTMLElement>('.cin-section')]
    let raf = 0
    /** camera station: stays put while a (tall) section fills the screen, flies during the hand-over */
    const station = (vh: number) => {
      const st = root.scrollTop
      const rootTop = root.getBoundingClientRect().top
      const tops = sections.map((s) => s.getBoundingClientRect().top - rootTop + st)
      const n = Math.min(sections.length, STATIONS)
      for (let i = 0; i < n; i++) {
        const dwellEnd = tops[i] + Math.max(0, sections[i].offsetHeight - vh)
        if (st <= dwellEnd || i === n - 1) return i
        if (st < tops[i + 1]) return i + (st - dwellEnd) / Math.max(1, tops[i + 1] - dwellEnd)
      }
      return 0
    }
    const update = () => {
      raf = 0
      const vh = root.clientHeight
      world.s = station(vh)
      let best = 0
      let bestD = Infinity
      sections.forEach((s, i) => {
        const r = s.getBoundingClientRect()
        const top = r.top - root.getBoundingClientRect().top
        const p = (top + r.height / 2 - vh / 2) / vh
        if (!reduce) s.style.setProperty('--p', String(Math.max(-1.2, Math.min(1.2, p))))
        if (Math.abs(p) < bestD) {
          bestD = Math.abs(p)
          best = i
        }
      })
      setActive(best)
    }
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update)
    }
    const onPointer = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return
      world.px = (e.clientX / window.innerWidth) * 2 - 1
      world.py = (e.clientY / window.innerHeight) * 2 - 1
    }
    update()
    root.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    window.addEventListener('pointermove', onPointer, { passive: true })
    // title-card reveals
    const io = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && e.target.classList.add('cin-in')), { root, threshold: 0.2 })
    root.querySelectorAll('.cin-reveal').forEach((el) => io.observe(el))
    return () => {
      root.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
      window.removeEventListener('pointermove', onPointer)
      world.s = 0
      io.disconnect()
      if (raf) cancelAnimationFrame(raf)
    }
  }, [])

  const goTo = (i: number) => scroller.current?.querySelectorAll<HTMLElement>('.cin-section')[i]?.scrollIntoView({ behavior: 'smooth' })
  const startRef = useRef<(career: string, stage: number) => void>(() => {})
  startRef.current = (career, stage) => rooms.find((r) => r.id === career)?.doors[stage - 1]?.onStart()
  useEffect(() => {
    useTutorial.setState({ start: (g) => startRef.current(g.career, g.stage) })
    return () => useTutorial.setState({ start: null })
  }, [])
  const chapters = [L('เปิดเรื่อง', 'Prologue'), ...rooms.map((r) => pick(r.career)), L('เส้นทาง 4 ปี', '4-year journey'), L('ตอนจบ', 'Finale')]
  const SHORT: Record<RoomId, Bi> = {
    aiot: { th: 'AIoT', en: 'AIoT' },
    av: { th: 'ภาพ เสียง แสง', en: 'AV & Light' },
    twin: { th: 'ดิจิทัลทวิน', en: 'Digital Twin' },
    integrator: { th: 'บูรณาการระบบ', en: 'Integration' },
    platform: { th: 'แพลตฟอร์ม', en: 'Platform' },
  }
  const worldRooms = rooms.map((r, i) => ({ id: r.id, accent: r.accent, label: `${String(i + 1).padStart(2, '0')} · ${pick(SHORT[r.id])}` }))
  const courseLabel = (c: Course) => (lang === 'en' ? c.en : c.th)

  return (
    <div ref={scroller} lang={lang} data-no-tr className={`cin h-full overflow-y-auto overflow-x-hidden scroll-thin ${webgl ? 'cin-3d' : ''}`}>
      {/* ---- the 3D world behind everything (camera follows the scroll) ---- */}
      {webgl && (
        <div className="pointer-events-none fixed inset-0 z-0" aria-hidden>
          <Suspense fallback={null}>
            <World3D rooms={worldRooms} />
          </Suspense>
        </div>
      )}
      {quizOpen && (
        <CareerQuiz
          lang={lang}
          rooms={rooms}
          onClose={() => setQuizOpen(false)}
          onResult={(ranked) => {
            setMatch(ranked[0])
            saveProfile()
            void sendToSheet(quizMsg(`quiz-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`, ranked, { nickname: nick.trim(), school: school.trim(), lang }))
          }}
          onTour={(id) => {
            setQuizOpen(false)
            goTo(rooms.findIndex((r) => r.id === id) + 1)
          }}
        />
      )}

      {/* ---- top bar ---- */}
      <header className="fixed inset-x-0 top-0 z-30 flex items-center justify-between gap-2 bg-gradient-to-b from-black/80 to-transparent px-3 py-2 sm:px-6">
        <button className="flex min-h-11 items-center gap-2 text-left" onClick={() => goTo(0)} title={L('กลับด้านบน', 'Back to top')}>
          <ByteBot size={34} />
          <span className="leading-tight">
            <span className="block text-sm font-extrabold text-white">Virtual SI Lab</span>
            <span className="sr-only">{L(' · กลับด้านบน', ' · back to top')}</span>
            <span className="cin-kicker hidden !text-[0.55rem] sm:block">{PROGRAM.short} · Bangkok University</span>
          </span>
        </button>
        <div className="flex items-center gap-1.5">
          <button className="cin-btn-ghost" onClick={() => showTutorial({ kind: 'site' })} aria-label={L('คู่มือใช้งาน', 'User guide')}>
            📘<span className="hidden sm:inline">{L('วิธีใช้งาน', 'How to use')}</span>
          </button>
          <LangToggle />
          <ThemeToggle withLabel="sm" />
          <button className="cin-btn-ghost hidden sm:inline-flex" onClick={() => setPresenter(!presenter)} aria-pressed={presenter}>
            📽️ {presenter ? L('ปิดโหมดนำเสนอ', 'Exit presenter') : L('โหมดนำเสนอ', 'Presenter')}
          </button>
          <button className="cin-btn-ghost" onClick={() => setRoute('staff')} aria-label={L('ผู้สอน/สตาฟ', 'Teachers / staff')}>
            👩‍🏫<span className="hidden md:inline">{L('ผู้สอน/สตาฟ', 'Staff')}</span>
          </button>
        </div>
      </header>


      {/* ---- prologue ---- */}
      <section className="cin-section cin-letterbox flex items-center justify-center px-4 pb-16 pt-24" style={{ '--accent': '#67e8f9' } as CSSProperties}>
        {webgl ? (
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(4,5,13,0.55),rgba(4,5,13,0.15)_55%,transparent_75%)]" />
        ) : (
          <>
            <div className="cin-layer cin-bg">
              <div className="cin-stars" />
              <div className="absolute left-1/2 top-[30%] h-[60vmin] w-[60vmin] -translate-x-1/2 rounded-full bg-[radial-gradient(circle,rgba(34,211,238,0.35),rgba(168,85,247,0.18)_45%,transparent_70%)] blur-2xl" />
            </div>
            <div className="cin-layer cin-mid">
              <div className="cin-floor" />
            </div>
          </>
        )}
        <div className="cin-copy cin-reveal relative z-10 mx-auto max-w-4xl text-center">
          <p className="cin-kicker">{L('มหาวิทยาลัยกรุงเทพ · คณะวิศวกรรมศาสตร์ นำเสนอ', 'Bangkok University · School of Engineering presents')}</p>
          {/* Thai: sized to the screen so "ระบบอัจฉริยะและนวัตกรรมดิจิทัล" (≈13.3× the font size wide) fits on one line */}
          <h1 className={`cin-title mt-4 ${lang === 'en' ? 'text-4xl sm:text-6xl lg:text-7xl' : 'text-[clamp(1.25rem,6.6vw,4.1rem)]'}`}>
            {lang === 'en' ? (
              PROGRAM_EN.name
            ) : (
              <>
                {/* "ระบบอัจฉริยะและนวัตกรรมดิจิทัล" stays together on its own line */}
                สาขาวิชาวิศวกรรม
                <br />
                <span className="inline-block">ระบบอัจฉริยะและนวัตกรรมดิจิทัล</span>
              </>
            )}
          </h1>
          <p className="mt-3 text-sm font-semibold tracking-wide text-cyan-100/90 sm:text-base">{L(PROGRAM_EN.name, PROGRAM.nameTh)}</p>
          <p className="cin-hook mx-auto mt-4 max-w-2xl text-lg sm:mt-6 sm:text-3xl">{L('5 สายอาชีพ · 15 ด่าน · 1 อนาคตที่คุณเลือกเอง', '5 careers · 15 stages · 1 future you choose')}</p>
          {/* quick picker: every lab one tap away, with time and progress */}
          <div className="mx-auto mt-5 max-w-3xl text-left">
            <button className="cin-quiz-cta cin-glass mx-auto mb-3 flex min-h-11 w-full max-w-md items-center justify-center gap-2 rounded-2xl px-3 py-2 text-sm font-bold text-cyan-100" onClick={() => setQuizOpen(true)}>
              <span className="text-lg">🤔</span>
              {match ? L('ทำแบบทดสอบ "สายไหนใช่เรา" อีกครั้ง', 'Retake “Which career suits you?”') : L('ไม่รู้จะเริ่มห้องไหน? ตอบ 5 ข้อ หาสายที่ใช่', 'Not sure where to start? 5 quick questions')}
              <span aria-hidden>→</span>
            </button>
            <p className="mb-2 text-center text-sm font-bold text-white">
              {match ? `⭐ ${L('สายที่เข้ากับน้องมีกรอบเรืองแสง เลือกด่านแล้วเริ่มได้เลย', 'Your best-match career is glowing. Pick a stage and start')}` : L('หรือเลือกสายอาชีพ แล้วกดด่านที่อยากเล่น', 'Or pick a career, then tap the stage you want')}
            </p>
            <p className="mb-2 text-center text-xs text-white/70">
              {L('เพิ่งเคยเล่นครั้งแรก?', 'First time here?')}{' '}
              <button className="min-h-11 font-semibold text-cyan-200 underline underline-offset-2" onClick={() => showTutorial({ kind: 'site' })}>
                📘 {L('ดูวิธีใช้งาน 1 นาที', 'See how it works (1 min)')}
              </button>
              {' · '}
              <button className="min-h-11 font-semibold text-cyan-200 underline underline-offset-2" onClick={() => showTutorial({ kind: 'stages' })}>
                🗺️ {L('วิธีเล่นแต่ละด่าน', 'Stage guides')}
              </button>
            </p>
            {/* one card per career, its 3 stages inside: columns on wide screens, rows on phones */}
            <ul className="grid gap-2 sm:grid-cols-5" aria-label={L('ห้องจำลองทั้งหมด', 'All labs')}>
              {rooms.map((r) => (
                <li key={r.id} className={`cin-career rounded-2xl p-2 ${match === r.id ? 'is-match' : ''}`} style={{ '--accent': r.accent } as CSSProperties}>
                  <p className="mb-1.5 flex items-center gap-1.5 px-1 text-sm font-bold text-white">
                    <span className="text-lg leading-none" aria-hidden>
                      {r.icon}
                    </span>
                    <span className="min-w-0 flex-1 truncate">{pick(SHORT[r.id])}</span>
                    {match === r.id && <span className="text-xs" style={{ color: 'var(--accent-ink)' }}>⭐ {L('แนะนำ', 'For you')}</span>}
                  </p>
                  <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-1">
                    {r.doors.map((d, k) => (
                      <button key={k} className="cin-stage flex min-h-11 w-full flex-col items-start rounded-xl px-2 py-1.5 text-left" onClick={d.finished ? d.onResult : d.onStart} disabled={!webgl}>
                        <span className="sr-only">{pick(SHORT[r.id])} </span>
                        <span className="text-[0.7rem] font-bold" style={{ color: 'var(--accent-ink)' }}>
                          {L('ด่าน', 'Stage')} {k + 1}
                        </span>
                        <span className="line-clamp-2 text-[0.72rem] leading-snug text-white/85">{pick(d.area)}</span>
                        <span className="mt-auto pt-0.5 text-[0.68rem] font-semibold" style={{ color: d.finished ? 'var(--done-ink)' : d.started ? 'var(--accent-ink)' : undefined }}>
                          {d.finished ? `✓ ${L('ผ่านแล้ว', 'Finished')}` : d.started ? `▶ ${d.done}/${d.total}` : <span className="text-white/55">⏱ ~{d.minutes} {L('นาที', 'min')}</span>}
                        </span>
                      </button>
                    ))}
                  </div>
                </li>
              ))}
            </ul>
          </div>
          <div className="cin-glass mx-auto mt-5 max-w-xl rounded-2xl p-4 text-left">
            <p className="mb-2 text-sm font-bold text-white">{L('ชื่อเล่นบนใบประกาศ (ไม่บังคับ · ใส่ตอนจบก็ได้)', 'Nickname for your certificate (optional, you can add it at the end too)')}</p>
            <div className="grid gap-2 sm:grid-cols-2">
              <input aria-label={L('ชื่อเล่น', 'Nickname')} value={nick} onChange={(e) => setNick(e.target.value)} onBlur={saveProfile} maxLength={30} placeholder={L('ชื่อเล่น เช่น น้องฟ้า', 'Nickname, e.g. Fah')} className="cin-input" />
              <input aria-label={L('โรงเรียน', 'School')} value={school} onChange={(e) => setSchool(e.target.value)} onBlur={saveProfile} maxLength={60} placeholder={L('ชื่อโรงเรียน', 'School')} className="cin-input" />
            </div>
            <p className="cin-muted mt-2 text-xs">{sheetsEnabled
                ? L('ภาควิชาเก็บผลการเล่น (ด่าน คะแนน เวลา ผลแบบทดสอบสายอาชีพ และชื่อเล่นกับโรงเรียนถ้ากรอก) เพื่อปรับปรุงกิจกรรมแนะแนว ไม่เก็บข้อมูลติดต่อ เก็บไว้ไม่เกิน 1 ปี ไม่อยากให้ระบุตัวก็เว้นชื่อว่างไว้ได้', 'The department keeps play results (stage, score, time, career quiz result, and nickname and school if you enter them) to improve its activities. No contact details are collected, and results are kept for at most one year. Leave the name blank to stay anonymous.')
                : L('เก็บแค่ชื่อเล่นและโรงเรียน เพื่อแสดงบนใบประกาศและสถิติกิจกรรมเท่านั้น', 'Only your nickname and school are kept, for the certificate and event statistics.')}</p>
            {!webgl && <p className="mt-2 rounded-lg bg-rose-950/80 p-2 text-xs text-rose-200">⚠️ {L('เบราว์เซอร์นี้ไม่รองรับ WebGL ลองเปิดด้วย Chrome, Edge หรือ Safari รุ่นล่าสุด', 'This browser cannot show 3D (no WebGL). Try the latest Chrome, Edge or Safari.')}</p>}
          </div>
          {/* shared devices: one tap clears the last student's name and progress */}
          {hasPlayerData() && (
            <button className="cin-btn-ghost mx-auto mt-3 !min-h-11 !text-xs" onClick={() => ask(NEW_PLAYER_CONFIRM, startNewPlayer)}>
              👋 {L('ผู้เล่นคนถัดไป: ล้างชื่อและความคืบหน้าในเครื่องนี้', 'Next player: clear the name and progress on this device')}
            </button>
          )}
          <br />
          <button className="cin-btn-ghost mt-6" onClick={() => goTo(1)}>
            {L('หรือชมทีละห้องแบบภาพยนตร์', 'Or take the cinematic tour')} <span className="cin-scrollcue inline-block">↓</span>
          </button>
        </div>
      </section>

      {/* ---- the five rooms ---- */}
      {rooms.map((r, i) => (
        <section
          key={r.id}
          className={`cin-section flex px-4 sm:items-center sm:px-10 ${webgl ? 'items-end pb-16 pt-[46svh] sm:py-20' : 'items-center py-20'}`}
          style={{ '--accent': r.accent } as CSSProperties}
          aria-label={pick(r.career)}
        >
          {webgl ? (
            <div
              className={`cin-scrim pointer-events-none absolute inset-0 ${i % 2 ? 'cin-scrim-r' : 'cin-scrim-l'}`}
            />
          ) : (
            <>
              <div className="cin-layer cin-bg" style={{ background: `radial-gradient(ellipse at ${i % 2 ? '25%' : '75%'} 45%, ${r.accent}38, transparent 60%), linear-gradient(180deg, #04050d, #070a1c 50%, #04050d)` }} />
              <div className={`cin-layer cin-mid opacity-90 ${i % 2 ? 'sm:-translate-x-[8%]' : 'sm:translate-x-[18%]'}`}>
                <div className={`absolute inset-y-0 w-full sm:w-[70%] ${i % 2 ? 'left-0' : 'right-0'} opacity-40 sm:opacity-100`}>
                  <RoomMid id={r.id} />
                </div>
              </div>
              <div className="cin-layer cin-fg">
                <RoomFg id={r.id} />
              </div>
            </>
          )}
          <div className={`cin-copy cin-reveal relative z-10 w-full max-w-xl ${i % 2 ? 'ml-auto' : ''}`}>
            <p className="cin-kicker">
              {L('ห้องที่', 'Room')} {String(i + 1).padStart(2, '0')} / 05 · {r.icon}
            </p>
            <h2 className="cin-hook mt-3 text-3xl sm:text-5xl">{pick(r.hook)}</h2>
            <p className="mt-3 text-lg font-bold" style={{ color: 'var(--accent-ink)' }}>
              {pick(r.career)}
              <span className="block text-xs font-semibold tracking-wide text-white/60">{lang === 'en' ? r.career.th : r.career.en}</span>
            </p>
            <p className="cin-muted mt-2 text-base">{pick(r.desc)}</p>
            <div className="mt-4">
              <p className="cin-kicker !text-[0.6rem]">📚 {L('วิชาที่เรียนจริงในหลักสูตร', 'Real courses in the program')}</p>
              <ul className="mt-2 flex flex-wrap gap-1.5">
                {ROOM_COURSES[r.id].map((c) => (
                  <li key={c.code} title={c.full} className="cin-chip">
                    <b>{c.code}</b> {courseLabel(c)}
                    {c.elective && <span className="cin-chip-tag">{L('เลือก', 'elective')}</span>}
                  </li>
                ))}
              </ul>
            </div>
            <div className="mt-5 grid gap-3">
              {r.doors.map((d, k) => (
                <DoorCard key={k} n={k + 1} d={d} lang={lang} disabled={!webgl} />
              ))}
              {r.locked && (
                <p className="text-xs text-white/50">
                  🔒 {L('ด่าน 3', 'Stage 3')}: {pick(r.locked)} · {L('เร็ว ๆ นี้', 'coming soon')}
                </p>
              )}
            </div>
          </div>
        </section>
      ))}

      {/* ---- the 4-year journey (from the real curriculum) ---- */}
      <section className="cin-section px-4 pb-16 pt-24 sm:px-10" style={{ '--accent': '#67e8f9' } as CSSProperties} aria-label={L('เส้นทาง 4 ปี', '4-year journey')}>
        {webgl && <div className="pointer-events-none absolute inset-0 bg-[#04050d]/55" />}
        <div className="cin-reveal relative z-10 mx-auto max-w-6xl">
          <p className="cin-kicker text-center">{L('หลักสูตรวิศวกรรมศาสตรบัณฑิต · ปรับปรุง พ.ศ. 2570', 'B.Eng. curriculum · revised B.E. 2570 (2027)')}</p>
          <h2 className="cin-title mt-3 text-center text-3xl sm:text-5xl">{L('เส้นทาง 4 ปี สู่วิศวกรตัวจริง', 'Four years to a real engineer')}</h2>
          <ul className="mx-auto mt-5 flex max-w-3xl flex-wrap justify-center gap-2">
            {[
              ['133', L('หน่วยกิตตลอดหลักสูตร', 'credits in total')],
              ['5', L('สายอาชีพให้เลือกเจาะลึก', 'careers to specialise in')],
              ['15+', L('วิชาเลือกเฉพาะทาง (SI401–SI415)', 'specialist electives (SI401–SI415)')],
              ['16', L('สัปดาห์สหกิจศึกษาในสถานประกอบการ', 'weeks of co-op in a real company')],
            ].map(([n, t]) => (
              <li key={t} className="cin-glass flex items-baseline gap-2 rounded-xl px-3 py-2">
                <span className="text-2xl font-black text-white">{n}</span>
                <span className="text-xs text-white/70">{t}</span>
              </li>
            ))}
          </ul>
          <ol className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {JOURNEY.map((y) => (
              <li key={y.n} className="cin-glass relative overflow-hidden rounded-2xl p-4">
                <span className="cin-year" aria-hidden>
                  {y.n}
                </span>
                <p className="cin-kicker !text-[0.6rem]">
                  {L('ปีที่', 'Year')} {y.n}
                </p>
                <p className="mt-1 text-lg font-extrabold text-white">{L(y.th, y.en)}</p>
                <ul className="mt-3 grid gap-1.5">
                  {y.courses.map((c) => (
                    <li key={c.code} title={c.full} className="text-sm text-white/80">
                      <span className="mr-1.5 font-mono text-[0.7rem] font-bold text-cyan-300">{c.code}</span>
                      {courseLabel(c)}
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
          <p className="mt-4 text-center text-xs text-white/50">
            {L(
              'เลือกได้ 2 แผน: แผนปกติ (โครงงาน 2 ภาค + ฝึกงาน) หรือแผนสหกิจศึกษา (ทำงานจริงเต็มเวลาในสถานประกอบการ) · แผนการเรียนอาจปรับตามรุ่น',
              'Two plans: regular (2-term project + internship) or co-op (full-time work in a real company) · study plans may vary by cohort',
            )}
          </p>
        </div>
      </section>

      {/* ---- finale ---- */}
      <section className="cin-section px-4 pb-16 pt-24 sm:px-10" style={{ '--accent': '#f0abfc' } as CSSProperties}>
        {webgl ? (
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#04050d]/20 via-[#04050d]/60 to-[#04050d]/85" />
        ) : (
          <div className="cin-layer cin-bg">
            <div className="cin-stars" />
          </div>
        )}
        <div className="cin-reveal relative z-10 mx-auto max-w-5xl">
          <p className="cin-kicker text-center">{L('ตอนจบ… หรือจุดเริ่มต้น', 'The end… or the beginning')}</p>
          <h2 className="cin-title mt-3 text-center text-3xl sm:text-5xl">{L('5 เส้นทาง ในหลักสูตรเดียว', '5 careers, one program')}</h2>
          <p className="cin-muted mx-auto mt-3 max-w-3xl text-center">{L(PROGRAM.intro, PROGRAM_EN.intro)}</p>
          <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {rooms.map((r, i) => (
              <button key={r.id} onClick={() => goTo(i + 1)} className="cin-door rounded-2xl p-3 text-left" style={{ '--accent': r.accent } as CSSProperties}>
                <span className="text-3xl">{r.icon}</span>
                <span className="mt-1 block text-sm font-bold text-white">{pick(r.career)}</span>
                <span className="mt-1 block text-xs text-white/60">{CAREERS.find((c) => c.id === r.id)!.areas.map((a) => (lang === 'en' ? a.en : a.th)).join(' · ')}</span>
              </button>
            ))}
          </div>
          <p className="mt-10 text-center text-sm text-white/75">
            <span className="block text-[0.7rem] font-semibold uppercase tracking-wide text-white/50">{L(DEVELOPER.th.label, DEVELOPER.en.label)}</span>
            <span className="font-bold text-white">{L(DEVELOPER.th.name, DEVELOPER.en.name)}</span>
            <span className="block text-xs">{L(DEVELOPER.th.role, DEVELOPER.en.role)}</span>
          </p>
          <p className="mt-4 text-center text-xs text-white/40">
            {L(PROGRAM.nameTh, PROGRAM_EN.name)} · {L(PROGRAM.faculty, PROGRAM_EN.faculty)}
            <br />
            {L('แล็บใช้แบบจำลองอย่างง่ายเพื่อการเรียนรู้ ค่าที่แสดงเป็นค่าประมาณ ไม่ใช่โปรแกรมจำลองทางวิศวกรรมเต็มรูปแบบ', 'The labs use simplified models for learning; values are approximate, not full engineering simulations.')}
          </p>
          <div className="mt-6 text-center">
            <button className="cin-btn-ghost" onClick={() => goTo(0)}>
              ↑ {L('กลับขึ้นด้านบน', 'Back to top')}
            </button>
          </div>
        </div>
      </section>
      {/* ---- chapter dots (last in tab order: a mouse shortcut; keyboard users reach the content first) ---- */}
      <nav className="fixed right-2 top-1/2 z-30 hidden -translate-y-1/2 flex-col gap-2 sm:flex" aria-label={L('ห้องจำลอง', 'Labs')}>
        {chapters.map((c, i) => (
          <button key={i} onClick={() => goTo(i)} className="group flex items-center justify-end gap-2" aria-label={c} aria-current={active === i}>
            <span className="pointer-events-none whitespace-nowrap rounded-md bg-black/70 px-2 py-0.5 text-xs text-white opacity-0 transition group-hover:opacity-100">{c}</span>
            <span className={`block rounded-full transition-all ${active === i ? 'h-6 w-2 bg-white' : 'h-2 w-2 bg-white/40'}`} />
          </button>
        ))}
      </nav>
    </div>
  )
}

function DoorCard({ n, d, lang, disabled }: { n: number; d: Door; lang: 'th' | 'en'; disabled: boolean }) {
  const L = (th: string, en: string) => (lang === 'en' ? en : th)
  const pct = d.total ? Math.round((d.done / d.total) * 100) : 0
  const label: ReactNode = d.finished
    ? `🏅 ${L('ดูผลและใบประกาศ', 'Results & certificate')}`
    : d.started
      ? `▶ ${L('เล่นต่อ', 'Continue')} ${d.done}/${d.total}`
      : `🚪 ${L('เข้าห้อง', 'Enter')}`
  return (
    <div className="cin-door rounded-2xl p-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <p className="cin-kicker !text-[0.6rem]">
            {L('ด่าน', 'Stage')} {n} · {lang === 'en' ? d.area.en : d.area.th}
          </p>
          <p className="mt-1 text-sm text-white/85">{lang === 'en' ? d.desc.en : d.desc.th}</p>
          <p className="mt-1 text-xs text-white/55">
            {d.finished ? `✓ ${L('ผ่านแล้ว', 'Finished')}` : `⏱ ${L(`ประมาณ ${d.minutes} นาที`, `about ${d.minutes} min`)}`}
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <button className="cin-btn" onClick={d.finished ? d.onResult : d.onStart} disabled={disabled}>
            {label}
          </button>
          {d.started && (
            <button className="cin-btn-ghost !min-h-11 !px-2 !text-xs" onClick={d.onRestart} aria-label={L('เริ่มใหม่', 'Restart')} title={L('เริ่มใหม่', 'Restart')}>
              ↺
            </button>
          )}
        </div>
      </div>
      {d.started && (
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
          <div className="h-full rounded-full" style={{ width: `${pct}%`, background: 'var(--accent)' }} />
        </div>
      )}
    </div>
  )
}
