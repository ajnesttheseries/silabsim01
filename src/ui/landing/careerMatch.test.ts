import { describe, expect, it } from 'vitest'
import { CAREER_IDS, CAREER_QUESTIONS, rankCareers, scoreCareers } from './careerMatch'

const pickAll = (career: string) => CAREER_QUESTIONS.map((q) => q.choices.findIndex((c) => c.career === career))

describe('career quiz', () => {
  it('every question offers each of the 5 careers exactly once', () => {
    for (const q of CAREER_QUESTIONS) expect(q.choices.map((c) => c.career).sort()).toEqual([...CAREER_IDS].sort())
  })

  it('choice order is mixed, so no career is always in the same slot', () => {
    for (const c of CAREER_IDS) expect(new Set(pickAll(c)).size).toBeGreaterThan(1)
  })

  it('all answers for one career make it the clear winner', () => {
    for (const c of CAREER_IDS) {
      expect(scoreCareers(pickAll(c))[c]).toBe(5)
      expect(rankCareers(pickAll(c))[0]).toBe(c)
    }
  })

  it('a tie goes to the career chosen most recently', () => {
    const idx = (qi: number, career: string) => CAREER_QUESTIONS[qi].choices.findIndex((c) => c.career === career)
    const answers = [idx(0, 'av'), idx(1, 'av'), idx(2, 'twin'), idx(3, 'twin'), idx(4, 'aiot')]
    expect(rankCareers(answers).slice(0, 2)).toEqual(['twin', 'av'])
  })

  it('skipped questions are ignored', () => {
    const s = scoreCareers([null, null, null, null, null])
    expect(Object.values(s).every((v) => v === 0)).toBe(true)
    expect(rankCareers([null, null, null, null, null])).toHaveLength(5)
  })
})
