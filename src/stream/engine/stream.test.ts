import { describe, expect, it } from 'vitest'
import { defaultStream, faceLight, faceOk, PHASES, runLive, sentQuality, solutionStream, type StreamCfg } from './stream'
import { STREAM_MISSIONS, streamGuide, streamGuideSteps, streamObjectives, type StreamCtx } from './missions'

const sol = (p: Partial<StreamCfg> = {}): StreamCfg => ({ ...solutionStream(), ...p })
const cp = (c: StreamCfg, id: string) => runLive(c).checkpoints.find((x) => x.id === id)!

describe('sensing and AI', () => {
  it('a fixed ring light looks fine in the afternoon but too dark by evening; the light sensor keeps the face steady', () => {
    const fixed = defaultStream()
    expect(faceOk(faceLight(fixed, 'sunny'))).toBe(true)
    expect(faceOk(faceLight(fixed, 'evening'))).toBe(false)
    expect(PHASES.every((p) => faceOk(faceLight({ ...fixed, autoLight: true }, p)))).toBe(true)
  })
  it('turning the music down for good leaves dead air; ducking only lowers it while talking', () => {
    expect(cp(sol({ ducking: false }), 'voice').pass).toBe(false)
    expect(cp(sol({ ducking: false, music: 20 }), 'voice').note).toContain('เงียบ')
    expect(cp(sol(), 'voice').pass).toBe(true)
  })
  it('without AI noise suppression the motorbike drowns the voice', () => {
    expect(cp(sol({ noiseAI: false }), 'voice').note).toContain('มอเตอร์ไซค์')
  })
  it('a virtual background breaks up in the dark unless the light sensor keeps the face lit', () => {
    expect(cp(sol({ background: 'virtual' }), 'privacy').pass).toBe(true)
    expect(cp(sol({ background: 'virtual', autoLight: false }), 'privacy').pass).toBe(false)
    expect(cp(sol({ background: 'none' }), 'privacy').pass).toBe(false)
  })
  it('4K freezes on home Wi-Fi; adaptive quality steps down instead', () => {
    expect(sentQuality(sol({ quality: '4k', adaptive: false }), 8).buffering).toBe(true)
    expect(sentQuality(sol({ quality: '1080p', adaptive: false }), 3).buffering).toBe(true)
    expect(sentQuality(sol({ quality: '4k', adaptive: true }), 8)).toEqual({ q: '1080p', buffering: false })
    expect(sentQuality(sol({ quality: '4k', adaptive: true }), 3).buffering).toBe(false)
    expect(cp(sol({ quality: '480p' }), 'net').pass).toBe(false)
  })
})

describe('one hour live', () => {
  it('the reference setup passes 5/5 and the default fails everything', () => {
    expect(runLive(sol()).checkpoints.filter((c) => !c.pass).map((c) => `${c.id}: ${c.note}`)).toEqual([])
    expect(runLive({ ...sol(), quality: '4k' }).score).toBe(5)
    expect(runLive(defaultStream()).score).toBe(0)
  })
})

describe('missions and guide', () => {
  const ctx = (c: StreamCfg, p: Partial<StreamCtx> = {}): StreamCtx => ({ tutorial: { seenIntro: true }, found: [], miniQuizCorrect: 0, cfg: c, testScore: null, finalDone: false, ...p })
  it('missions 2–4 pass with the guided settings', () => {
    let c = { ...defaultStream(), autoLight: true }
    expect(Object.values(streamObjectives(STREAM_MISSIONS[2], ctx(c))).every(Boolean)).toBe(true)
    c = { ...c, noiseAI: true, ducking: true }
    expect(Object.values(streamObjectives(STREAM_MISSIONS[3], ctx(c))).every(Boolean)).toBe(true)
    c = { ...c, autoFrame: true, background: 'blur' }
    expect(Object.values(streamObjectives(STREAM_MISSIONS[4], ctx(c))).every(Boolean)).toBe(true)
  })
  it('the guide explains why the evening face is too dark', () => {
    expect(streamGuide(2, ctx(defaultStream())).note).toContain('ค่ำ')
  })
  it('every mission has guided steps', () => {
    for (const m of STREAM_MISSIONS) expect(streamGuideSteps(m.id).length).toBeGreaterThan(0)
  })
})
