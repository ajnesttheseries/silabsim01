import { describe, expect, it } from 'vitest'
import { defaultVoice, delivery, evaluate, runDay, snapshot, solutionVoice, staleModel, type VoiceCfg } from './voice'
import { VOICE_MISSIONS, voiceGuide, voiceGuideSteps, voiceObjectives, type VoiceCtx } from './missions'

const sol = (p: Partial<VoiceCfg> = {}): VoiceCfg => ({ ...solutionVoice(), ...p })
/** the data recorded by the end of mission 2 */
const m2 = (): VoiceCfg => ({ ...defaultVoice(), rec: { kid: 20, adult: 20, elder: 0 }, bg: { tv: 20, music: 0, chat: 20 }, model: 'small', epochs: 25 })

describe('training', () => {
  it('a small model trained 25 rounds on the mission-2 data scores 90%+ on its test set', () => {
    const m = evaluate(snapshot(m2()), 0.5)
    expect(m.testAcc).toBeGreaterThanOrEqual(0.9)
    expect(m.fitsBoard).toBe(true)
  })
  it('the tiny model is not accurate enough; the large one does not fit the board', () => {
    expect(evaluate(snapshot({ ...m2(), model: 'tiny' }), 0.5).testAcc).toBeLessThan(0.9)
    expect(evaluate(snapshot({ ...m2(), model: 'large' }), 0.5).fitsBoard).toBe(false)
  })
  it('too few rounds underfit; too many on little data overfit (99% on training data, worse on the test)', () => {
    expect(evaluate(snapshot({ ...m2(), epochs: 5 }), 0.5).fit).toBe('under')
    const over = evaluate(snapshot({ ...m2(), epochs: 60 }), 0.5)
    expect(over.fit).toBe('over')
    expect(over.trainAcc).toBeGreaterThan(0.98)
    expect(over.testAcc).toBeLessThan(0.9)
  })
  it('the test set looks great but grandma, never recorded, is barely heard', () => {
    const m = evaluate(snapshot(m2()), 0.5)
    expect(m.recall.elder).toBeLessThan(0.5)
  })
  it('changing the data after training marks the model as stale', () => {
    const c = m2()
    const t = snapshot(c)
    expect(staleModel(c, t)).toBe(false)
    expect(staleModel({ ...c, rec: { ...c.rec, elder: 20 } }, t)).toBe(true)
  })
})

describe('threshold and deployment', () => {
  it('a 0.8 threshold stops TV wake-ups once TV and music were recorded, without missing commands', () => {
    const c = { ...m2(), bg: { tv: 20, music: 20, chat: 20 } }
    expect(evaluate(snapshot(c), 0.5).falsePerHour.tv).toBeGreaterThan(1)
    const at8 = evaluate(snapshot(c), 0.8)
    expect(Math.max(at8.falsePerHour.tv, at8.falsePerHour.music)).toBeLessThanOrEqual(1)
    expect(at8.recall.kid).toBeGreaterThanOrEqual(0.9)
    // too strict: commands get missed
    expect(evaluate(snapshot(c), 0.95).recall.kid).toBeLessThan(0.9)
  })
  it('edge runs fast and offline; cloud is slow, needs the internet and sends audio out', () => {
    const t = snapshot(sol())
    expect(delivery(t, 'edge', true)).toMatchObject({ works: true, private: true })
    expect(delivery(t, 'cloud').ms).toBeGreaterThan(200)
    expect(delivery(t, 'cloud', true).works).toBe(false)
    expect(delivery(snapshot(sol({ model: 'large' })), 'edge').works).toBe(false)
  })
})

describe('one day in the bedroom', () => {
  it('the reference lamp passes 5/5', () => {
    const r = runDay(sol(), snapshot(sol()))
    expect(r.checkpoints.filter((c) => !c.pass).map((c) => `${c.id}: ${c.note}`)).toEqual([])
  })
  it('each missing piece fails its own checkpoint', () => {
    const fail = (p: Partial<VoiceCfg>, id: string) => {
      const c = sol(p)
      return runDay(c, snapshot(c)).checkpoints.find((x) => x.id === id)!.pass
    }
    expect(fail({ rec: { kid: 20, adult: 20, elder: 0 } }, 'elder')).toBe(false)
    expect(fail({ noiseAug: false }, 'party')).toBe(false)
    expect(fail({ deploy: 'cloud' }, 'offline')).toBe(false)
    expect(fail({ threshold: 0.5 }, 'tv')).toBe(false)
    expect(fail({ threshold: 0.95 }, 'kid')).toBe(false)
  })
  it('nothing works before training', () => {
    expect(runDay(defaultVoice(), null).score).toBe(0)
  })
})

describe('missions and guide', () => {
  const ctx = (c: VoiceCfg, p: Partial<VoiceCtx> = {}): VoiceCtx => ({ tutorial: { seenIntro: true }, found: [], miniQuizCorrect: 0, cfg: c, trained: snapshot(c), testScore: null, finalDone: false, ...p })
  it('missions 2–4 pass with the guided settings', () => {
    expect(Object.values(voiceObjectives(VOICE_MISSIONS[2], ctx(m2(), { trained: null }))).every(Boolean)).toBe(true)
    expect(Object.values(voiceObjectives(VOICE_MISSIONS[3], ctx(m2()))).every(Boolean)).toBe(true)
    const c4 = { ...m2(), bg: { tv: 20, music: 20, chat: 20 }, threshold: 0.8 }
    expect(Object.values(voiceObjectives(VOICE_MISSIONS[4], ctx(c4))).every(Boolean)).toBe(true)
  })
  it('the guide warns about overfitting', () => {
    expect(voiceGuide(3, ctx({ ...m2(), epochs: 60 })).note).toContain('Overfitting')
  })
  it('every mission has guided steps', () => {
    for (const m of VOICE_MISSIONS) expect(voiceGuideSteps(m.id).length).toBeGreaterThan(0)
  })
})
