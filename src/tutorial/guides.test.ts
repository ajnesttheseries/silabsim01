/** The tutorials must describe the labs as they really are: same missions, same time, every stage covered. */
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { AV_MISSIONS } from '../av/engine/missions'
import { BOOTH_MISSIONS } from '../booth/engine/missions'
import { CLIPS_MISSIONS } from '../clips/engine/missions'
import { MISSIONS as AIOT1 } from '../engine/missions'
import { INT_MISSIONS } from '../integrator/engine/missions'
import { PLAT_MISSIONS } from '../platform/engine/missions'
import { SCAN_MISSIONS } from '../scan/engine/missions'
import { MISSIONS as AIOT3 } from '../stage3/labs/aiot3/missions'
import { MISSIONS as AV3 } from '../stage3/labs/av3/missions'
import { MISSIONS as INT3 } from '../stage3/labs/int3/missions'
import { MISSIONS as PLAT3 } from '../stage3/labs/plat3/missions'
import { MISSIONS as TWIN3 } from '../stage3/labs/twin3/missions'
import { STREAM_MISSIONS } from '../stream/engine/missions'
import { TWIN_MISSIONS } from '../twin/engine/missions'
import { VOICE_MISSIONS } from '../voice/engine/missions'
import { S3_META } from '../stage3/registry'
import { CAREER_ORDER, GUIDES, LAB_SCREEN, SITE_GUIDE, type GuideId } from './guides'

const s3min = (id: string) => S3_META.find((m) => m.id === id)!.minutes
const sum = (ms: Array<{ minutes: number }>) => ms.reduce((a, m) => a + m.minutes, 0)
const REAL: Record<GuideId, { count: number; minutes: number }> = {
  aiot1: { count: AIOT1.length, minutes: sum(AIOT1) },
  aiot2: { count: VOICE_MISSIONS.length, minutes: sum(VOICE_MISSIONS) },
  aiot3: { count: AIOT3.length, minutes: s3min('aiot3').reduce((a, b) => a + b, 0) },
  av1: { count: AV_MISSIONS.length, minutes: sum(AV_MISSIONS) },
  av2: { count: STREAM_MISSIONS.length, minutes: sum(STREAM_MISSIONS) },
  av3: { count: AV3.length, minutes: s3min('av3').reduce((a, b) => a + b, 0) },
  twin1: { count: TWIN_MISSIONS.length, minutes: sum(TWIN_MISSIONS) },
  twin2: { count: SCAN_MISSIONS.length, minutes: sum(SCAN_MISSIONS) },
  twin3: { count: TWIN3.length, minutes: s3min('twin3').reduce((a, b) => a + b, 0) },
  int1: { count: INT_MISSIONS.length, minutes: sum(INT_MISSIONS) },
  int2: { count: BOOTH_MISSIONS.length, minutes: sum(BOOTH_MISSIONS) },
  int3: { count: INT3.length, minutes: s3min('int3').reduce((a, b) => a + b, 0) },
  plat1: { count: PLAT_MISSIONS.length, minutes: sum(PLAT_MISSIONS) },
  plat2: { count: CLIPS_MISSIONS.length, minutes: sum(CLIPS_MISSIONS) },
  plat3: { count: PLAT3.length, minutes: s3min('plat3').reduce((a, b) => a + b, 0) },
}

describe('tutorial guides', () => {
  it('covers 5 careers × 3 stages, each with its own lab route', () => {
    expect(GUIDES).toHaveLength(15)
    for (const c of CAREER_ORDER) expect(GUIDES.filter((g) => g.career === c).map((g) => g.stage)).toEqual([1, 2, 3])
    expect(new Set(GUIDES.map((g) => g.route)).size).toBe(15)
  })

  it.each(GUIDES.map((g) => [g.id, g] as const))('%s lists every mission and the real playing time', (id, g) => {
    expect(g.missions).toHaveLength(REAL[id].count)
    expect(g.minutes).toBe(REAL[id].minutes)
  })

  it('every lab route in the app has a guide', () => {
    const app = readFileSync(new URL('../App.tsx', import.meta.url), 'utf8')
    const labRoutes = [...app.matchAll(/route === '([a-z0-9]+)' && <(\w+)/g)].filter(([, r, c]) => !/summary|landing|staff/.test(r) && !/Summary|Landing|Staff/.test(c)).map(([, r]) => r)
    expect(labRoutes.sort()).toEqual(GUIDES.map((g) => g.route).sort())
  })

  it('has Thai and English for every text', () => {
    const pairs = [
      ...GUIDES.flatMap((g) => [g.title, g.story, ...g.missions, ...g.tabs, ...g.tips]),
      ...LAB_SCREEN.flatMap((x) => [x.title, x.text]),
      ...SITE_GUIDE.flatMap((c) => [c.title, ...c.steps]),
    ]
    for (const [th, en] of pairs) {
      expect(th).toMatch(/[฀-๿]|^[\x20-\x7E·→–…]+$/)
      expect(en.length).toBeGreaterThan(1)
      // the only Thai allowed in English text is the language button's own label
      expect(en.replaceAll('ไทย', '')).not.toMatch(/[฀-๿]/)
    }
  })
})
