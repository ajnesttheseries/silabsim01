/**
 * AIoT stage 2 (Edge AI) — a voice-command lamp: "เฮ้ไบต์ เปิดไฟ".
 * A simple, explainable model of keyword spotting (not a real neural network):
 * which voices were recorded, model size vs the board's memory, training length,
 * the confidence threshold, and running on the board (edge) vs in the cloud.
 * Pure TypeScript (no React/three) so it can be unit-tested.
 */

export type Speaker = 'kid' | 'adult' | 'elder'
export type Background = 'tv' | 'music' | 'chat'
export type ModelSize = 'tiny' | 'small' | 'large'
export type Deploy = 'none' | 'cloud' | 'edge'

export const SPEAKERS: Speaker[] = ['kid', 'adult', 'elder']
export const BACKGROUNDS: Background[] = ['tv', 'music', 'chat']
export const SPEAKER_TH: Record<Speaker, string> = { kid: 'น้อง (เด็ก)', adult: 'พ่อแม่ (ผู้ใหญ่)', elder: 'คุณยาย (ผู้สูงอายุ)' }
export const BACKGROUND_TH: Record<Background, string> = { tv: 'เสียงทีวี', music: 'เพลง', chat: 'คนคุยกันทั่วไป' }

/** clips per group that make a group "well covered" */
export const CLIPS_GOOD = 20
export const CLIPS_MAX = 40
/** memory available for the AI model on the lamp's board */
export const BOARD_KB = 512
export const MODELS: Record<ModelSize, { th: string; kb: number; base: number; ms: number }> = {
  tiny: { th: 'จิ๋ว', kb: 40, base: 0.82, ms: 25 },
  small: { th: 'เล็ก', kb: 180, base: 0.95, ms: 60 },
  large: { th: 'ใหญ่', kb: 2400, base: 0.98, ms: 300 },
}
export const CLOUD_MS = 700
/** a command must turn the lamp on within this time to feel instant */
export const FAST_MS = 200

export interface VoiceCfg {
  /** "เฮ้ไบต์ เปิดไฟ" clips recorded per speaker group */
  rec: Record<Speaker, number>
  /** "not the command" clips per kind of background sound */
  bg: Record<Background, number>
  /** mix room noise into the training clips (data augmentation) */
  noiseAug: boolean
  model: ModelSize
  epochs: number
  /** how sure the AI must be before switching the lamp (0.5–0.95) */
  threshold: number
  deploy: Deploy
}

export const defaultVoice = (): VoiceCfg => ({
  rec: { kid: 0, adult: 0, elder: 0 },
  bg: { tv: 0, music: 0, chat: 0 },
  noiseAug: false,
  model: 'large',
  epochs: 5,
  threshold: 0.5,
  deploy: 'none',
})

export const solutionVoice = (): VoiceCfg => ({
  rec: { kid: 20, adult: 20, elder: 20 },
  bg: { tv: 20, music: 20, chat: 20 },
  noiseAug: true,
  model: 'small',
  epochs: 25,
  threshold: 0.8,
  deploy: 'edge',
})

/** What the model learned from: a snapshot taken when "ฝึก AI" is pressed. */
export interface Trained {
  rec: Record<Speaker, number>
  bg: Record<Background, number>
  noiseAug: boolean
  model: ModelSize
  epochs: number
}

export const snapshot = (c: VoiceCfg): Trained => ({ rec: { ...c.rec }, bg: { ...c.bg }, noiseAug: c.noiseAug, model: c.model, epochs: c.epochs })
/** true when the data or settings changed after the last training run */
export const staleModel = (c: VoiceCfg, t: Trained | null) => !t || JSON.stringify(snapshot(c)) !== JSON.stringify(t)

const clamp = (x: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, x))
const cov = (n: number) => (n >= CLIPS_GOOD ? 1 : n <= 0 ? 0 : 0.6 + (0.4 * n) / CLIPS_GOOD)

export type Fit = 'under' | 'good' | 'over'
export function fitOf(t: Trained): Fit {
  const total = SPEAKERS.reduce((a, s) => a + t.rec[s], 0) + BACKGROUNDS.reduce((a, b) => a + t.bg[b], 0)
  if (t.epochs < 15) return 'under'
  if (t.epochs > 40 && total < 150) return 'over'
  return 'good'
}
const fitFactor = (f: Fit) => (f === 'good' ? 1 : f === 'under' ? 0.85 : 0.86)

/** chance the lamp hears a command from this speaker (quiet room, threshold 0.5) */
function rawRecall(t: Trained, s: Speaker) {
  const n = t.rec[s]
  // a voice the model never heard is recognised poorly
  return MODELS[t.model].base * fitFactor(fitOf(t)) * (n > 0 ? 0.85 + 0.15 * cov(n) : 0.45)
}
/** false wake-ups per hour while this sound plays (threshold 0.5) */
function rawFalse(t: Trained, b: Background) {
  const n = t.bg[b]
  const base = n >= CLIPS_GOOD ? 3 : n <= 0 ? 12 : 12 - (9 * n) / CLIPS_GOOD
  return base / fitFactor(fitOf(t))
}
/** a higher threshold means fewer false wake-ups but more missed commands */
export const recallAt = (raw: number, thr: number) => clamp(raw * (1 - Math.max(0, thr - 0.8) * 1.5))
export const falseAt = (raw: number, thr: number) => raw * Math.exp(-(thr - 0.5) * 6)

export interface Metrics {
  fit: Fit
  /** accuracy on clips held back from the recorded data */
  testAcc: number
  /** accuracy on the clips it trained on (overfitting: high here, lower on the test) */
  trainAcc: number
  recall: Record<Speaker, number>
  falsePerHour: Record<Background, number>
  /** recall in a noisy room (party) */
  noisyRecall: number
  fitsBoard: boolean
}

export function evaluate(t: Trained, thr: number): Metrics {
  const fit = fitOf(t)
  const recall = Object.fromEntries(SPEAKERS.map((s) => [s, recallAt(rawRecall(t, s), thr)])) as Record<Speaker, number>
  const falsePerHour = Object.fromEntries(BACKGROUNDS.map((b) => [b, falseAt(rawFalse(t, b), thr)])) as Record<Background, number>
  // the test set is split from the same groups that were recorded — it cannot reveal a missing group
  const parts = [...SPEAKERS.filter((s) => t.rec[s] > 0).map((s) => rawRecall(t, s)), ...BACKGROUNDS.filter((b) => t.bg[b] > 0).map((b) => clamp(1 - rawFalse(t, b) / 30))]
  const testAcc = parts.length ? parts.reduce((a, x) => a + x, 0) / parts.length : 0
  const trainAcc = !parts.length ? 0 : fit === 'over' ? 0.99 : Math.min(0.99, testAcc + 0.03)
  const noisyRecall = ((recall.kid + recall.adult) / 2) * (t.noiseAug ? 0.95 : 0.65)
  return { fit, testAcc, trainAcc, recall, falsePerHour, noisyRecall, fitsBoard: MODELS[t.model].kb <= BOARD_KB }
}

/** How a command travels to the lamp. */
export function delivery(t: Trained | null, deploy: Deploy, netDown = false) {
  if (!t || deploy === 'none') return { works: false, ms: 0, why: 'ยังไม่ได้ใส่ AI ลงในโคมไฟ' as string | null, private: true }
  if (deploy === 'edge') {
    if (MODELS[t.model].kb > BOARD_KB) return { works: false, ms: 0, why: `โมเดล${MODELS[t.model].th} ${MODELS[t.model].kb.toLocaleString()} KB ใหญ่เกินหน่วยความจำบอร์ด ${BOARD_KB} KB`, private: true }
    return { works: true, ms: MODELS[t.model].ms, why: null, private: true }
  }
  if (netDown) return { works: false, ms: 0, why: 'เน็ตล่ม เสียงส่งขึ้นคลาวด์ไม่ได้', private: false }
  return { works: true, ms: CLOUD_MS, why: null, private: false }
}

/* ---------------- one day in the bedroom ---------------- */
export type DayEventKind = 'cmd' | 'tv'
export interface DayEvent {
  id: string
  time: string
  kind: DayEventKind
  who?: Speaker
  noisy?: boolean
  netDown?: boolean
  th: string
}
export const DAY_EVENTS: DayEvent[] = [
  { id: 'kid', time: '07:00', kind: 'cmd', who: 'kid', th: 'น้องตื่นนอน สั่ง "เฮ้ไบต์ เปิดไฟ"' },
  { id: 'adult', time: '07:30', kind: 'cmd', who: 'adult', th: 'แม่เข้ามาปลุก สั่งเปิดไฟ' },
  { id: 'elder', time: '12:00', kind: 'cmd', who: 'elder', th: 'คุณยายมาเยี่ยม สั่งเปิดไฟ' },
  { id: 'tv', time: '18:00', kind: 'tv', th: 'เปิดทีวีและเพลงทั้งเย็น' },
  { id: 'party', time: '19:00', kind: 'cmd', who: 'kid', noisy: true, th: 'ปาร์ตี้วันเกิด เสียงดัง น้องสั่งเปิดไฟ' },
  { id: 'offline', time: '20:00', kind: 'cmd', who: 'adult', netDown: true, th: 'เน็ตล่ม พ่อสั่งเปิดไฟ' },
]

export interface Checkpoint {
  id: string
  th: string
  pass: boolean
  note: string
}

const pct = (x: number) => `${Math.round(x * 100)}%`

export function runDay(c: VoiceCfg, t: Trained | null) {
  const d = delivery(t, c.deploy)
  const off = delivery(t, c.deploy, true)
  if (!t) {
    const cps: Checkpoint[] = DAY_EVENTS.filter((e) => e.id !== 'adult').map((e) => ({ id: e.id, th: e.th, pass: false, note: 'ยังไม่ได้ฝึก AI' }))
    return { checkpoints: cps, score: 0, total: cps.length, metrics: null }
  }
  const m = evaluate(t, c.threshold)
  const worstFalse = Math.max(m.falsePerHour.tv, m.falsePerHour.music)
  const morning = Math.min(m.recall.kid, m.recall.adult)
  const checkpoints: Checkpoint[] = [
    {
      id: 'kid',
      th: 'เช้า: น้องและพ่อแม่สั่ง "เฮ้ไบต์ เปิดไฟ" ไฟเปิดแทบทุกครั้ง (90% ขึ้นไป)',
      pass: d.works && morning >= 0.9,
      note: !d.works ? d.why! : morning >= 0.9 ? `น้องได้ยิน ${pct(m.recall.kid)} · พ่อแม่ ${pct(m.recall.adult)} ✓` : `ได้ยินแค่ ${pct(morning)}${c.threshold > 0.85 ? ' ตั้งความมั่นใจสูงไป AI เลยไม่กล้าเปิด' : ' ข้อมูลเสียงหรือการฝึกยังไม่พอ'}`,
    },
    {
      id: 'elder',
      th: 'คุณยายมาเยี่ยม สั่งเปิดไฟได้ (85% ขึ้นไป)',
      pass: d.works && m.recall.elder >= 0.85,
      note: m.recall.elder >= 0.85 ? `ได้ยินคุณยาย ${pct(m.recall.elder)} ✓` : t.rec.elder === 0 ? `ได้ยินแค่ ${pct(m.recall.elder)} AI ไม่เคยได้ยินเสียงผู้สูงอายุเลย ต้องอัดเสียงคุณยายเพิ่ม` : `ได้ยินแค่ ${pct(m.recall.elder)}`,
    },
    {
      id: 'tv',
      th: 'เย็น: ทีวีและเพลงเปิดทั้งคืน ไฟต้องไม่เปิดเอง (ไม่เกิน 1 ครั้ง/ชั่วโมง)',
      pass: d.works && worstFalse <= 1,
      note: worstFalse <= 1 ? `ไฟเปิดเองแค่ ${worstFalse.toFixed(1)} ครั้ง/ชม. ✓` : `ไฟเปิดเอง ${worstFalse.toFixed(1)} ครั้ง/ชม.${t.bg.tv < CLIPS_GOOD || t.bg.music < CLIPS_GOOD ? ' AI ไม่รู้จักเสียงทีวี/เพลงพอ' : ' ลองตั้งความมั่นใจสูงขึ้น'}`,
    },
    {
      id: 'party',
      th: 'ปาร์ตี้วันเกิด เสียงดัง ยังสั่งได้ (80% ขึ้นไป)',
      pass: d.works && m.noisyRecall >= 0.8,
      note: m.noisyRecall >= 0.8 ? `ได้ยินในห้องเสียงดัง ${pct(m.noisyRecall)} ✓` : `ได้ยินในห้องเสียงดังแค่ ${pct(m.noisyRecall)}${t.noiseAug ? '' : ' ลองผสมเสียงรบกวนลงในข้อมูลฝึก'}`,
    },
    {
      id: 'offline',
      th: 'เน็ตล่ม 20:00 ยังสั่งได้ทันที (ไม่เกิน 0.2 วินาที) และเสียงในบ้านไม่ถูกส่งออกไป',
      pass: off.works && off.ms <= FAST_MS && off.private,
      note: off.works && off.private ? `AI ทำงานบนบอร์ดในโคมไฟ ตอบใน ${off.ms} ms ไม่ต้องใช้เน็ต ✓` : c.deploy === 'cloud' ? 'AI อยู่บนคลาวด์ เน็ตล่มก็สั่งไม่ได้ และเสียงในห้องนอนถูกส่งออกนอกบ้าน' : off.why ?? 'ยังไม่ได้ใส่ AI ลงในโคมไฟ',
    },
  ]
  return { checkpoints, score: checkpoints.filter((x) => x.pass).length, total: checkpoints.length, metrics: m }
}
