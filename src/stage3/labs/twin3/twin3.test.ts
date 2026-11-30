import { describe, expect, it } from 'vitest'
import { DEFAULT_STATE, encode, mergeState, parseLine, type KitState } from '../../link/protocol'
import { VirtualBoard } from '../../link/virtual'
import { S3_META } from '../../registry'
import { MISSIONS, QUIZ } from './missions'
import {
  armDir,
  checkTarget,
  command,
  followShouldSend,
  initMotion,
  judgeRun,
  moveMs,
  potToAngle,
  predictionError,
  PRESET,
  programMs,
  startRun,
  stepToward,
  tick,
  type Motion,
  type Settings,
  type TwinEvent,
} from './twin'

const S = (p: Partial<Settings> = {}): Settings => ({ mode: 'drive', safety: false, interlock: false, min: 0, max: 180, ramp: 120, ...p })

describe('twin model', () => {
  it('maps the knob to the joint angle', () => {
    expect(potToAngle(0)).toBe(0)
    expect(potToAngle(4095)).toBe(180)
    expect(potToAngle(2048)).toBe(90)
    expect(potToAngle(-50)).toBe(0)
    expect(potToAngle(9999)).toBe(180)
  })

  it('points the arm the same way in 3D and in the panel', () => {
    const [x0, z0] = armDir(0)
    const [x90, z90] = armDir(90)
    expect(x0).toBeCloseTo(1)
    expect(z0).toBeCloseTo(0)
    expect(x90).toBeCloseTo(0)
    expect(z90).toBeCloseTo(-1)
  })

  it('blocks the shelf zone and the limits only while the safety check is on', () => {
    expect(checkTarget(150, { safety: false, min: 0, max: 180 })).toBeNull()
    expect(checkTarget(150, { safety: true, min: 0, max: 180 })).toBe('zone')
    expect(checkTarget(120, { safety: true, min: 0, max: 180 })).toBe('zone')
    expect(checkTarget(119, { safety: true, min: 0, max: 180 })).toBeNull()
    expect(checkTarget(5, { safety: true, min: 10, max: 110 })).toBe('min')
    expect(checkTarget(115, { safety: true, min: 10, max: 110 })).toBe('max')
    expect(checkTarget(50, { safety: false, min: 0, max: 180 }, true)).toBe('interlock')
  })

  it('ramps and predicts time as |Δθ| / speed', () => {
    expect(stepToward(20, 100, 120, 500)).toBe(80)
    expect(stepToward(95, 100, 120, 500)).toBe(100)
    expect(stepToward(100, 20, 120, 250)).toBe(70)
    expect(moveMs(20, 100, 120)).toBeCloseTo(666.7, 0)
    expect(programMs(20, PRESET.waypoints, PRESET.ramp)).toBeCloseTo(1333.3, 0)
    expect(programMs(90, [20, 100, 20], 120)).toBeCloseTo(((70 + 80 + 80) / 120) * 1000, 3)
  })

  it('judges a run: complete, nothing blocked, prediction within 35%', () => {
    expect(predictionError(1000, 1250)).toBeCloseTo(0.2)
    expect(judgeRun({ completed: true, blocks: 0, predictedMs: 1000, measuredMs: 1250 }).ok).toBe(true)
    expect(judgeRun({ completed: true, blocks: 0, predictedMs: 1000, measuredMs: 2000 }).ok).toBe(false)
    expect(judgeRun({ completed: true, blocks: 1, predictedMs: 1000, measuredMs: 1000 }).ok).toBe(false)
    expect(judgeRun({ completed: false, blocks: 0, predictedMs: 1000, measuredMs: 1000 }).ok).toBe(false)
  })

  it('rate-limits follow mode: ≥ 2° change and ≥ 150 ms apart', () => {
    expect(followShouldSend(90, null, 0, 0)).toBe(true)
    expect(followShouldSend(91, 90, 0, 1000)).toBe(false)
    expect(followShouldSend(95, 90, 1000, 1100)).toBe(false)
    expect(followShouldSend(95, 90, 1000, 1150)).toBe(true)
  })

  it('refuses a blocked command before anything is sent', () => {
    const m = initMotion(90)
    const r = command(m, S({ safety: true }), 150, 0)
    expect(r.m).toBe(m)
    expect(r.send).toBeNull()
    expect(r.beep).toBe('block')
    expect(r.events).toEqual([{ t: 'block', target: 150, reason: 'zone' }])
  })
})

/** Drive the control loop against the real virtual board (SG90 speed, reports like the firmware). */
function rig(startServo = 90) {
  const board = new VirtualBoard(() => 0.5)
  let kit: KitState = { ...DEFAULT_STATE }
  board.start((line) => {
    const msg = parseLine(line)
    if (msg?.t === 's') kit = mergeState(kit, msg)
    if (msg?.t === 'e') kit = { ...kit, btn: msg.v }
  })
  board.stop()
  board.receive(encode({ t: 'c', servo: startServo }))
  for (let i = 0; i < 20; i++) board.tick(100)
  board.report()
  let now = 10_000
  let m: Motion = initMotion(kit.servo)
  const events: TwinEvent[] = []
  const sent: number[] = []
  const step = (s: Settings, ms: number) => {
    for (let t = 0; t < ms; t += 50) {
      now += 50
      if (now % 100 === 0) board.tick(100)
      const r = tick(m, s, { servo: kit.servo, pot: kit.pot, btn: kit.btn }, now, 50)
      m = r.m
      events.push(...r.events)
      if (r.send !== null) {
        sent.push(r.send)
        board.receive(encode({ t: 'c', servo: r.send }))
      }
    }
  }
  return {
    board,
    step,
    events,
    sent,
    get kit() {
      return kit
    },
    get m() {
      return m
    },
    set m(v: Motion) {
      m = v
    },
    get now() {
      return now
    },
  }
}

describe('control loop with the virtual board', () => {
  it('drive: the real arm reaches the target and the arrival is measured', () => {
    const r = rig(90)
    const s = S({ ramp: 90 })
    r.m = command(r.m, s, 30, r.now).m
    r.step(s, 2500)
    const a = r.events.find((e) => e.t === 'arrive')
    expect(a).toMatchObject({ t: 'arrive', to: 30, dry: false })
    expect(Math.abs(r.kit.servo - 30)).toBeLessThanOrEqual(3)
    if (a?.t === 'arrive') {
      expect(a.predictedMs).toBeCloseTo((60 / 90) * 1000, 0)
      expect(a.measuredMs).toBeGreaterThanOrEqual(a.predictedMs)
    }
  })

  it('follow: the real servo follows the knob within the send limits', () => {
    const r = rig(90)
    const s = S({ mode: 'follow' })
    r.board.env.pot = 0
    r.step(s, 1000)
    expect(r.kit.servo).toBeLessThanOrEqual(45)
    r.board.env.pot = 4095
    r.step(s, 1500)
    expect(r.kit.servo).toBeGreaterThanOrEqual(135)
    expect(r.sent.length).toBeLessThan(25)
  })

  it('follow + safety: the knob in the shelf zone counts one block and sends nothing', () => {
    const r = rig(90)
    const s = S({ mode: 'follow', safety: true })
    r.board.env.pot = 4095
    r.step(s, 1500)
    expect(r.events.filter((e) => e.t === 'block')).toHaveLength(1)
    expect(r.kit.servo).toBeLessThan(120)
  })

  it('interlock: cutting the curtain mid-move freezes the arm and refuses commands', () => {
    const r = rig(10)
    const s = S({ ramp: 90, interlock: true })
    r.m = command(r.m, s, 110, r.now).m
    r.step(s, 300)
    r.board.press(true)
    r.step(s, 600)
    const trip = r.events.find((e) => e.t === 'trip')
    expect(trip).toMatchObject({ t: 'trip', moving: true })
    expect(r.m.frozen).toBe(true)
    expect(r.kit.servo).toBeLessThan(100)
    const refused = command(r.m, s, 50, r.now)
    expect(refused.events[0]).toMatchObject({ t: 'block', reason: 'interlock' })
    r.board.press(false)
    r.step(s, 100)
    expect(r.m.frozen).toBe(false)
  })

  it('dry run plays the program on the twin only', () => {
    const r = rig(90)
    const s = S({ ramp: PRESET.ramp })
    const before = r.sent.length
    r.m = startRun(r.m, s, PRESET.waypoints, r.now, true).m
    r.step(s, 3000)
    const end = r.events.find((e) => e.t === 'run')
    expect(end).toMatchObject({ t: 'run', dry: true, ok: true })
    expect(r.sent.length).toBe(before)
    expect(r.kit.servo).toBe(90)
  })

  it('the preset pick-and-place program passes on the real (virtual) arm', () => {
    const r = rig(90)
    const s = S({ ramp: PRESET.ramp, safety: true, interlock: true })
    r.m = startRun(r.m, s, PRESET.waypoints, r.now, false).m
    r.step(s, 5000)
    const end = r.events.find((e) => e.t === 'run')
    expect(end).toMatchObject({ t: 'run', dry: false, ok: true })
    if (end?.t === 'run') expect(end.err).toBeLessThan(0.35)
    expect(Math.abs(r.kit.servo - 20)).toBeLessThanOrEqual(3)
  })

  it('a program with a waypoint in the shelf zone stops with a block', () => {
    const r = rig(90)
    const s = S({ ramp: 120, safety: true })
    r.m = startRun(r.m, s, [60, 150, 20], r.now, false).m
    r.step(s, 3000)
    const end = r.events.find((e) => e.t === 'run')
    expect(end).toMatchObject({ t: 'run', ok: false, why: 'blocked' })
    expect(r.kit.servo).toBeLessThan(120)
  })
})

describe('twin3 definition', () => {
  const meta = S3_META.find((m) => m.id === 'twin3')!
  it('matches the registry', () => {
    expect(MISSIONS.map((m) => m.minutes)).toEqual(meta.minutes)
    expect(MISSIONS.map((m) => m.minutes)).toEqual([1, 3, 3, 4, 4, 4, 3])
    expect(QUIZ.length).toBe(meta.quizLen)
    expect(MISSIONS.map((m) => m.id)).toEqual([0, 1, 2, 3, 4, 5, 6])
  })
  it('has a well-formed quiz and guided steps', () => {
    for (const q of QUIZ) {
      expect(q.choices).toHaveLength(4)
      expect(q.answer).toBeGreaterThanOrEqual(0)
      expect(q.answer).toBeLessThan(4)
      expect(q.explain.length).toBeGreaterThan(10)
    }
    for (const m of MISSIONS) for (const st of m.steps) expect(st.title && st.why).toBeTruthy()
    for (const m of MISSIONS.slice(1)) for (const st of m.steps) expect(st.action).toBeDefined()
  })
})
