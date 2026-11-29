import { describe, expect, it } from 'vitest'
import { defaultCloud, loadAt, NORMAL_RPS, PEAK_RPS, runDayTest, serversFor, solutionCloud, trafficAt, type CloudCfg } from './cloud'
import { platGuide, platGuideSteps, PLAT_MISSIONS, platObjectives, type PlatCtx } from './missions'

const sol = (p: Partial<CloudCfg> = {}): CloudCfg => ({ ...solutionCloud(), ...p })

describe('capacity model', () => {
  it('the app is offline until the domain and database are connected', () => {
    expect(loadAt(defaultCloud(), NORMAL_RPS, 1).online).toBe(false)
    expect(loadAt({ ...defaultCloud(), dns: true }, NORMAL_RPS, 1).offline).toContain('ฐานข้อมูล')
    const up = loadAt({ ...defaultCloud(), dns: true, dbLinked: true }, NORMAL_RPS, 1)
    expect(up.online).toBe(true)
    expect(up.errors).toBe(0)
  })
  it('without a load balancer extra servers get no traffic', () => {
    const base = { ...defaultCloud(), dns: true, dbLinked: true, servers: 8 }
    expect(loadAt(base, PEAK_RPS, 8).serving).toBe(1)
    expect(loadAt({ ...base, lb: true }, PEAK_RPS, 8).serverLoad).toBeCloseTo(0.75)
  })
  it('the database is the next bottleneck; the cache fixes it and the CDN cuts server work', () => {
    const scaled = { ...defaultCloud(), dns: true, dbLinked: true, lb: true, servers: 8 }
    expect(loadAt(scaled, PEAK_RPS, 8).dbLoad).toBeCloseTo(2.5)
    expect(loadAt(scaled, PEAK_RPS, 8).errors).toBeGreaterThan(0.5)
    const smart = { ...scaled, cache: true, cdn: true, servers: 5 }
    const r = loadAt(smart, PEAK_RPS, 5)
    expect(r.dbLoad).toBeCloseTo(0.3)
    expect(r.serverLoad).toBeCloseTo(0.72)
    expect(r.errors).toBe(0)
    expect(serversFor({ cdn: false }, PEAK_RPS, 0.75)).toBe(8)
    expect(serversFor({ cdn: true }, PEAK_RPS, 0.75)).toBe(5)
  })
  it('the day has a noon peak of 3,000 requests per second', () => {
    expect(trafficAt(13 * 60)).toBe(3000)
    expect(trafficAt(9 * 60)).toBe(200)
  })
})

describe("Children's Day test", () => {
  it('the reference platform passes 4/4 within budget', () => {
    const r = runDayTest(sol())
    expect(r.checkpoints.filter((c) => !c.pass).map((c) => `${c.id}: ${c.note}`)).toEqual([])
    expect(r.cost).toBeLessThanOrEqual(1600)
  })
  it('fixed servers handle the day but blow the budget', () => {
    const r = runDayTest(sol({ autoscale: false, servers: 5 }))
    expect(r.checkpoints.find((c) => c.id === 'peak')!.pass).toBe(true)
    expect(r.checkpoints.find((c) => c.id === 'cost')!.pass).toBe(false)
  })
  it('autoscaling too late (90% target) or capped too low cannot catch the noon spike', () => {
    expect(runDayTest(sol({ asTarget: 0.9 })).checkpoints[0].pass).toBe(false)
    expect(runDayTest(sol({ asMax: 3 })).checkpoints[0].pass).toBe(false)
  })
  it('one zone means a full outage; no cache chokes the database; no backup loses the bookings', () => {
    expect(runDayTest(sol({ zones: 1 })).checkpoints[1].pass).toBe(false)
    const noCache = runDayTest(sol({ cache: false })).checkpoints[0]
    expect(noCache.pass).toBe(false)
    expect(noCache.note).toContain('ฐานข้อมูล')
    expect(runDayTest(sol({ backup: false })).checkpoints[3].pass).toBe(false)
  })
  it('the out-of-the-box platform fails the day', () => {
    expect(runDayTest(defaultCloud()).score).toBeLessThanOrEqual(1)
  })
})

describe('missions and guide', () => {
  const ctx = (cfg: CloudCfg, p: Partial<PlatCtx> = {}): PlatCtx => ({
    tutorial: { seenIntro: true },
    found: [],
    miniQuizCorrect: 0,
    cfg,
    normal: loadAt(cfg, NORMAL_RPS, cfg.servers),
    peak: loadAt(cfg, PEAK_RPS, cfg.servers),
    testCheckpoints: [],
    testScore: null,
    finalDone: false,
    ...p,
  })
  it('missions 2–4 pass in order with the guided settings', () => {
    const m2 = { ...defaultCloud(), dns: true, dbLinked: true }
    expect(Object.values(platObjectives(PLAT_MISSIONS[2], ctx(m2))).every(Boolean)).toBe(true)
    const m3 = { ...m2, lb: true, servers: 8 }
    expect(Object.values(platObjectives(PLAT_MISSIONS[3], ctx(m3))).every(Boolean)).toBe(true)
    expect(Object.values(platObjectives(PLAT_MISSIONS[4], ctx(m3))).every(Boolean)).toBe(false)
    const m4 = { ...m3, cache: true, cdn: true, servers: 5 }
    expect(Object.values(platObjectives(PLAT_MISSIONS[4], ctx(m4))).every(Boolean)).toBe(true)
  })
  it('the guide warns when servers are added without a load balancer', () => {
    const g = platGuide(3, ctx({ ...defaultCloud(), dns: true, dbLinked: true, servers: 6 }))
    expect(g.current?.id).toBe('lb')
    expect(g.note).toContain('ตัวกระจายงาน')
  })
  it('every mission has guided steps; the challenge takes 4 steps', () => {
    for (const m of PLAT_MISSIONS) expect(platGuideSteps(m.id).length).toBeGreaterThan(0)
    expect(platGuideSteps(5)).toHaveLength(4)
  })
})
