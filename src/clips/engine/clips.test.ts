import { describe, expect, it } from 'vitest'
import { defaultClips, evaluate, runWeek, solutionClips, type ClipsCfg } from './clips'
import { CLIPS_MISSIONS, clipsGuide, clipsGuideSteps, clipsObjectives, type ClipsCtx } from './missions'

const sol = (p: Partial<ClipsCfg> = {}): ClipsCfg => ({ ...solutionClips(), ...p })
const cp = (c: ClipsCfg, id: string) => runWeek(c).checkpoints.find((x) => x.id === id)!

describe('platform AI', () => {
  it('a personal recommender with no usage data behaves like "latest"', () => {
    expect(evaluate(sol({ events: false })).minutes).toBe(evaluate(sol({ recommender: 'latest' })).minutes)
    expect(cp(sol({ events: false }), 'fan').note).toContain('ไม่ได้เก็บข้อมูล')
  })
  it('personal recommendations without diversity trap people in a filter bubble', () => {
    expect(evaluate(sol({ diversity: false })).bubble).toBe(true)
    expect(evaluate(sol()).bubble).toBe(false)
    expect(evaluate(sol()).minutes).toBeGreaterThanOrEqual(20)
  })
  it('new users leave unless they start with popular clips', () => {
    expect(cp(sol({ coldStart: false }), 'newbie').pass).toBe(false)
    expect(cp(sol(), 'newbie').pass).toBe(true)
  })
  it('AI moderation alone lets harmful clips through and removes good ones; with human review both drop', () => {
    expect(evaluate(sol({ humanReview: false }))).toMatchObject({ harmfulSeen: 10, wrongRemovals: 40 })
    expect(evaluate(sol({ moderation: false })).harmfulSeen).toBe(120)
    expect(cp(sol(), 'unsafe').pass).toBe(true)
  })
  it('the team needs a dashboard, and must not see names or phone numbers', () => {
    expect(cp(sol({ dashboard: false }), 'team').note).toContain('แดชบอร์ด')
    expect(cp(sol({ anonymize: false }), 'team').note).toContain('เบอร์โทร')
  })
})

describe('exam week', () => {
  it('the reference app passes 5/5; the starting app passes at most 1', () => {
    expect(runWeek(sol()).checkpoints.filter((c) => !c.pass).map((c) => `${c.id}: ${c.note}`)).toEqual([])
    expect(runWeek(defaultClips()).score).toBeLessThanOrEqual(1)
  })
})

describe('missions and guide', () => {
  const ctx = (c: ClipsCfg): ClipsCtx => ({ tutorial: { seenIntro: true }, found: [], miniQuizCorrect: 0, cfg: c, testScore: null, finalDone: false })
  it('missions 2–4 pass with the guided settings', () => {
    let c = { ...defaultClips(), events: true, anonymize: true, dashboard: true }
    expect(Object.values(clipsObjectives(CLIPS_MISSIONS[2], ctx(c))).every(Boolean)).toBe(true)
    c = { ...c, recommender: 'personal', diversity: true }
    expect(Object.values(clipsObjectives(CLIPS_MISSIONS[3], ctx(c))).every(Boolean)).toBe(true)
    c = { ...c, moderation: true, humanReview: true }
    expect(Object.values(clipsObjectives(CLIPS_MISSIONS[4], ctx(c))).every(Boolean)).toBe(true)
  })
  it('the guide warns about the filter bubble', () => {
    expect(clipsGuide(3, ctx({ ...defaultClips(), events: true, recommender: 'personal' })).note).toContain('ฟองสบู่')
  })
  it('every mission has guided steps', () => {
    for (const m of CLIPS_MISSIONS) expect(clipsGuideSteps(m.id).length).toBeGreaterThan(0)
  })
})
