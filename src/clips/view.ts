/** What NOVA Clips shows right now: a typical feed, or a replay of exam week user by user. */
import { evaluate, PERSONAS, type ClipsCfg, type ClipsResult, type Persona } from './engine/clips'
import { REPLAY_MS, useClips } from './store'

export interface ClipCard {
  emoji: string
  th: string
  /** a harmful clip that slipped through */
  harmful?: boolean
}

export interface ClipsView {
  persona: Persona | null
  t: number
  feed: ClipCard[]
  /** the moderation gate is holding back a harmful clip right now */
  blocked: boolean
  result: ClipsResult
  ok: boolean | null
  label: string
}

const C = (emoji: string, th: string, harmful = false): ClipCard => ({ emoji, th, harmful })

/** The four clips a given user sees with the current settings. */
export function feedFor(c: ClipsCfg, persona: string): ClipCard[] {
  const r = evaluate(c)
  const personal = c.recommender === 'personal' && r.aiHasData
  switch (persona) {
    case 'fan':
      return personal ? [C('🐱', 'แมวกระโดด'), C('🐱', 'แมวง่วง'), C('🐶', 'หมาเต้น'), C('🐱', 'ลูกแมว')] : c.recommender === 'popular' ? [C('😂', 'มุกฮิต'), C('🎵', 'เพลงดัง'), C('🐱', 'แมวกระโดด'), C('⚽', 'บอล')] : [C('🍜', 'รีวิวก๋วยเตี๋ยว'), C('📈', 'ข่าวหุ้น'), C('🚗', 'รถใหม่'), C('🐱', 'แมว')]
    case 'newbie':
      return personal && !c.coldStart ? [C('🧪', 'ทดลองเคมี'), C('📉', 'กราฟเศรษฐกิจ'), C('🦠', 'จุลินทรีย์'), C('🧶', 'ถักไหมพรม')] : [C('😂', 'มุกฮิต'), C('🎵', 'เพลงดัง'), C('⚽', 'ไฮไลต์บอล'), C('🐱', 'แมวกระโดด')]
    case 'bubble':
      return personal && !c.diversity ? [C('🎮', 'เกม'), C('🎮', 'เกม'), C('🎮', 'เกม'), C('🎮', 'เกม')] : personal ? [C('🎮', 'เกมใหม่'), C('🎮', 'เทคนิคเกม'), C('🔭', 'ดาราศาสตร์'), C('🎨', 'วาดรูป')] : [C('🍜', 'อาหาร'), C('🎮', 'เกม'), C('🎵', 'เพลง'), C('📚', 'ติวสอบ')]
    case 'unsafe':
      return !c.moderation || !c.humanReview ? [C('🎵', 'เพลงดัง'), C('🔥', 'ท้าทำอันตราย!', !c.moderation || r.harmfulSeen > 0), C('😂', 'มุกฮิต'), C('📚', 'ติวสอบ')] : [C('🎵', 'เพลงดัง'), C('📚', 'ติวสอบ'), C('😂', 'มุกฮิต'), C('🐱', 'แมว')]
    default:
      return personal ? [C('🐱', 'แมว'), C('🎮', 'เกม'), C('📚', 'ติวสอบ'), C('🎵', 'เพลง')] : [C('🍜', 'รีวิวก๋วยเตี๋ยว'), C('📈', 'ข่าวหุ้น'), C('🚗', 'รถใหม่'), C('🐱', 'แมว')]
  }
}

export function clipsView(s: ReturnType<typeof useClips.getState>, now: number): ClipsView {
  const c = s.cfg
  const result = evaluate(c)
  const r = s.replayAt !== null && s.testResults ? (now - s.replayAt) / REPLAY_MS : null
  if (r !== null && r >= 0 && r < 1 && s.testResults) {
    const i = Math.min(PERSONAS.length - 1, Math.floor(r * PERSONAS.length))
    const persona = PERSONAS[i]
    const t = r * PERSONAS.length - i
    const cp = s.testResults.checkpoints.find((x) => x.id === persona.id)
    const reacted = t > 0.45
    return {
      persona,
      t,
      feed: feedFor(c, persona.id),
      blocked: persona.id === 'unsafe' && c.moderation && c.humanReview,
      result,
      ok: reacted && cp ? cp.pass : null,
      label: `${persona.icon} ${persona.th}${reacted && cp ? (cp.pass ? ' → ✓' : ' → ✗') : ''}`,
    }
  }
  return { persona: null, t: (now / 5000) % 1, feed: feedFor(c, 'any'), blocked: false, result, ok: null, label: `ฟีดตอนนี้: ${c.recommender === 'personal' && result.aiHasData ? 'AI แนะนำเฉพาะคน' : c.recommender === 'popular' ? 'คลิปยอดนิยม' : 'คลิปใหม่ล่าสุด (เหมือนกันทุกคน)'} · ดูเฉลี่ย ${result.minutes} นาที/วัน` }
}
