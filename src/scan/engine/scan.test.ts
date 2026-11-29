import { describe, expect, it } from 'vitest'
import { defaultScan, overlap, reconstruct, runShop, solutionScan, type ScanCfg } from './scan'
import { SCAN_MISSIONS, scanGuide, scanGuideSteps, scanObjectives, type ScanCtx } from './missions'

const sol = (p: Partial<ScanCfg> = {}): ScanCfg => ({ ...solutionScan(), ...p })
const cp = (c: ScanCfg, id: string) => runShop(c).checkpoints.find((x) => x.id === id)!

describe('photogrammetry model', () => {
  it('24 photos per ring overlap ~70%; 8 photos (45° apart) cannot be matched', () => {
    expect(overlap(sol())).toBeCloseTo(0.7)
    expect(reconstruct(sol()).lostPhotos).toBe(0)
    expect(reconstruct(sol({ photosPerRing: 8 })).lostPhotos).toBeGreaterThan(0)
  })
  it('missing rings leave holes where the camera never looked', () => {
    expect(reconstruct(sol({ rings: 2 })).holes.join()).toContain('ช่องใส่เท้า')
    expect(reconstruct(sol()).coverage).toBeCloseTo(1)
  })
  it('flash and sunlight bake glare and shadows into the colours; a cluttered table leaves junk', () => {
    expect(reconstruct(sol({ lighting: 'flash' })).textureIssue).toContain('สะท้อน')
    expect(reconstruct(sol({ lighting: 'sun' })).textureIssue).toContain('เงา')
    expect(reconstruct(sol({ backdrop: 'cluttered' })).junk).toBe(true)
  })
  it('the raw model is too heavy for a phone, the low one loses detail, medium + 2K fits', () => {
    expect(reconstruct(sol({ detail: 'raw' })).smoothOnPhone).toBe(false)
    expect(reconstruct(sol({ detail: 'low' })).detailKept).toBe(false)
    expect(reconstruct(sol({ texture: '4k' })).smoothOnPhone).toBe(false)
    const r = reconstruct(sol())
    expect(r.smoothOnPhone && r.detailKept).toBe(true)
  })
})

describe('online shop', () => {
  it('the reference scan passes 5/5; the default fails every check', () => {
    expect(runShop(sol()).checkpoints.filter((c) => !c.pass).map((c) => `${c.id}: ${c.note}`)).toEqual([])
    expect(runShop(defaultScan()).score).toBe(0)
  })
  it('without a scale marker the AR shoe is the size of a sofa', () => {
    expect(cp(sol({ scaleMarker: false }), 'ar').note).toContain('โซฟา')
  })
})

describe('missions and guide', () => {
  const ctx = (c: ScanCfg): ScanCtx => ({ tutorial: { seenIntro: true }, found: [], miniQuizCorrect: 0, cfg: c, testScore: null, finalDone: false })
  it('missions 2–4 pass with the guided settings', () => {
    let c = { ...defaultScan(), rings: 3, photosPerRing: 24 }
    expect(Object.values(scanObjectives(SCAN_MISSIONS[2], ctx(c))).every(Boolean)).toBe(true)
    c = { ...c, lighting: 'softbox', backdrop: 'plain' }
    expect(Object.values(scanObjectives(SCAN_MISSIONS[3], ctx(c))).every(Boolean)).toBe(true)
    c = { ...c, detail: 'medium', texture: '2k' }
    expect(Object.values(scanObjectives(SCAN_MISSIONS[4], ctx(c))).every(Boolean)).toBe(true)
  })
  it('the guide explains lost photos', () => {
    expect(scanGuide(2, ctx({ ...defaultScan(), rings: 3 })).note).toContain('ต่อไม่ติด')
  })
  it('every mission has guided steps', () => {
    for (const m of SCAN_MISSIONS) expect(scanGuideSteps(m.id).length).toBeGreaterThan(0)
  })
})
