/**
 * AV stage 2 (Sensing & AI) — a streamer's room going live for an hour.
 * Sensors and AI keep the stream looking and sounding good on their own:
 * a light sensor drives the ring light, AI noise suppression and music ducking
 * clean the sound, AI framing follows the streamer, background blur protects
 * privacy, and adaptive quality survives a slow Wi-Fi.
 * A simple, explainable model — pure TypeScript so it can be unit-tested.
 */

export type Background = 'none' | 'blur' | 'virtual'
export type Quality = '480p' | '720p' | '1080p' | '4k'

export const QUALITY: Record<Quality, { th: string; mbps: number; sharp: boolean }> = {
  '480p': { th: '480p', mbps: 1.5, sharp: false },
  '720p': { th: '720p HD', mbps: 3, sharp: true },
  '1080p': { th: '1080p Full HD', mbps: 6, sharp: true },
  '4k': { th: '4K', mbps: 20, sharp: true },
}
export const QUALITIES: Quality[] = ['480p', '720p', '1080p', '4k']

/** a face looks good between these brightness levels (0–100) */
export const FACE_MIN = 55
export const FACE_MAX = 80
/** while talking, music above this level covers the voice */
export const TALK_MUSIC_MAX = 25
/** when not talking, music below this sounds like dead air */
export const IDLE_MUSIC_MIN = 40
/** noise level (dB-ish) at which viewers start to complain without AI noise suppression */
export const NOISE_LIMIT = 40
export const UPLOAD_MBPS = 8
export const SLOW_MBPS = 3

export interface StreamCfg {
  /** the light sensor sets the ring light automatically */
  autoLight: boolean
  /** ring light level when set by hand (0–100) */
  light: number
  /** AI noise suppression on the microphone */
  noiseAI: boolean
  /** lower the background music automatically while the streamer talks */
  ducking: boolean
  /** background music level (0–100) */
  music: number
  /** AI camera framing that follows the face */
  autoFrame: boolean
  background: Background
  quality: Quality
  /** lower the quality automatically when the internet slows down */
  adaptive: boolean
}

export const defaultStream = (): StreamCfg => ({ autoLight: false, light: 50, noiseAI: false, ducking: false, music: 60, autoFrame: false, background: 'none', quality: '4k', adaptive: false })
export const solutionStream = (): StreamCfg => ({ autoLight: true, light: 50, noiseAI: true, ducking: true, music: 60, autoFrame: true, background: 'blur', quality: '1080p', adaptive: true })

/* ---------------- light ---------------- */
export type Phase = 'sunny' | 'cloudy' | 'evening'
export const PHASES: Phase[] = ['sunny', 'cloudy', 'evening']
export const PHASE_TH: Record<Phase, string> = { sunny: 'บ่ายแดดจัด', cloudy: 'ฟ้าครึ้ม', evening: 'หัวค่ำ' }
/** daylight from the window (0–100) */
export const DAYLIGHT: Record<Phase, number> = { sunny: 80, cloudy: 40, evening: 10 }
const clamp = (x: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, x))
/** the ring light level actually used */
export const ringLight = (c: StreamCfg, phase: Phase) => (c.autoLight ? clamp((67 - DAYLIGHT[phase] * 0.5) / 0.6) : c.light)
export const faceLight = (c: StreamCfg, phase: Phase) => clamp(DAYLIGHT[phase] * 0.5 + ringLight(c, phase) * 0.6)
export const faceOk = (v: number) => v >= FACE_MIN && v <= FACE_MAX

/* ---------------- sound ---------------- */
export const musicWhileTalking = (c: StreamCfg) => (c.ducking ? Math.min(c.music, 20) : c.music)
/** noise heard by viewers (a fan all the time, keyboard while gaming, a motorbike outside) */
export const heardNoise = (c: StreamCfg, raw: number) => (c.noiseAI ? raw * 0.15 : raw)

/* ---------------- network ---------------- */
/** the quality actually sent at this upload speed */
export function sentQuality(c: StreamCfg, upload: number): { q: Quality; buffering: boolean } {
  if (!c.adaptive) return { q: c.quality, buffering: QUALITY[c.quality].mbps > upload * 0.8 }
  const top = QUALITIES.indexOf(c.quality)
  for (let i = top; i >= 0; i--) if (QUALITY[QUALITIES[i]].mbps <= upload * 0.8) return { q: QUALITIES[i], buffering: false }
  return { q: '480p', buffering: true }
}

/* ---------------- one hour live ---------------- */
export interface LiveEvent {
  id: string
  min: number
  th: string
  phase: Phase
  /** what the sensors/AI must handle */
  kind: 'light' | 'noise' | 'music' | 'stand' | 'privacy' | 'net'
}
export const LIVE_EVENTS: LiveEvent[] = [
  { id: 'sun', min: 0, th: 'เริ่มไลฟ์ตอนบ่าย แดดส่องเข้าหน้าต่าง', phase: 'sunny', kind: 'light' },
  { id: 'bike', min: 12, th: 'มอเตอร์ไซค์ผ่านหน้าบ้าน + เสียงคีย์บอร์ดตอนเล่นเกม', phase: 'sunny', kind: 'noise' },
  { id: 'talk', min: 22, th: 'คุยกับคนดูทับเพลงพื้นหลัง', phase: 'cloudy', kind: 'music' },
  { id: 'stand', min: 32, th: 'ลุกไปหยิบของมาโชว์', phase: 'cloudy', kind: 'stand' },
  { id: 'poster', min: 40, th: 'ป้ายชื่อโรงเรียนและเลขที่บ้านบนผนังเข้ากล้อง', phase: 'evening', kind: 'privacy' },
  { id: 'wifi', min: 50, th: 'แม่เปิดดูหนัง Wi-Fi ช้าลงเหลือ 3 Mbps', phase: 'evening', kind: 'net' },
]

export interface Checkpoint {
  id: string
  th: string
  pass: boolean
  note: string
}

export function runLive(c: StreamCfg) {
  const faces = PHASES.map((p) => faceLight(c, p))
  const lightOk = faces.every(faceOk)
  const worst = PHASES[faces.findIndex((f) => !faceOk(f))]
  const noiseOk = heardNoise(c, 70) < NOISE_LIMIT
  const talkOk = musicWhileTalking(c) <= TALK_MUSIC_MAX
  const idleOk = c.music >= IDLE_MUSIC_MIN
  const eveningFace = faceLight(c, 'evening')
  const privacyOk = c.background === 'blur' || (c.background === 'virtual' && faceOk(eveningFace))
  const normal = sentQuality(c, UPLOAD_MBPS)
  const slow = sentQuality(c, SLOW_MBPS)
  const netOk = !normal.buffering && !slow.buffering && QUALITY[normal.q].sharp
  const checkpoints: Checkpoint[] = [
    {
      id: 'light',
      th: 'หน้าสว่างพอดีตลอดไลฟ์ ตั้งแต่บ่ายแดดจัดจนหัวค่ำ',
      pass: lightOk,
      note: lightOk ? `ความสว่างหน้า ${faces.map((f) => Math.round(f)).join(' → ')} อยู่ในช่วงพอดีทุกช่วง ✓` : `ช่วง${PHASE_TH[worst]} หน้า${faceLight(c, worst) < FACE_MIN ? 'มืด' : 'สว่างจ้า'}เกินไป (${Math.round(faceLight(c, worst))})${c.autoLight ? '' : ' ไฟตั้งค่าเดียวทั้งไลฟ์ แต่แสงจากหน้าต่างเปลี่ยนตลอด ลองให้เซนเซอร์แสงปรับเอง'}`,
    },
    {
      id: 'voice',
      th: 'เสียงพูดชัด แม้มอเตอร์ไซค์ผ่าน และพูดทับเพลง',
      pass: noiseOk && talkOk && idleOk,
      note: !noiseOk ? 'คนดูได้ยินเสียงมอเตอร์ไซค์กับคีย์บอร์ดดังกว่าเสียงพูด ลองเปิด AI ตัดเสียงรบกวน' : !talkOk ? `ตอนพูด เพลงดัง ${musicWhileTalking(c)} กลบเสียงพูด ลองเปิดลดเพลงอัตโนมัติตอนพูด` : !idleOk ? `เพลงเบาแค่ ${c.music} ตอนไม่พูดเงียบจนคนดูนึกว่าไลฟ์ค้าง` : 'AI ตัดเสียงรบกวน และลดเพลงเองตอนพูด ✓',
    },
    {
      id: 'frame',
      th: 'ลุกไปหยิบของมาโชว์ ยังอยู่กลางจอ',
      pass: c.autoFrame,
      note: c.autoFrame ? 'กล้อง AI หาหน้าแล้วซูม/เลื่อนตามให้อยู่กลางจอ ✓' : 'กล้องตั้งนิ่ง ลุกขึ้นแล้วเห็นแค่เก้าอี้ว่าง',
    },
    {
      id: 'privacy',
      th: 'ป้ายชื่อโรงเรียนและเลขที่บ้านบนผนังไม่หลุดออกไลฟ์',
      pass: privacyOk,
      note: privacyOk ? (c.background === 'blur' ? 'AI แยกตัวคนออกจากฉากหลัง แล้วเบลอฉากหลังไว้ ✓' : 'ฉากหลังเสมือนแทนห้องจริง และแสงพอให้ AI แยกขอบตัวได้ ✓') : c.background === 'virtual' ? 'ตอนค่ำหน้ามืด AI แยกขอบตัวไม่ออก ฉากจริงโผล่ให้เห็นแวบ ๆ' : 'คนดูอ่านชื่อโรงเรียนและเลขที่บ้านได้ ข้อมูลส่วนตัวรั่ว',
    },
    {
      id: 'net',
      th: 'Wi-Fi ช้าลงช่วงท้าย ไลฟ์ไม่ค้าง และช่วงปกติภาพยังชัด (720p ขึ้นไป)',
      pass: netOk,
      note: netOk ? `ปกติส่ง ${QUALITY[normal.q].th} พอเน็ตช้าลดเหลือ ${QUALITY[slow.q].th} อัตโนมัติ ไม่ค้าง ✓` : normal.buffering ? `${QUALITY[c.quality].th} ต้องใช้เน็ต ${QUALITY[c.quality].mbps} Mbps แต่บ้านส่งได้แค่ ${UPLOAD_MBPS} ภาพค้างตั้งแต่ต้น` : !QUALITY[normal.q].sharp ? 'ภาพ 480p ไม่ค้างก็จริงแต่แตกเป็นเม็ด' : `พอเน็ตเหลือ ${SLOW_MBPS} Mbps ภาพ ${QUALITY[c.quality].th} ค้างหมุนติ้ว ลองเปิดปรับคุณภาพอัตโนมัติ`,
    },
  ]
  return { checkpoints, score: checkpoints.filter((x) => x.pass).length, total: checkpoints.length }
}
