import { describe, expect, it } from 'vitest'
import { DEFAULT_STATE } from '../../link/protocol'
import { S3_META } from '../../registry'
import { ruleMet, type Rule } from './state'

import { MISSIONS, QUIZ } from './missions'

describe('AIoT stage 3', () => {
  it('matches the registry (minutes, quiz size, mission ids)', () => {
    const meta = S3_META.find((m) => m.id === 'aiot3')!
    expect(MISSIONS.map((m) => m.minutes)).toEqual(meta.minutes)
    expect(QUIZ.length).toBe(meta.quizLen)
    expect(MISSIONS.map((m) => m.id)).toEqual([0, 1, 2, 3, 4, 5, 6])
  })

  it('every step except the intro and quiz has a one-tap action', () => {
    for (const m of MISSIONS.slice(1, -1)) for (const s of m.steps) expect(s.action, `${m.id}/${s.id}`).toBeDefined()
  })

  it('rules compare the reported value with the threshold', () => {
    const hot: Rule = { id: 'a', sensor: 'temp', op: '>', value: 30, action: 'fan', alert: false, on: true }
    const dark: Rule = { id: 'b', sensor: 'light', op: '<', value: 1500, action: 'led', alert: false, on: true }
    expect(ruleMet(hot, { ...DEFAULT_STATE, temp: 31 })).toBe(true)
    expect(ruleMet(hot, { ...DEFAULT_STATE, temp: 29 })).toBe(false)
    expect(ruleMet(hot, { ...DEFAULT_STATE, temp: null })).toBe(false) // no reading = no action
    expect(ruleMet(dark, { ...DEFAULT_STATE, light: 900 })).toBe(true)
  })
})
