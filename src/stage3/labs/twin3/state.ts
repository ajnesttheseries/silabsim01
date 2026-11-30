/** Digital Twin Stage 3 (Simulation & Control): the twin robot arm's settings, latches and control loop. */
import { useEffect } from 'react'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { useDevice } from '../../link/device'
import { clamp } from '../../link/protocol'
import { onS3Reset } from '../../registry'
import { command, DEFAULT_RAMP, halt, initMotion, PRESET, RAMP_MAX, RAMP_MIN, startRun, tick, type BlockReason, type Mode, type Motion, type RunWhy, type Settings, type Step, type TwinEvent } from './twin'

export interface MoveRec {
  to: number
  predictedMs: number
  measuredMs: number
  lagMs: number
}
export interface RunRec {
  ok: boolean
  dry: boolean
  measuredMs: number
  predictedMs: number
  err: number | null
  why?: RunWhy
  at: number
}
export interface BlockRec {
  target: number
  reason: BlockReason
  at: number
}

export interface Twin3State {
  mode: Mode
  safety: boolean
  interlock: boolean
  min: number
  max: number
  ramp: number
  waypoints: number[]
  // ---- latches (a done step never undoes itself) ----
  followUsed: boolean
  driveUsed: boolean
  /** while following, the real servo reported ≤ 45° / ≥ 135° */
  followLow: boolean
  followHigh: boolean
  /** targets the real arm confirmed it reached (drive mode) */
  arrived: number[]
  lastMove: MoveRec | null
  /** targets the safety check stopped before they were sent */
  blocks: number
  /** commands refused while the light curtain was cut */
  refused: number
  lastBlock: BlockRec | null
  trips: number
  /** the light curtain stopped the arm while it was moving */
  tripTested: boolean
  presetUsed: boolean
  dry: RunRec | null
  dryDone: boolean
  result: RunRec | null
  passed: boolean
  setMode(m: Mode): void
  setSafety(on: boolean): void
  setInterlock(on: boolean): void
  setLimits(min: number, max: number): void
  setRamp(v: number): void
  command(target: number): void
  addWaypoint(a: number): void
  removeWaypoint(i: number): void
  clearWaypoints(): void
  loadPreset(): void
  dryRun(): void
  runProgram(): void
  stop(): void
  reset(): void
}

const fresh = () => ({
  mode: 'drive' as Mode,
  safety: false,
  interlock: false,
  min: 0,
  max: 180,
  ramp: DEFAULT_RAMP,
  waypoints: [] as number[],
  followUsed: false,
  driveUsed: false,
  followLow: false,
  followHigh: false,
  arrived: [] as number[],
  lastMove: null as MoveRec | null,
  blocks: 0,
  refused: 0,
  lastBlock: null as BlockRec | null,
  trips: 0,
  tripTested: false,
  presetUsed: false,
  dry: null as RunRec | null,
  dryDone: false,
  result: null as RunRec | null,
  passed: false,
})

/** the twin's live motion (changes up to 20×/s, so it is kept out of the saved store) */
export const useTwinLive = create<{ m: Motion }>(() => ({ m: initMotion(90) }))

const realAngle = () => useDevice.getState().state.servo
const isPreset = (w: number[], ramp: number) => ramp === PRESET.ramp && w.length === PRESET.waypoints.length && w.every((x, i) => x === PRESET.waypoints[i])
export const settingsOf = (s: Twin3State): Settings => ({ mode: s.mode, safety: s.safety, interlock: s.interlock, min: s.min, max: s.max, ramp: s.ramp })

export const useTwin3 = create<Twin3State>()(
  persist(
    (set, get) => ({
      ...fresh(),
      setMode: (mode) => {
        set((s) => ({ mode, followUsed: s.followUsed || mode === 'follow', driveUsed: s.driveUsed || mode === 'drive' }))
        const m = useTwinLive.getState().m
        // switching hands: stop any move and start the twin from where the real arm is
        useTwinLive.setState({ m: { ...halt(m, realAngle()), unsafe: false } })
      },
      setSafety: (safety) => set({ safety }),
      setInterlock: (interlock) => set({ interlock }),
      setLimits: (min, max) => {
        const lo = Math.round(clamp(min, 0, 170))
        set({ min: lo, max: Math.round(clamp(max, lo + 10, 180)) })
      },
      setRamp: (v) => {
        const ramp = Math.round(clamp(v, RAMP_MIN, RAMP_MAX))
        set((s) => ({ ramp, presetUsed: s.presetUsed || isPreset(s.waypoints, ramp) }))
      },
      command: (target) => {
        if (get().mode !== 'drive') get().setMode('drive')
        commit(command(useTwinLive.getState().m, settingsOf(get()), target, Date.now()))
      },
      addWaypoint: (a) =>
        set((s) => {
          if (s.waypoints.length >= 8) return s
          const waypoints = [...s.waypoints, Math.round(clamp(a, 0, 180))]
          return { waypoints, presetUsed: s.presetUsed || isPreset(waypoints, s.ramp) }
        }),
      removeWaypoint: (i) => set((s) => ({ waypoints: s.waypoints.filter((_, j) => j !== i) })),
      clearWaypoints: () => set({ waypoints: [] }),
      loadPreset: () => set({ waypoints: [...PRESET.waypoints], ramp: PRESET.ramp, presetUsed: true }),
      dryRun: () => {
        if (get().mode !== 'drive') get().setMode('drive')
        // a second tap while a program runs must not restart it
        if (useTwinLive.getState().m.run) return
        commit(startRun(useTwinLive.getState().m, settingsOf(get()), get().waypoints, Date.now(), true))
      },
      runProgram: () => {
        if (get().mode !== 'drive') get().setMode('drive')
        // a second tap while a program runs must not restart it
        if (useTwinLive.getState().m.run) return
        commit(startRun(useTwinLive.getState().m, settingsOf(get()), get().waypoints, Date.now(), false))
      },
      stop: () => {
        const m = useTwinLive.getState().m
        const wasReal = (m.move && !m.move.dry) || (m.run && !m.run.dry)
        const next = halt(m, realAngle())
        useTwinLive.setState({ m: wasReal ? { ...next, lastSent: next.target, lastSentAt: Date.now() } : next })
        if (wasReal) useDevice.getState().send({ t: 'c', servo: next.target })
      },
      reset: () => {
        set(fresh())
        useTwinLive.setState({ m: initMotion(realAngle()) })
      },
    }),
    // settings and latches are saved; the live motion lives in useTwinLive and is never saved
    { name: 'silab-twin3-lab' },
  ),
)

export const REASON_TH: Record<BlockReason, string> = {
  zone: 'จะชนชั้นวาง (โซน 120–180°)',
  min: 'ต่ำกว่าขีดจำกัดที่ตั้งไว้',
  max: 'เกินขีดจำกัดที่ตั้งไว้',
  interlock: 'ม่านแสงถูกตัดอยู่',
}
export const WHY_TH: Record<RunWhy, string> = {
  interlock: 'ม่านแสงถูกตัดกลางโปรแกรม แขนหยุดเพื่อความปลอดภัย',
  blocked: 'มีท่าที่ระบบความปลอดภัยไม่ยอมให้ส่ง',
  timeout: 'แขนจริงไปไม่ถึงตำแหน่งในเวลาที่กำหนด',
}

/** apply what the control loop decided: new motion, commands to the kit, and the lab's records */
function commit(r: Step) {
  if (r.m !== useTwinLive.getState().m) useTwinLive.setState({ m: r.m })
  const dev = useDevice.getState()
  if (r.send !== null) dev.send({ t: 'c', servo: r.send })
  if (r.beep === 'block') dev.send({ t: 'c', buzz: 880, ms: 150 })
  if (r.beep === 'trip') dev.send({ t: 'c', buzz: 1600, ms: 450 })
  if (r.events.length) record(r.events)
}

function record(events: TwinEvent[]) {
  const now = Date.now()
  useTwin3.setState((s) => {
    const p: Partial<Twin3State> = {}
    for (const e of events) {
      if (e.t === 'arrive' && !e.dry) {
        const arrived = p.arrived ?? s.arrived
        p.arrived = arrived.includes(e.to) ? arrived : [...arrived.slice(-19), e.to]
        p.lastMove = { to: e.to, predictedMs: e.predictedMs, measuredMs: e.measuredMs, lagMs: e.lagMs }
      } else if (e.t === 'block') {
        if (e.reason === 'interlock') p.refused = (p.refused ?? s.refused) + 1
        else p.blocks = (p.blocks ?? s.blocks) + 1
        p.lastBlock = { target: e.target, reason: e.reason, at: now }
      } else if (e.t === 'trip') {
        p.trips = (p.trips ?? s.trips) + 1
        if (e.moving) p.tripTested = true
      } else if (e.t === 'run') {
        const rec: RunRec = { ok: e.ok, dry: e.dry, measuredMs: e.measuredMs, predictedMs: e.predictedMs, err: e.err, why: e.why, at: now }
        if (e.dry) {
          p.dry = rec
          if (e.ok) p.dryDone = true
        } else {
          p.result = rec
          if (e.ok) p.passed = true
        }
      }
    }
    return p
  })
}

let sweepTimer: ReturnType<typeof setInterval> | null = null
/** guide helper: turn the virtual knob from one end to the other over ~3 s */
export function sweepKnob(ms = 3000) {
  // a second tap while sweeping must not restart from 0 (it would never reach the far end)
  if (sweepTimer) return
  const t0 = Date.now()
  sweepTimer = setInterval(() => {
    const k = Math.min(1, (Date.now() - t0) / ms)
    useDevice.getState().setEnv({ pot: Math.round(k * 4095) })
    if (k >= 1 && sweepTimer) {
      clearInterval(sweepTimer)
      sweepTimer = null
    }
  }, 50)
}

/** guide helper: cut the light curtain (press the kit button) for a moment */
export function cutCurtain(after = 200, hold = 1500) {
  setTimeout(() => useDevice.getState().press(true), after)
  setTimeout(() => useDevice.getState().press(false), after + hold)
}

/** The control loop runs while the lab is open: interlock, follow mode, ramped drive, programs. */
export function useTwin3Runtime() {
  useEffect(() => {
    useTwinLive.setState({ m: initMotion(realAngle()) })
    // a quick tap on a real button may come and go between two ticks: remember it
    let pressed = false
    const unsub = useDevice.subscribe((d, p) => {
      if (d.state.btn === 1 && p.state.btn === 0) pressed = true
    })
    let last = Date.now()
    const timer = setInterval(() => {
      const now = Date.now()
      const dt = now - last
      last = now
      const kit = useDevice.getState().state
      const lab = useTwin3.getState()
      const btn: 0 | 1 = pressed ? 1 : kit.btn
      pressed = false
      const r = tick(useTwinLive.getState().m, settingsOf(lab), { servo: kit.servo, pot: kit.pot, btn }, now, dt)
      commit(r)
      // device-confirmed: the real servo reported these angles while the knob was in charge
      if (lab.mode === 'follow' && !r.m.frozen && !r.m.unsafe) {
        if (kit.servo <= 45 && !lab.followLow) useTwin3.setState({ followLow: true })
        if (kit.servo >= 135 && !lab.followHigh) useTwin3.setState({ followHigh: true })
      }
    }, 50)
    return () => {
      clearInterval(timer)
      unsub()
      if (sweepTimer) clearInterval(sweepTimer)
      sweepTimer = null
    }
  }, [])
}

onS3Reset('twin3', () => useTwin3.getState().reset())
