/**
 * Digital Twin Stage 3: the pure twin model (no React, no device link), so it can be unit-tested.
 * The twin owns a target angle and a simulated angle that ramps toward it; the real arm is the kit servo.
 * `tick` is the whole control loop: interlock -> follow the knob, or drive the real arm along the twin's ramp.
 */
import { clamp } from '../../link/protocol'

export type Mode = 'follow' | 'drive'
export type BlockReason = 'zone' | 'min' | 'max' | 'interlock'
export type Beep = 'block' | 'trip' | null
export type RunWhy = 'interlock' | 'blocked' | 'timeout'

/** the shelf next to the arm occupies this sector */
export const ZONE = { from: 120, to: 180 } as const
/** "arrived" = the real angle is within this many degrees of the target */
export const TOL = 3
/** follow mode: send only when the knob moved this much, and not more often than FOLLOW_GAP */
export const FOLLOW_STEP = 2
export const FOLLOW_GAP = 150
/** drive mode: stream the twin's ramp as set-points (ms between sends), re-send the final one while waiting */
export const STREAM_GAP = 40
export const HOLD_GAP = 90
/** extra time a move may take beyond the prediction before we give up */
export const TIMEOUT_EXTRA = 3000
/** a program run passes when the prediction is off by less than this fraction */
export const PASS_ERR = 0.35
/** an SG90 at 5 V turns about this fast (°/s) */
export const SG90_SPEED = 240
export const DEFAULT_RAMP = 90
export const RAMP_MIN = 30
export const RAMP_MAX = 300
export const PRESET = { waypoints: [20, 100, 20], ramp: 120 } as const

/** knob raw ADC 0–4095 -> joint angle 0–180° */
export const potToAngle = (pot: number) => Math.round((clamp(pot, 0, 4095) / 4095) * 180)
export const inZone = (a: number) => a >= ZONE.from && a <= ZONE.to
/** direction of the arm for angle θ on the desk (x, z): 0° = +x, 90° = away from the viewer (−z), 180° = −x */
export const armDir = (deg: number): [number, number] => {
  const r = (deg * Math.PI) / 180
  return [Math.cos(r), -Math.sin(r)]
}

export interface SafetyCfg {
  /** the twin checks every target before it is sent */
  safety: boolean
  min: number
  max: number
}

/** Why a target must not be sent (null = safe). The shelf and the limits count only while the safety check is on. */
export function checkTarget(target: number, s: SafetyCfg, frozen = false): BlockReason | null {
  if (frozen) return 'interlock'
  if (!s.safety) return null
  if (inZone(target)) return 'zone'
  if (target < s.min) return 'min'
  if (target > s.max) return 'max'
  return null
}

/** move `cur` toward `target` at `speed` °/s for `dtMs` */
export function stepToward(cur: number, target: number, speed: number, dtMs: number) {
  const d = target - cur
  const step = (Math.max(0, speed) * Math.max(0, dtMs)) / 1000
  return Math.abs(d) <= step ? target : cur + Math.sign(d) * step
}

/** the twin's time prediction for one move, ms: |Δθ| / speed */
export const moveMs = (from: number, to: number, speed: number) => (speed > 0 ? (Math.abs(to - from) / speed) * 1000 : Infinity)

/** predicted time for a whole program from `start`, ms */
export function programMs(start: number, waypoints: readonly number[], speed: number) {
  let at = start
  let t = 0
  for (const w of waypoints) {
    t += moveMs(at, w, speed)
    at = w
  }
  return t
}

export const syncError = (sim: number, real: number) => Math.abs(sim - real)

/** |measured − predicted| / measured */
export function predictionError(predictedMs: number, measuredMs: number) {
  if (measuredMs <= 0) return predictedMs <= 0 ? 0 : 1
  return Math.abs(measuredMs - predictedMs) / measuredMs
}

/** pass = finished every waypoint, nothing was blocked, and the twin's prediction was close enough */
export function judgeRun(r: { completed: boolean; blocks: number; predictedMs: number; measuredMs: number }) {
  const err = predictionError(r.predictedMs, r.measuredMs)
  return { ok: r.completed && r.blocks === 0 && err < PASS_ERR, err }
}

export function followShouldSend(angle: number, lastSent: number | null, lastSentAt: number, now: number) {
  if (lastSent === null) return true
  return Math.abs(angle - lastSent) >= FOLLOW_STEP && now - lastSentAt >= FOLLOW_GAP
}

// ---------------- the control loop ----------------

export interface Settings extends SafetyCfg {
  mode: Mode
  interlock: boolean
  /** ramp speed of the twin, °/s */
  ramp: number
}
export interface Kit {
  servo: number
  pot: number
  btn: 0 | 1
}
export interface Move {
  from: number
  to: number
  startAt: number
  predictedMs: number
  /** when the twin itself got there */
  simDoneAt: number | null
  timeoutAt: number
  /** simulate only: the real arm is not commanded */
  dry: boolean
}
export interface Run {
  wps: number[]
  i: number
  startAt: number
  predictedMs: number
  dry: boolean
  blocks: number
}
export interface Motion {
  /** the twin's simulated angle */
  sim: number
  target: number
  lastSent: number | null
  lastSentAt: number
  move: Move | null
  run: Run | null
  /** the light curtain stopped the arm */
  frozen: boolean
  /** follow mode: the knob points into a blocked spot right now */
  unsafe: boolean
  /** follow mode: what the knob asks for */
  knob: number
}
export type TwinEvent =
  | { t: 'arrive'; to: number; dry: boolean; measuredMs: number; predictedMs: number; lagMs: number }
  | { t: 'timeout'; to: number }
  | { t: 'block'; target: number; reason: BlockReason }
  | { t: 'trip'; moving: boolean; at: number }
  | { t: 'run'; ok: boolean; dry: boolean; measuredMs: number; predictedMs: number; err: number | null; why?: RunWhy }
export interface Step {
  m: Motion
  send: number | null
  beep: Beep
  events: TwinEvent[]
}

export const initMotion = (real: number): Motion => {
  const a = Math.round(clamp(real, 0, 180))
  return { sim: a, target: a, lastSent: null, lastSentAt: 0, move: null, run: null, frozen: false, unsafe: false, knob: a }
}

/** shallow update that keeps the same object when nothing changed (so idle ticks don't re-render) */
function patch(m: Motion, p: Partial<Motion>): Motion {
  for (const k of Object.keys(p) as Array<keyof Motion>) if (!Object.is(m[k], p[k])) return { ...m, ...p }
  return m
}

function newMove(from: number, to: number, ramp: number, now: number, dry: boolean): Move {
  const predictedMs = moveMs(from, to, ramp)
  return { from, to, startAt: now, predictedMs, simDoneAt: null, timeoutAt: now + predictedMs + TIMEOUT_EXTRA, dry }
}

function runEnd(run: Run, now: number, completed: boolean, why?: RunWhy): TwinEvent {
  const measuredMs = now - run.startAt
  const j = judgeRun({ completed, blocks: run.blocks, predictedMs: run.predictedMs, measuredMs })
  return { t: 'run', ok: j.ok, dry: run.dry, measuredMs, predictedMs: run.predictedMs, err: completed ? j.err : null, ...(why ? { why } : {}) }
}

/** A target from the twin (drive mode): checked on the twin first, then the move starts. */
export function command(m: Motion, s: Settings, target: number, now: number): Step {
  const to = Math.round(clamp(target, 0, 180))
  const reason = checkTarget(to, s, m.frozen)
  if (reason) return { m, send: null, beep: reason === 'interlock' ? null : 'block', events: [{ t: 'block', target: to, reason }] }
  // a manual command overrides a running program
  return { m: { ...m, run: null, target: to, move: newMove(m.sim, to, s.ramp, now, false) }, send: null, beep: null, events: [] }
}

/** Start a program (dry = play it on the twin only). */
export function startRun(m: Motion, s: Settings, waypoints: readonly number[], now: number, dry: boolean): Step {
  if (!waypoints.length) return { m, send: null, beep: null, events: [] }
  if (m.frozen) return { m, send: null, beep: null, events: [{ t: 'block', target: waypoints[0], reason: 'interlock' }] }
  const run: Run = { wps: [...waypoints], i: 0, startAt: now, predictedMs: programMs(m.sim, waypoints, s.ramp), dry, blocks: 0 }
  const first = Math.round(clamp(waypoints[0], 0, 180))
  const reason = checkTarget(first, s)
  if (reason) return { m, send: null, beep: 'block', events: [{ t: 'block', target: first, reason }, runEnd({ ...run, blocks: 1 }, now, false, 'blocked')] }
  return { m: { ...m, run, target: first, move: newMove(m.sim, first, s.ramp, now, dry) }, send: null, beep: null, events: [] }
}

/** Stop where the real arm is now. */
export function halt(m: Motion, real: number): Motion {
  const a = Math.round(clamp(real, 0, 180))
  return { ...m, move: null, run: null, sim: a, target: a }
}

/** One pass of the control loop (every ~50 ms). `k` is what the board last reported. */
export function tick(m0: Motion, s: Settings, k: Kit, now: number, dt: number): Step {
  let m = m0
  let send: number | null = null
  let beep: Beep = null
  const events: TwinEvent[] = []
  const out = (): Step => ({ m, send, beep, events })
  const doSend = (a: number) => {
    send = a
    m = { ...m, lastSent: a, lastSentAt: now }
  }
  const snapToReal = () => {
    const r = Math.round(k.servo)
    m = patch(m, { sim: r, target: r })
  }

  // 1) interlock: the light curtain is cut -> hold the arm where it is and refuse everything
  if (s.interlock && k.btn === 1) {
    if (!m.frozen) {
      const moving = (m.move !== null && !m.move.dry) || (m.run !== null && !m.run.dry) || Math.abs(k.servo - m.target) > TOL
      const hold = Math.round(k.servo)
      if (m.run) events.push(runEnd(m.run, now, false, 'interlock'))
      m = { ...m, frozen: true, sim: hold, target: hold, move: null, run: null, unsafe: false }
      doSend(hold)
      beep = 'trip'
      events.push({ t: 'trip', moving, at: hold })
    }
    return out()
  }
  if (m.frozen) m = { ...m, frozen: false }

  // 2) follow: knob -> twin -> real arm
  if (s.mode === 'follow' && !m.run) {
    const want = potToAngle(k.pot)
    const reason = checkTarget(want, s)
    if (reason) {
      // count one block per visit to the unsafe spot, not one every tick
      if (!m.unsafe) {
        events.push({ t: 'block', target: want, reason })
        beep = 'block'
      }
      m = patch(m, { unsafe: true, knob: want, move: null })
      return out()
    }
    m = patch(m, { unsafe: false, knob: want, sim: want, target: want, move: null })
    if (followShouldSend(want, m.lastSent, m.lastSentAt, now)) doSend(want)
    return out()
  }

  // 3) drive: the twin ramps toward the target and the real arm follows its set-points
  const mv = m.move
  if (!mv) {
    // idle: if something else moved the real arm, the twin mirrors it
    if (!m.run && Math.abs(k.servo - m.sim) > TOL) snapToReal()
    return out()
  }
  const sim = stepToward(m.sim, mv.to, s.ramp, dt)
  const move = sim === mv.to && mv.simDoneAt === null ? { ...mv, simDoneAt: now } : mv
  m = patch(m, { sim, move })

  const arrive = () => {
    events.push({ t: 'arrive', to: mv.to, dry: mv.dry, measuredMs: now - mv.startAt, predictedMs: mv.predictedMs, lagMs: now - (move.simDoneAt ?? now) })
    m = { ...m, move: null }
    const run = m.run
    if (!run) return
    const i = run.i + 1
    if (i >= run.wps.length) {
      events.push(runEnd(run, now, true))
      m = { ...m, run: null }
      if (run.dry) snapToReal()
      return
    }
    const to = Math.round(clamp(run.wps[i], 0, 180))
    const reason = checkTarget(to, s)
    if (reason) {
      events.push({ t: 'block', target: to, reason })
      beep = 'block'
      events.push(runEnd({ ...run, blocks: run.blocks + 1 }, now, false, 'blocked'))
      m = { ...m, run: null }
      if (run.dry) snapToReal()
      return
    }
    m = { ...m, run: { ...run, i }, target: to, move: newMove(m.sim, to, s.ramp, now, run.dry) }
  }
  const giveUp = () => {
    events.push({ t: 'timeout', to: mv.to })
    const run = m.run
    m = { ...m, move: null, run: null }
    if (run) events.push(runEnd(run, now, false, 'timeout'))
  }

  if (mv.dry) {
    if (move.simDoneAt !== null) arrive()
    return out()
  }
  const rs = Math.round(sim)
  if (rs !== m.lastSent && now - m.lastSentAt >= STREAM_GAP) doSend(rs)
  if (move.simDoneAt !== null && m.lastSent === mv.to) {
    if (Math.abs(k.servo - mv.to) <= TOL) arrive()
    else if (now > mv.timeoutAt) giveUp()
    // ask again so the board reports where it really is
    else if (send === null && now - m.lastSentAt >= HOLD_GAP) doSend(mv.to)
  } else if (now > mv.timeoutAt) giveUp()
  return out()
}
