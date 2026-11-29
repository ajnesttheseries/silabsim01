import { describe, expect, it } from 'vitest'
import { aiSees, CUSTOMERS, defaultBooth, runSaturday, solutionBooth, type BoothCfg } from './booth'
import { BOOTH_MISSIONS, boothGuide, boothGuideSteps, boothObjectives, type BoothCtx } from './missions'

const sol = (p: Partial<BoothCfg> = {}): BoothCfg => ({ ...solutionBooth(), ...p })
const cp = (c: BoothCfg, id: string) => runSaturday(c).checkpoints.find((x) => x.id === id)!
const group = CUSTOMERS.find((c) => c.id === 'group')!

describe('integrating the AI', () => {
  it('the AI finding 4 faces is not enough: the result must choose the frame', () => {
    expect(aiSees(sol({ autoLayout: false }), group)).toMatchObject({ found: 4, everyoneInFrame: false })
    expect(aiSees(sol(), group)).toMatchObject({ found: 4, layout: 'wide', everyoneInFrame: true })
    expect(cp(sol({ autoLayout: false }), 'group').note).toContain('ไม่ได้เอาจำนวนคน')
  })
  it('smiles without a synced flash give dark, blurry photos', () => {
    expect(cp(sol({ flashSync: false }), 'smile').note).toContain('แฟลช')
    expect(cp(sol({ smileShutter: false }), 'smile').pass).toBe(false)
  })
  it('a masked child gets stuck without a fallback, and is confused without coaching', () => {
    expect(cp(sol({ fallback: false }), 'mask').note).toContain('ไม่ถ่าย')
    expect(cp(sol({ coach: false }), 'mask').pass).toBe(false)
    expect(aiSees(sol(), CUSTOMERS.find((c) => c.id === 'mask')!).found).toBe(0)
  })
  it('payment and privacy must be wired end to end', () => {
    expect(cp(sol({ payLink: false }), 'pay').pass).toBe(false)
    expect(cp(sol({ autoDelete: false }), 'privacy').note).toContain('PDPA')
  })
})

describe('Saturday at the mall', () => {
  it('the reference booth passes 5/5; the unconnected booth fails everything', () => {
    expect(runSaturday(sol()).checkpoints.filter((c) => !c.pass).map((c) => `${c.id}: ${c.note}`)).toEqual([])
    expect(runSaturday(defaultBooth()).score).toBe(0)
  })
})

describe('missions and guide', () => {
  const ctx = (c: BoothCfg): BoothCtx => ({ tutorial: { seenIntro: true }, found: [], miniQuizCorrect: 0, cfg: c, testScore: null, finalDone: false })
  it('missions 2–4 pass with the guided settings', () => {
    let c = { ...defaultBooth(), faceAI: true, autoLayout: true }
    expect(Object.values(boothObjectives(BOOTH_MISSIONS[2], ctx(c))).every(Boolean)).toBe(true)
    c = { ...c, smileShutter: true, flashSync: true }
    expect(Object.values(boothObjectives(BOOTH_MISSIONS[3], ctx(c))).every(Boolean)).toBe(true)
    c = { ...c, fallback: true, coach: true }
    expect(Object.values(boothObjectives(BOOTH_MISSIONS[4], ctx(c))).every(Boolean)).toBe(true)
  })
  it('the guide notices a smile shutter without face AI', () => {
    expect(boothGuide(3, ctx({ ...defaultBooth(), smileShutter: true })).note).toContain('AI หาหน้า')
  })
  it('every mission has guided steps', () => {
    for (const m of BOOTH_MISSIONS) expect(boothGuideSteps(m.id).length).toBeGreaterThan(0)
  })
})
