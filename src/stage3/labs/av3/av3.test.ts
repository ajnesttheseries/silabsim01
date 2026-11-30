import { describe, expect, it } from 'vitest'
import { S3_META } from '../../registry'
import { MISSIONS, QUIZ } from './missions'
import { useAv3 } from './state'
import {
  calibrate,
  colourful,
  CUE_PRESETS,
  distinctColors,
  grid,
  judgeShow,
  luxAt,
  luxFrom,
  METER,
  metrics,
  mixColor,
  preRollFor,
  presetFixture,
  reportItems,
  reportReady,
  setAllPower,
  SPEC,
  spreadEvenly,
  STAGE,
  type Fixture,
} from './sim'

const presets = (n: number): Fixture[] => Array.from({ length: n }, (_, i) => ({ id: `f${i}`, ...presetFixture(i) }))
const one = (p: Partial<Fixture> = {}): Fixture => ({ id: 'a', x: 4, aimX: 4, aimY: 2, power: 100, color: '#ffffff', ...p })

describe('lighting model', () => {
  it('is brightest where the beam is aimed and falls off away from it', () => {
    const f = one()
    expect(luxFrom(f, 4, 2)).toBeGreaterThan(luxFrom(f, 5, 2))
    expect(luxFrom(f, 5, 2)).toBeGreaterThan(luxFrom(f, 7, 2))
    expect(luxFrom(f, 4, 2)).toBeGreaterThan(0)
  })
  it('scales with power and adds up across fixtures', () => {
    expect(luxFrom(one({ power: 200 }), 4, 2)).toBeCloseTo(2 * luxFrom(one({ power: 100 }), 4, 2))
    const a = one({ x: 3, aimX: 3 })
    const b = one({ x: 5, aimX: 5, id: 'b' })
    expect(luxAt([a, b], 4, 2)).toBeCloseTo(luxFrom(a, 4, 2) + luxFrom(b, 4, 2))
  })
  it('follows the inverse-square law on the beam axis', () => {
    // straight below a fixture aimed straight down: E = I / h² (h = 6 m), I = 100 W × 125 cd/W
    const near = one({ x: 4, aimX: 4, aimY: -1 })
    const e = luxFrom(near, 4, -1)
    expect(e).toBeCloseTo((100 * 125) / 36, 5)
  })
  it('samples the whole stage grid', () => {
    const g = grid(presets(3))
    expect(g).toHaveLength(STAGE.ny)
    expect(g[0]).toHaveLength(STAGE.nx)
  })
  it('an empty stage fails the spec', () => {
    const m = metrics([])
    expect(m.avg).toBe(0)
    expect(m.pass).toBe(false)
  })
})

describe('the guide actions reach the spec', () => {
  it('mission 1: three preset fixtures light the stage to at least 150 lux on average', () => {
    expect(metrics(presets(3)).avg).toBeGreaterThanOrEqual(150)
    expect(metrics(presets(3)).ok.uni).toBe(false)
  })
  it('mission 2: spreading fixes uniformity, 200 W fixes brightness, within the power budget', () => {
    const spread = spreadEvenly(presets(3))
    expect(metrics(spread).ok.uni).toBe(true)
    expect(metrics(spread).ok.avg).toBe(false)
    const full = setAllPower(spread, 200)
    const m = metrics(full)
    expect(m.avg).toBeGreaterThanOrEqual(SPEC.avg)
    expect(m.uni).toBeGreaterThanOrEqual(SPEC.uni)
    expect(m.power).toBeLessThanOrEqual(SPEC.power)
    expect(m.pass).toBe(true)
  })
  it('bunched fixtures at 200 W are bright but not even (so spreading matters)', () => {
    const m = metrics(setAllPower(presets(3), 200))
    expect(m.ok.avg).toBe(true)
    expect(m.ok.uni).toBe(false)
  })
  it('too many fixtures break the power budget', () => {
    expect(metrics(setAllPower(spreadEvenly(presets(4)), 200)).ok.power).toBe(false)
  })
  it('mission 5: the colourful look keeps the spec and uses 2+ colours, with a new mixed colour', () => {
    const base = setAllPower(spreadEvenly(presets(3)), 200)
    const look = colourful(base)
    expect(distinctColors(look)).toBeGreaterThanOrEqual(2)
    expect(metrics(look).pass).toBe(true)
    expect(mixColor(look)).not.toBe(mixColor(base))
  })
})

describe('colour mixing', () => {
  it('mixes by power and brightens to full', () => {
    expect(mixColor([one({ color: '#ff0000' }), one({ id: 'b', color: '#0000ff' })])).toBe('#ff00ff')
    expect(mixColor([one({ color: '#808080' })])).toBe('#ffffff')
    expect(mixColor([])).toBe('#000000')
    expect(mixColor(presets(3))).toMatch(/^#[0-9a-f]{6}$/)
  })
})

describe('calibration', () => {
  it('k = measured / predicted', () => {
    expect(calibrate(450, 600)).toBe(0.75)
    expect(calibrate(540, Math.round(luxAt(setAllPower(spreadEvenly(presets(3)), 200), METER.x, METER.y)))).toBeGreaterThan(0)
    expect(calibrate(100, 0)).toBeNull()
  })
})

describe('the show', () => {
  const run = (lat: Array<number | null>) => lat.map((l, i) => ({ id: `q${i}`, color: CUE_PRESETS[i % CUE_PRESETS.length].color, latency: l, ok: l !== null }))
  it('passes with 3 confirmed cues under 1 s (virtual board ≈ 0 ms, cloud ≈ 0.5 s)', () => {
    expect(judgeShow(run([0, 0, 0])).pass).toBe(true)
    const cloud = judgeShow(run([480, 520, 610]))
    expect(cloud.pass).toBe(true)
    expect(cloud.avg).toBe(537)
    expect(cloud.max).toBe(610)
  })
  it('fails with fewer than 3 confirmed cues or slow replies', () => {
    expect(judgeShow(run([10, 10])).pass).toBe(false)
    expect(judgeShow(run([10, null, 10])).pass).toBe(false)
    expect(judgeShow(run([1200, 1100, 1300])).pass).toBe(false)
  })
  it('pre-roll covers the worst round trip', () => {
    const r = judgeShow(run([480, 520, 610]))
    expect(preRollFor(r)).toBeGreaterThanOrEqual(610)
    expect(preRollFor(judgeShow(run([0, 0, 0])))).toBeGreaterThan(0)
    expect(preRollFor(null)).toBe(0)
  })
})

describe('hand-over report', () => {
  it('is ready only when everything is done', () => {
    const fx = colourful(setAllPower(spreadEvenly(presets(3)), 200))
    const show = judgeShow([0, 1, 2].map((i) => ({ id: `q${i}`, color: '#ffffff', latency: 300, ok: true })))
    const pre = preRollFor(show)
    expect(reportReady(reportItems(fx, 0.9, show.pass, pre, show.max))).toBe(true)
    expect(reportReady(reportItems(fx, null, show.pass, pre, show.max))).toBe(false)
    expect(reportReady(reportItems(fx, 0.9, false, pre, show.max))).toBe(false)
    expect(reportReady(reportItems(fx, 0.9, true, 100, show.max))).toBe(false)
    expect(reportReady(reportItems(presets(3), 0.9, true, pre, show.max))).toBe(false)
  })
})

describe('lab definition', () => {
  const meta = S3_META.find((m) => m.id === 'av3')!
  it('matches the registry', () => {
    expect(MISSIONS.map((m) => m.minutes)).toEqual(meta.minutes)
    expect(MISSIONS.map((m) => m.minutes)).toEqual([1, 3, 3, 4, 4, 4, 3])
    expect(QUIZ.length).toBe(meta.quizLen)
    expect(MISSIONS.map((m) => m.id)).toEqual([0, 1, 2, 3, 4, 5, 6])
  })
  it('intro and quiz missions', () => {
    expect(MISSIONS[0].steps).toHaveLength(1)
    expect(MISSIONS[6].steps).toHaveLength(1)
    expect(MISSIONS[6].steps[0].panel).toBe('mission')
  })
  it('every step has a title, a why and an action button', () => {
    for (const m of MISSIONS)
      for (const s of m.steps) {
        expect(s.title.length).toBeGreaterThan(0)
        expect(s.why.length).toBeGreaterThan(0)
        expect(s.action, `${m.id}:${s.id}`).toBeDefined()
      }
  })
  it('quiz: 5 questions × 4 choices with a valid answer and explanation', () => {
    expect(QUIZ).toHaveLength(5)
    for (const q of QUIZ) {
      expect(q.choices).toHaveLength(4)
      expect(q.answer).toBeGreaterThanOrEqual(0)
      expect(q.answer).toBeLessThan(4)
      expect(q.explain.length).toBeGreaterThan(0)
    }
    expect(new Set(QUIZ.map((q) => q.id)).size).toBe(5)
  })
})

describe('store actions (what the guide buttons call)', () => {
  it('finish missions 1, 2 and 5 design steps by pressing only the guide buttons', () => {
    const lab = useAv3.getState
    lab().reset()
    for (let i = 0; i < 3; i++) lab().addFixture()
    expect(lab().fixtures).toHaveLength(3)
    expect(metrics(lab().fixtures).avg).toBeGreaterThanOrEqual(150)
    expect(lab().evaluate()).toBe(false)
    lab().spread()
    lab().allPower(200)
    expect(lab().evaluate()).toBe(true)
    expect(lab().evalPass).toBe(true)
    lab().makeColourful()
    expect(metrics(lab().fixtures).pass).toBe(true)
    for (let i = 0; i < 3; i++) lab().addCue()
    expect(lab().cues).toHaveLength(3)
    expect(lab().submitReport()).toBe(false)
    lab().reset()
    expect(lab().fixtures).toHaveLength(0)
  })
})
