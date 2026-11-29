import { describe, expect, it } from 'vitest'
import { intGuide, intGuideSteps, INT_MISSIONS, intObjectives, type IntCtx } from './missions'
import { canReport, defaultConfig, i2cReport, JOINTS, jointWithId, powerReport, runShowTest, solutionConfig, systemStatus, type SysConfig } from './system'

const sol = (p: Partial<SysConfig> = {}): SysConfig => ({ ...solutionConfig(), ...p })

describe('power', () => {
  it('right voltages and a 10 A fuse pass; wrong rails explain what happens', () => {
    expect(powerReport(sol()).allOk).toBe(true)
    const burnt = powerReport(sol({ rails: { servos: '12V', controller: '12V', camera: '5V' } }))
    expect(burnt.devs.find((d) => d.dev === 'controller')!.state).toBe('burnt')
    expect(powerReport(sol({ rails: { servos: '5V', controller: '5V', camera: '5V' } })).devs[0].state).toBe('weak')
    expect(powerReport(sol({ rails: { servos: '24V', controller: '5V', camera: '5V' } })).devs[0].state).toBe('over')
  })
  it('fuse must sit between the normal motor current (7.2 A) and the wire rating (12 A)', () => {
    expect(powerReport(sol({ fuse: 5 })).fuse.state).toBe('low')
    expect(powerReport(sol({ fuse: 20 })).fuse.state).toBe('high')
    expect(powerReport(sol({ fuse: 10 })).fuse.state).toBe('ok')
  })
})

describe('CAN bus', () => {
  it('terminators: both ends = 60 Ω ok; none, one, misplaced or too many fail', () => {
    const c = sol()
    const r = canReport(c, true, true)
    expect(r.term).toBe('ok')
    expect(r.ohms).toBe(60)
    expect(r.allOk).toBe(true)
    expect(canReport({ ...c, ctrlTerm: false }, true, true).term).toBe('one')
    expect(canReport({ ...c, ctrlTerm: false, nodes: { ...c.nodes, kneeL: { ...c.nodes.kneeL, term: false } } }, true, true).ohms).toBe(Infinity)
    const misplaced = canReport({ ...c, nodes: { ...c.nodes, kneeL: { ...c.nodes.kneeL, term: false }, hipR: { ...c.nodes.hipR, term: true } } }, true, true)
    expect(misplaced.term).toBe('misplaced')
    expect(misplaced.ohms).toBe(60) // the meter reads 60 Ω but the far end is still open
    expect(canReport({ ...c, nodes: { ...c.nodes, hipR: { ...c.nodes.hipR, term: true } } }, true, true).term).toBe('many')
  })
  it('factory defaults: every motor is ID 1 and the left knee runs at 250 kbps', () => {
    const d = defaultConfig()
    const r = canReport({ ...d, ctrlTerm: true, nodes: { ...d.nodes, kneeL: { ...d.nodes.kneeL, term: true } } }, true, true)
    expect(r.nodes.find((n) => n.joint === 'kneeL')!.state).toBe('speed')
    expect(r.nodes.filter((n) => n.state === 'conflict').length).toBe(5)
  })
  it('unique IDs in the wrong order still answer, but the wave command moves the wrong joint', () => {
    const c = sol()
    const swapped = { ...c, nodes: { ...c.nodes, shoulderR: { ...c.nodes.shoulderR, id: 5 }, kneeR: { ...c.nodes.kneeR, id: 1 } } }
    expect(canReport(swapped, true, true).nodes.every((n) => n.state === 'ok')).toBe(true)
    expect(jointWithId(swapped, 1)).toBe('kneeR')
    const t = runShowTest(swapped)
    expect(t.checkpoints.find((x) => x.id === 'hello')!.pass).toBe(false)
    expect(t.checkpoints.find((x) => x.id === 'hello')!.note).toContain('เข่าขวา')
  })
})

describe('I2C bus', () => {
  it('needs pull-ups, and the two identical IMUs collide until the jumper is set', () => {
    expect(i2cReport(sol({ pullup: false }), true).sensors.every((s) => s.state === 'float')).toBe(true)
    const clash = i2cReport(sol({ headJumper: false }), true)
    expect(clash.conflict).toBe(true)
    expect(clash.found).toEqual([0x48, 0x5a])
    expect(i2cReport(sol(), true).found.sort((a, b) => a - b)).toEqual([0x48, 0x5a, 0x68, 0x69])
    expect(i2cReport(sol(), false).allOk).toBe(false) // controller unpowered
  })
})

describe('show test', () => {
  it('the reference integration passes 4/4', () => {
    const r = runShowTest(sol())
    expect(r.checkpoints.filter((c) => !c.pass).map((c) => `${c.id}: ${c.note}`)).toEqual([])
    expect(r.score).toBe(4)
  })
  it('starting all motors at once browns out the 12 V rail', () => {
    const r = runShowTest(sol({ softStart: false }))
    expect(r.checkpoints[0].pass).toBe(false)
    expect(r.checkpoints[0].note).toContain('18 A')
  })
  it('only cutting the motor rail is a safe emergency stop', () => {
    expect(runShowTest(sol({ estop: 'main' })).checkpoints[2].pass).toBe(false)
    expect(runShowTest(sol({ estop: 'logicRail' })).checkpoints[2].pass).toBe(false)
    expect(runShowTest(sol({ estop: null })).checkpoints[2].pass).toBe(false)
  })
  it('the out-of-the-box robot fails everything', () => {
    expect(runShowTest(defaultConfig()).score).toBe(0)
  })
})

describe('missions and guide', () => {
  const ctx = (cfg: SysConfig, p: Partial<IntCtx> = {}): IntCtx => ({ tutorial: { seenIntro: true }, found: [], miniQuizCorrect: 0, cfg, st: systemStatus(cfg), testCheckpoints: [], testScore: null, finalDone: false, ...p })
  it('missions 2–4 pass with the reference setup and not with the defaults', () => {
    for (const id of [2, 3, 4]) {
      expect(Object.values(intObjectives(INT_MISSIONS[id], ctx(sol()))).every(Boolean)).toBe(true)
      expect(Object.values(intObjectives(INT_MISSIONS[id], ctx(defaultConfig()))).every(Boolean)).toBe(false)
    }
  })
  it('the CAN guide sets IDs in bus order, skipping ones already right, and warns about a burnt board', () => {
    const d = defaultConfig()
    const powered = { ...d, rails: solutionConfig().rails, fuse: 10 }
    expect(intGuide(3, ctx(powered)).current?.id).toBe('id-shoulderL') // shoulderR is already ID 1
    expect(intGuide(2, ctx({ ...d, rails: { servos: null, controller: '24V', camera: null } })).note).toContain('ไหม้')
  })
  it('every mission has guided steps and every joint gets its own ID step', () => {
    for (const m of INT_MISSIONS) expect(intGuideSteps(m.id).length).toBeGreaterThan(0)
    expect(intGuideSteps(3).filter((s) => s.kind === 'id').map((s) => s.joint)).toEqual(JOINTS)
  })
})
