import { describe, expect, it } from 'vitest'
import { newKey, parseLine, signLine } from '../../link/protocol'
import { S3_META } from '../../registry'
import { MISSIONS, QUIZ } from './missions'
import { can, decide, fakeLine, floodLines, forgedLine, freshMemory, isLeastPrivilege, LEAST_PRIVILEGE, type GateSettings } from './security'
import { usePlat3 } from './state'

const OFF: GateSettings = { rateLimit: false, maxPerSec: 10, requireSig: false, replay: false, key: '' }
const run = (raw: string, s: GateSettings, mem = freshMemory(), src: 'device' | 'attacker' = 'device', now = 1000) => decide(raw, parseLine(raw)!, src, s, mem, now)
const state = (seq: number, temp = 30) => JSON.stringify({ t: 's', seq, temp })

describe('plat3 gate', () => {
  const key = newKey()
  const strict: GateSettings = { rateLimit: true, maxPerSec: 10, requireSig: true, replay: true, key }

  it('lets everything through while unprotected (so students first see the attack work)', async () => {
    expect((await run(fakeLine(1), OFF, freshMemory(), 'attacker')).ok).toBe(true)
  })

  it('accepts a genuine signed line and reports the signature as ok', async () => {
    const r = await run(await signLine(key, state(1)), strict)
    expect(r).toMatchObject({ ok: true, sig: 'ok', seq: 1 })
  })

  it('lets the broker\'s unsigned "board offline" notice through even with every shield on', async () => {
    const r = await run(JSON.stringify({ t: 'e', ev: 'off', v: 1 }), strict)
    expect(r).toMatchObject({ ok: true, sig: 'none' })
    // but an unsigned button event is still data and is still blocked
    expect((await run(JSON.stringify({ t: 'e', ev: 'btn', v: 1, seq: 5 }), strict)).ok).toBe(false)
  })

  it('rejects unsigned data when signatures are required', async () => {
    const r = await run(fakeLine(1), { ...OFF, requireSig: true, key }, freshMemory(), 'attacker')
    expect(r).toMatchObject({ ok: false, reason: 'unsigned' })
  })

  it('rejects a forged signature, and one made with another key', async () => {
    expect(await run(forgedLine(1), { ...OFF, requireSig: true, key }, freshMemory(), 'attacker')).toMatchObject({ ok: false, reason: 'badsig' })
    const other = await signLine(newKey(), state(1))
    expect(await run(other, { ...OFF, requireSig: true, key })).toMatchObject({ ok: false, reason: 'badsig' })
  })

  it('rejects a replayed seq, but only once replay protection is on', async () => {
    const line = await signLine(key, state(5))
    const mem = freshMemory()
    expect((await run(line, { ...OFF, requireSig: true, key }, mem)).ok).toBe(true)
    // a valid signature alone does not stop a replay
    expect((await run(line, { ...OFF, requireSig: true, key }, mem, 'attacker')).ok).toBe(true)
    expect(await run(line, strict, mem, 'attacker')).toMatchObject({ ok: false, reason: 'replay' })
    // the board's next, newer message still gets in
    expect((await run(await signLine(key, state(6)), strict, mem)).ok).toBe(true)
    // a board that restarts says hello and counts from 1 again
    await run('{"t":"h","fw":"x","id":"A","caps":[]}', strict, mem)
    expect((await run(await signLine(key, state(1)), strict, mem)).ok).toBe(true)
  })

  it('rate-limits a flood per sender, and the real board keeps working', async () => {
    const mem = freshMemory()
    const s = { ...OFF, rateLimit: true }
    const rs = await Promise.all(floodLines(50, 1).map((l) => run(l, s, mem, 'attacker', 5000)))
    expect(rs.filter((r) => r.ok)).toHaveLength(10)
    expect(rs.filter((r) => r.reason === 'rate')).toHaveLength(40)
    expect((await run(state(100), s, mem, 'device', 5000)).ok).toBe(true)
    // a second later the window has moved on
    expect((await run(state(101), s, mem, 'attacker', 6200)).ok).toBe(true)
  })

  it('checks the rate limit before the (expensive) signature', async () => {
    const mem = freshMemory()
    const s = { ...OFF, rateLimit: true, maxPerSec: 1, requireSig: true, key }
    await run(fakeLine(1), s, mem, 'attacker')
    expect(await run(fakeLine(2), s, mem, 'attacker')).toMatchObject({ ok: false, reason: 'rate', sig: 'none' })
  })
})

describe('plat3 access control', () => {
  it('gives each role only its permissions', () => {
    expect(can('viewer', 'view')).toBe(true)
    expect(can('viewer', 'command')).toBe(false)
    expect(can('operator', 'command')).toBe(true)
    expect(can('operator', 'settings')).toBe(false)
    expect(can('admin', 'settings')).toBe(true)
    expect(isLeastPrivilege(LEAST_PRIVILEGE)).toBe(true)
    expect(isLeastPrivilege({ student: 'admin', teacher: 'admin', admin: 'admin' })).toBe(false)
  })

  it('denies a viewer command and audits it; settings need an admin', () => {
    const lab = usePlat3.getState()
    lab.reset()
    lab.leastPrivilege()
    expect(usePlat3.getState().done).toContain('roles')
    expect(usePlat3.getState().command({ t: 'c', relay: 1 }, 'student')).toBe(false)
    expect(usePlat3.getState().done).toContain('viewerDenied')
    expect(usePlat3.getState().audit.at(-1)).toMatchObject({ ok: false })
    usePlat3.getState().actAs('teacher')
    usePlat3.getState().setShield('requireSig', true)
    expect(usePlat3.getState().requireSig).toBe(false)
    usePlat3.getState().actAs('admin')
    usePlat3.getState().setShield('requireSig', true)
    expect(usePlat3.getState().requireSig).toBe(true)
    usePlat3.getState().reset()
  })
})

describe('plat3 definition', () => {
  const meta = S3_META.find((m) => m.id === 'plat3')!
  it('matches the registry', () => {
    expect(MISSIONS.map((m) => m.minutes)).toEqual(meta.minutes)
    expect(MISSIONS.map((m) => m.minutes)).toEqual([1, 3, 3, 4, 4, 4, 3])
    expect(QUIZ.length).toBe(meta.quizLen)
    expect(MISSIONS.map((m) => m.id)).toEqual([0, 1, 2, 3, 4, 5, 6])
  })

  it('has a well-formed quiz and a guide button on every step', () => {
    for (const q of QUIZ) {
      expect(q.choices).toHaveLength(4)
      expect(q.answer).toBeGreaterThanOrEqual(0)
      expect(q.answer).toBeLessThan(4)
      expect(q.explain.length).toBeGreaterThan(0)
    }
    expect(new Set(QUIZ.map((q) => q.id)).size).toBe(QUIZ.length)
    for (const m of MISSIONS.slice(1))
      for (const s of m.steps) {
        expect(s.title && s.why).toBeTruthy()
        expect(s.action).toBeDefined()
      }
    expect(MISSIONS[6].steps).toHaveLength(1)
    expect(MISSIONS[6].steps[0].panel).toBe('mission')
  })
})
