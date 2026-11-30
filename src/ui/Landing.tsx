import { useState } from 'react'
import { useAv } from '../av/store'
import { AV_MISSIONS } from '../av/engine/missions'
import { AV_STAGES, CAREERS, INT_STAGES, PLAT_STAGES, PROGRAM, STAGES, TWIN_STAGES } from '../content'
import { MISSIONS } from '../engine/missions'
import { TWIN_MISSIONS } from '../twin/engine/missions'
import { useTwin } from '../twin/store'
import { INT_MISSIONS } from '../integrator/engine/missions'
import { useInt } from '../integrator/store'
import { PLAT_MISSIONS } from '../platform/engine/missions'
import { usePlat } from '../platform/store'
import { VOICE_MISSIONS } from '../voice/engine/missions'
import { useVoice } from '../voice/store'
import { STREAM_MISSIONS } from '../stream/engine/missions'
import { useStream } from '../stream/store'
import { SCAN_MISSIONS } from '../scan/engine/missions'
import { useScan } from '../scan/store'
import { BOOTH_MISSIONS } from '../booth/engine/missions'
import { useBooth } from '../booth/store'
import { CLIPS_MISSIONS } from '../clips/engine/missions'
import { useClips } from '../clips/store'
import { useLab } from '../store/lab'
import { Btn, ByteBot, Pill, ThemeToggle } from './common'

function hasWebGL() {
  try {
    const c = document.createElement('canvas')
    return !!(c.getContext('webgl2') || c.getContext('webgl'))
  } catch {
    return false
  }
}

interface LabCardProps {
  icon: string
  accent: 'cyan' | 'fuchsia' | 'teal' | 'amber' | 'indigo'
  wide?: boolean
  career: string
  careerEn: string
  title: string
  desc: string
  stages: Array<{ id: number; th: string; open: boolean }>
  done: number
  total: number
  started: boolean
  disabled: boolean
  onStart: () => void
  onRestart: () => void
  /** a newer stage of this career, playable on its own */
  stage2?: { title: string; desc: string; started: boolean; done: number; total: number; onStart: () => void; onRestart: () => void }
}

function LabCard(p: LabCardProps) {
  const ring = { cyan: 'border-cyan-400/60 bg-cyan-400/10', fuchsia: 'border-fuchsia-400/60 bg-fuchsia-400/10', teal: 'border-teal-400/60 bg-teal-400/10', amber: 'border-amber-400/60 bg-amber-400/10', indigo: 'border-indigo-400/60 bg-indigo-400/10' }[p.accent]
  const sub = { cyan: 'text-cyan-300', fuchsia: 'text-fuchsia-300', teal: 'text-teal-300', amber: 'text-amber-300', indigo: 'text-indigo-300' }[p.accent]
  return (
    <div className={`flex flex-col rounded-3xl border p-4 ${ring} ${p.wide ? 'md:col-span-2' : ''}`}>
      <div className="mb-1 text-3xl">{p.icon}</div>
      <p className={`text-xs font-semibold ${sub}`}>{p.careerEn}</p>
      <h2 className="text-lg font-extrabold text-white">{p.career}</h2>
      <p className="mb-1 text-sm font-semibold text-slate-100">{p.title}</p>
      <p className="mb-3 text-sm text-slate-300">{p.desc}</p>
      <div className="mb-3 flex flex-wrap gap-1">
        {p.stages.map((s) => (
          <Pill key={s.id} className={s.open ? 'bg-emerald-500/20 text-emerald-100' : 'bg-slate-600/40 text-slate-300'}>
            {s.open ? '🔓' : '🔒'} ด่าน {s.id}: {s.th}
            {!s.open && ' (เร็ว ๆ นี้)'}
          </Pill>
        ))}
      </div>
      <div className="mt-auto flex flex-wrap gap-2">
        <Btn variant="primary" className="px-5" onClick={p.onStart} disabled={p.disabled}>
          {p.stage2 ? 'ด่าน 1 · ' : ''}
          {p.started ? `▶ เล่นต่อ (ผ่าน ${p.done}/${p.total})` : '🚪 เข้าแล็บ'}
        </Btn>
        {p.started && (
          <Btn variant="ghost" onClick={p.onRestart}>
            เริ่มใหม่
          </Btn>
        )}
      </div>
      {p.stage2 && (
        <div className={`mt-3 rounded-2xl border p-3 ${ring}`}>
          <p className={`text-xs font-bold ${sub}`}>✨ ใหม่ · ด่าน 2</p>
          <p className="text-sm font-semibold text-white">{p.stage2.title}</p>
          <p className="mb-2 text-xs text-slate-300">{p.stage2.desc}</p>
          <div className="flex flex-wrap gap-2">
            <Btn variant="primary" className="px-5" onClick={p.stage2.onStart} disabled={p.disabled}>
              ด่าน 2 · {p.stage2.started ? `▶ เล่นต่อ (ผ่าน ${p.stage2.done}/${p.stage2.total})` : '🚪 เข้าแล็บ'}
            </Btn>
            {p.stage2.started && (
              <Btn variant="ghost" onClick={p.stage2.onRestart}>
                เริ่มใหม่
              </Btn>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

export function Landing() {
  const profile = useLab((s) => s.profile)
  const progress = useLab((s) => s.progress)
  const setProfile = useLab((s) => s.setProfile)
  const startLab = useLab((s) => s.startLab)
  const restartAll = useLab((s) => s.restartAll)
  const ask = useLab((s) => s.ask)
  const presenter = useLab((s) => s.presenter)
  const setPresenter = useLab((s) => s.setPresenter)
  const setRoute = useLab((s) => s.setRoute)
  const avProgress = useAv((s) => s.progress)
  const avRestart = useAv((s) => s.restartAll)
  const twinProgress = useTwin((s) => s.progress)
  const twinRestart = useTwin((s) => s.restartAll)
  const intProgress = useInt((s) => s.progress)
  const intRestart = useInt((s) => s.restartAll)
  const platProgress = usePlat((s) => s.progress)
  const platRestart = usePlat((s) => s.restartAll)
  const voiceProgress = useVoice((s) => s.progress)
  const voiceRestart = useVoice((s) => s.restartAll)
  const streamProgress = useStream((s) => s.progress)
  const streamRestart = useStream((s) => s.restartAll)
  const scanProgress = useScan((s) => s.progress)
  const scanRestart = useScan((s) => s.restartAll)
  const boothProgress = useBooth((s) => s.progress)
  const boothRestart = useBooth((s) => s.restartAll)
  const clipsProgress = useClips((s) => s.progress)
  const clipsRestart = useClips((s) => s.restartAll)
  const [nick, setNick] = useState(profile.nickname)
  const [school, setSchool] = useState(profile.school)
  const webgl = hasWebGL()

  const saveProfile = () => setProfile({ nickname: nick.trim().slice(0, 30), school: school.trim().slice(0, 60) })
  const startAv = () => {
    saveProfile()
    if (!avProgress.startedAt) useAv.setState({ progress: { ...avProgress, startedAt: Date.now() } })
    setRoute('av')
  }
  const startTwin = () => {
    saveProfile()
    if (!twinProgress.startedAt) useTwin.setState({ progress: { ...twinProgress, startedAt: Date.now() } })
    setRoute('twin')
  }
  const startInt = () => {
    saveProfile()
    if (!intProgress.startedAt) useInt.setState({ progress: { ...intProgress, startedAt: Date.now() } })
    setRoute('integrator')
  }
  const startPlat = () => {
    saveProfile()
    if (!platProgress.startedAt) usePlat.setState({ progress: { ...platProgress, startedAt: Date.now() } })
    setRoute('platform')
  }
  const startVoice = () => {
    saveProfile()
    if (!voiceProgress.startedAt) useVoice.setState({ progress: { ...voiceProgress, startedAt: Date.now() } })
    setRoute('voice')
  }
  const startStream = () => {
    saveProfile()
    if (!streamProgress.startedAt) useStream.setState({ progress: { ...streamProgress, startedAt: Date.now() } })
    setRoute('stream')
  }
  const startScan = () => {
    saveProfile()
    if (!scanProgress.startedAt) useScan.setState({ progress: { ...scanProgress, startedAt: Date.now() } })
    setRoute('scan')
  }
  const startBooth = () => {
    saveProfile()
    if (!boothProgress.startedAt) useBooth.setState({ progress: { ...boothProgress, startedAt: Date.now() } })
    setRoute('booth')
  }
  const startClips = () => {
    saveProfile()
    if (!clipsProgress.startedAt) useClips.setState({ progress: { ...clipsProgress, startedAt: Date.now() } })
    setRoute('clips')
  }

  return (
    <div className="h-full overflow-y-auto scroll-thin">
      <div className="relative mx-auto max-w-5xl px-4 pb-16 pt-6 sm:pt-10">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-80 bg-[radial-gradient(ellipse_at_top,rgba(34,211,238,0.22),transparent_65%)]" />
        <header className="relative mb-6 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <ByteBot size={52} />
            <div>
              <p className="text-xs font-semibold tracking-wide text-cyan-300">{PROGRAM.nameEn}</p>
              <p className="text-sm text-slate-300">
                {PROGRAM.nameTh} · {PROGRAM.faculty}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <ThemeToggle />
            <Btn variant="ghost" onClick={() => setPresenter(!presenter)} aria-pressed={presenter}>
              📽️ {presenter ? 'ปิดโหมดนำเสนอ' : 'โหมดนำเสนอ'}
            </Btn>
            <Btn variant="ghost" onClick={() => setRoute('staff')}>
              👩‍🏫 ผู้สอน/สตาฟ
            </Btn>
          </div>
        </header>

        <section className="relative mb-6">
          <h1 className="neon-text mb-2 text-3xl font-extrabold leading-tight text-white sm:text-5xl">Virtual SI Lab</h1>
          <p className="mb-2 text-lg font-semibold text-cyan-100 sm:text-xl">ห้องปฏิบัติการวิศวกรรมเสมือนจริง ลองเป็นวิศวกรตัวจริงใน 15–20 นาที</p>
          <p className="mb-4 max-w-3xl text-slate-300">เลือกสายอาชีพที่สนใจ แล้วลงมือทำงานแบบวิศวกรจริงในแล็บ 3 มิติ ไม่ต้องมีพื้นฐานมาก่อน มีโหมดพาทำทีละขั้นให้ตลอดทาง</p>
          <div className="glass max-w-3xl rounded-2xl p-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-sm">
                <span className="mb-1 block text-cyan-100">ชื่อเล่น (ไม่บังคับ)</span>
                <input value={nick} onChange={(e) => setNick(e.target.value)} onBlur={saveProfile} maxLength={30} placeholder="เช่น น้องฟ้า" className="min-h-11 w-full rounded-xl border border-white/15 bg-ink-950/80 px-3 text-white outline-none focus:border-cyan-400" />
              </label>
              <label className="text-sm">
                <span className="mb-1 block text-cyan-100">โรงเรียน (ไม่บังคับ)</span>
                <input value={school} onChange={(e) => setSchool(e.target.value)} onBlur={saveProfile} maxLength={60} placeholder="ชื่อโรงเรียน" className="min-h-11 w-full rounded-xl border border-white/15 bg-ink-950/80 px-3 text-white outline-none focus:border-cyan-400" />
              </label>
            </div>
            <p className="mt-2 text-xs text-slate-400">เราเก็บแค่ชื่อเล่นและชื่อโรงเรียน เพื่อแสดงบนใบประกาศและสถิติของกิจกรรมเท่านั้น</p>
            {!webgl && <p className="mt-3 rounded-xl bg-rose-950/80 p-3 text-sm text-rose-200">⚠️ เบราว์เซอร์นี้ไม่รองรับ WebGL จึงแสดงฉาก 3 มิติไม่ได้ ลองเปิดด้วย Chrome, Edge หรือ Safari รุ่นล่าสุด</p>}
          </div>
        </section>

        <section className="mb-8 grid gap-4 md:grid-cols-2">
          <LabCard
            icon="🤖"
            accent="cyan"
            career="วิศวกรระบบ AIoT และสมองกลฝังตัว"
            careerEn="AIoT & Embedded Control Systems Engineer"
            title="Virtual AIoT Lab: ฮาร์ดแวร์และเซนเซอร์"
            desc="ต่อวงจรบนเบรดบอร์ด ติดเซนเซอร์ อ่านค่าจากสภาพแวดล้อม แล้วตั้งกฎให้ระบบคิดและทำงานเอง"
            stages={STAGES}
            done={progress.completed.length}
            total={MISSIONS.length}
            started={progress.startedAt !== null}
            disabled={!webgl}
            onStart={() => {
              saveProfile()
              startLab()
            }}
            onRestart={() => ask('เริ่มแล็บ AIoT ใหม่ทั้งหมด? ความคืบหน้าและวงจรในเครื่องนี้จะถูกล้าง', restartAll)}
            stage2={{
              title: 'โคมไฟสั่งด้วยเสียง: ฝังปัญญาประดิษฐ์ (Edge AI)',
              desc: 'สอน AI ในโคมไฟให้ฟังคำว่า "เฮ้ไบต์ เปิดไฟ" อัดเสียงตัวอย่าง ดูภาพของเสียงบนจอโฮโลแกรม ฝึก AI แล้วฝังลงชิป ให้ทำงานได้แม้เน็ตล่ม',
              started: voiceProgress.startedAt !== null,
              done: voiceProgress.completed.length,
              total: VOICE_MISSIONS.length,
              onStart: startVoice,
              onRestart: () => ask('เริ่มด่าน 2 ของแล็บ AIoT ใหม่ทั้งหมด? ความคืบหน้าในเครื่องนี้จะถูกล้าง', voiceRestart),
            }}
          />
          <LabCard
            icon="🎛️"
            accent="fuchsia"
            career="วิศวกรระบบภาพ เสียง และแสงอัจฉริยะ"
            careerEn="Intelligent AV & Lighting Systems Engineer"
            title="Virtual AV & Lighting Lab: ระบบภาพ เสียง และแสง"
            desc="ต่อระบบไฟ DMX ผสมสีแสง ต่อระบบเสียงเวที ปราบเสียงหอน แล้วสร้างโชว์คอนเสิร์ต หรือนิทรรศการอินเทอร์แอคทีฟที่แสง เสียง และจอ LED ทำงานพร้อมกันอัตโนมัติ"
            stages={AV_STAGES}
            done={avProgress.completed.length}
            total={AV_MISSIONS.length}
            started={avProgress.startedAt !== null}
            disabled={!webgl}
            onStart={startAv}
            onRestart={() => ask('เริ่มแล็บ AV ใหม่ทั้งหมด? ความคืบหน้าในเครื่องนี้จะถูกล้าง', avRestart)}
            stage2={{
              title: 'ห้องไลฟ์สตรีมเมอร์: เซนเซอร์และปัญญาประดิษฐ์',
              desc: 'ช่วยมายด์ไลฟ์ 1 ชั่วโมง ให้เซนเซอร์แสงปรับไฟเอง AI ตัดเสียงรบกวน กล้อง AI ตามหน้า เบลอฉากหลังกันข้อมูลส่วนตัวหลุด และไลฟ์ไม่ค้างแม้เน็ตช้า ดูภาพที่คนดูเห็นบนจอโฮโลแกรม',
              started: streamProgress.startedAt !== null,
              done: streamProgress.completed.length,
              total: STREAM_MISSIONS.length,
              onStart: startStream,
              onRestart: () => ask('เริ่มด่าน 2 ของแล็บ AV ใหม่ทั้งหมด? ความคืบหน้าในเครื่องนี้จะถูกล้าง', streamRestart),
            }}
          />
          <LabCard
            icon="🪞"
            accent="teal"
            career="วิศวกรดิจิทัลทวิน"
            careerEn="Digital Twin Engineer"
            title="Virtual Digital Twin Lab: จำลองข้อมูลจริง"
            desc="ติดเซนเซอร์ให้หุ่นยนต์ผู้ช่วย NOVA-1 แล้วดูร่างแฝดบนโต๊ะโฮโลแกรมประกอบร่างทีละชิ้นตามข้อมูลจริง ตั้งอัตราการวัด ปรับเทียบ และใช้แฝดเฝ้าระวังไม่ให้หุ่นพังกลางโชว์"
            stages={TWIN_STAGES}
            done={twinProgress.completed.length}
            total={TWIN_MISSIONS.length}
            started={twinProgress.startedAt !== null}
            disabled={!webgl}
            onStart={startTwin}
            onRestart={() => ask('เริ่มแล็บดิจิทัลทวินใหม่ทั้งหมด? ความคืบหน้าในเครื่องนี้จะถูกล้าง', twinRestart)}
            stage2={{
              title: 'สแกนรองเท้าเป็นโมเดล 3D: สร้างโมเดล 3 มิติ',
              desc: 'ถ่ายรูปรองเท้าผ้าใบรอบตัวด้วยมือถือ ให้ AI สร้างเป็นโมเดล 3D ดูรูโหว่และข้อบกพร่องบนโฮโลแกรม แล้วขึ้นร้านออนไลน์ให้ลูกค้าหมุนดูและวางด้วย AR ขนาดเท่าของจริง',
              started: scanProgress.startedAt !== null,
              done: scanProgress.completed.length,
              total: SCAN_MISSIONS.length,
              onStart: startScan,
              onRestart: () => ask('เริ่มด่าน 2 ของแล็บดิจิทัลทวินใหม่ทั้งหมด? ความคืบหน้าในเครื่องนี้จะถูกล้าง', scanRestart),
            }}
          />
          <LabCard
            icon="🧩"
            accent="amber"
            career="วิศวกรบูรณาการระบบอัจฉริยะ"
            careerEn="Intelligent System Integrator"
            title="Virtual System Integrator Lab: บูรณาการฮาร์ดแวร์"
            desc="ทำให้ชิ้นส่วนหลายยี่ห้อของหุ่นยนต์ NOVA-1 ทำงานร่วมกัน: จ่ายไฟให้ถูก ตั้งค่าบัสของมอเตอร์และเซนเซอร์ ต่อปุ่มหยุดฉุกเฉิน จนหุ่นโบกมือทักทายเด็ก ๆ ได้ แค่แตะชิ้นส่วนแล้วกดปุ่ม"
            stages={INT_STAGES}
            done={intProgress.completed.length}
            total={INT_MISSIONS.length}
            started={intProgress.startedAt !== null}
            disabled={!webgl}
            onStart={startInt}
            onRestart={() => ask('เริ่มแล็บบูรณาการระบบใหม่ทั้งหมด? ความคืบหน้าในเครื่องนี้จะถูกล้าง', intRestart)}
            stage2={{
              title: 'ตู้ถ่ายรูปสติกเกอร์ AI: บูรณาการปัญญาประดิษฐ์',
              desc: 'ต่อกล่อง AI เข้ากับตู้ถ่ายรูปในห้าง ให้หาหน้า นับคน เลือกกรอบ รอทุกคนยิ้มแล้วยิงแฟลช ทำทางสำรองเมื่อ AI ไม่แน่ใจ ต่อระบบจ่ายเงิน QR และดูแลรูปลูกค้าตาม PDPA',
              started: boothProgress.startedAt !== null,
              done: boothProgress.completed.length,
              total: BOOTH_MISSIONS.length,
              onStart: startBooth,
              onRestart: () => ask('เริ่มด่าน 2 ของแล็บบูรณาการระบบใหม่ทั้งหมด? ความคืบหน้าในเครื่องนี้จะถูกล้าง', boothRestart),
            }}
          />
          <LabCard
            wide
            icon="☁️"
            accent="indigo"
            career="วิศวกรแพลตฟอร์มดิจิทัล"
            careerEn="Digital Platform Engineer"
            title="Virtual Digital Platform Lab: โครงสร้างพื้นฐานคลาวด์"
            desc="วันเด็กนี้เด็กทั้งประเทศจะแห่เข้าแอป NOVA Friends เพื่อจองคิวถ่ายรูปกับหุ่น NOVA-1 วางระบบคลาวด์ให้แอปไม่ล่ม: เพิ่มเซิร์ฟเวอร์ ใช้แคชและ CDN ป้องกันบอทและแฮกเกอร์ด้วย HTTPS ไฟร์วอลล์ และ WAF ตั้งให้ขยายเครื่องเอง รับมือศูนย์ข้อมูลดับ และไม่เกินงบ แค่แตะชิ้นส่วนแล้วกดปุ่ม"
            stages={PLAT_STAGES}
            done={platProgress.completed.length}
            total={PLAT_MISSIONS.length}
            started={platProgress.startedAt !== null}
            disabled={!webgl}
            onStart={startPlat}
            onRestart={() => ask('เริ่มแล็บแพลตฟอร์มดิจิทัลใหม่ทั้งหมด? ความคืบหน้าในเครื่องนี้จะถูกล้าง', platRestart)}
            stage2={{
              title: 'แอปคลิปสั้น NOVA Clips: ปัญญาประดิษฐ์แพลตฟอร์ม',
              desc: 'ดูเบื้องหลังแอปคลิปสั้น เก็บข้อมูลการดูโดยไม่เห็นชื่อใคร อ่านแดชบอร์ด ให้ AI แนะนำคลิปแบบไม่ติดฟองสบู่ ต้อนรับผู้ใช้ใหม่ และกรองคลิปอันตรายด้วย AI ร่วมกับคน',
              started: clipsProgress.startedAt !== null,
              done: clipsProgress.completed.length,
              total: CLIPS_MISSIONS.length,
              onStart: startClips,
              onRestart: () => ask('เริ่มด่าน 2 ของแล็บแพลตฟอร์มดิจิทัลใหม่ทั้งหมด? ความคืบหน้าในเครื่องนี้จะถูกล้าง', clipsRestart),
            }}
          />
        </section>

        <section className="mb-8">
          <h2 className="mb-3 text-lg font-bold text-cyan-100">5 สายอาชีพของหลักสูตร {PROGRAM.short}</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {CAREERS.map((c) => (
              <div key={c.id} className={`rounded-2xl border p-4 ${c.lab ? 'border-cyan-400/50 bg-cyan-400/5' : 'border-white/10 bg-ink-900/60'}`}>
                <div className="mb-1 text-2xl">{c.icon}</div>
                <p className="font-semibold text-white">{c.th}</p>
                <p className="mb-1 text-xs text-cyan-300">{c.en}</p>
                <p className="text-sm text-slate-300">{c.desc}</p>
                <ul className="mt-2 space-y-1 text-xs">
                  {c.areas.map((a) => (
                    <li key={a.en} className="rounded-lg bg-white/5 px-2 py-1">
                      <b className="text-slate-100">{a.th}</b> <span className="text-cyan-300">({a.en})</span>
                      <span className="block text-slate-400">{a.desc}</span>
                    </li>
                  ))}
                </ul>
                {c.lab ? (
                  <Btn
                    variant="soft"
                    className="mt-2"
                    disabled={!webgl}
                    onClick={() => {
                      if (c.lab === 'av') startAv()
                      else if (c.lab === 'twin') startTwin()
                      else if (c.lab === 'integrator') startInt()
                      else if (c.lab === 'platform') startPlat()
                      else {
                        saveProfile()
                        startLab()
                      }
                    }}
                  >
                    🚪 เข้าแล็บสายนี้
                  </Btn>
                ) : (
                  <Pill className="mt-2 bg-slate-600/40 text-slate-200">🔒 แล็บเร็ว ๆ นี้</Pill>
                )}
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-white/10 bg-ink-900/60 p-4">
          <h2 className="mb-2 text-lg font-bold text-cyan-100">หลักสูตรนี้เหมาะกับใคร</h2>
          <p className="text-sm text-slate-300">{PROGRAM.intro}</p>
        </section>
        <p className="mt-6 text-center text-xs text-slate-500">แล็บใช้แบบจำลองอย่างง่ายเพื่อการเรียนรู้ ค่าที่แสดงเป็นค่าประมาณ ไม่ใช่โปรแกรมจำลองทางวิศวกรรมเต็มรูปแบบ</p>
      </div>
    </div>
  )
}
