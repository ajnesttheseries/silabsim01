/** What the streamer room and the viewer preview show right now: live setup, or a replay of the one-hour live. */
import { DAYLIGHT, faceLight, faceOk, heardNoise, LIVE_EVENTS, musicWhileTalking, NOISE_LIMIT, QUALITY, ringLight, sentQuality, SLOW_MBPS, UPLOAD_MBPS, type LiveEvent, type Phase, type Quality } from './engine/stream'
import { REPLAY_MS, useStream } from './store'

/** which checkpoint decides each event of the live */
const EVENT_CHECK: Record<LiveEvent['kind'], string> = { light: 'light', noise: 'voice', music: 'voice', stand: 'frame', privacy: 'privacy', net: 'net' }

export interface StreamView {
  phase: Phase
  daylight: number
  ring: number
  face: number
  faceOk: boolean
  standing: boolean
  /** motorbike + keyboard noise heard by viewers (0–100) */
  noise: number
  noiseBad: boolean
  /** music level heard while talking */
  talkMusic: number
  quality: Quality
  buffering: boolean
  event: LiveEvent | null
  ok: boolean | null
  label: string
  /** chat messages from viewers, newest last */
  chat: string[]
}

const CHAT_OK: Record<LiveEvent['kind'], string> = {
  light: 'หน้าสว่างสวยมาก ✨',
  noise: 'เสียงชัดแจ๋ว ไม่ได้ยินรถเลย',
  music: 'ได้ยินชัดทุกคำ 👍',
  stand: 'ของน่ารักมาก โชว์ใกล้ ๆ อีก',
  privacy: 'ฉากหลังเบลอดูโปรมาก',
  net: 'ไม่ค้างเลย ลื่นมาก',
}
const CHAT_BAD: Record<LiveEvent['kind'], string> = {
  light: 'หน้ามืดมองไม่เห็นเลย 😢',
  noise: 'เสียงรถดังมาก ไม่ได้ยินอะไรเลย',
  music: 'เพลงกลบเสียงพูด ฟังไม่รู้เรื่อง',
  stand: 'อ้าว หายไปไหนแล้ว เห็นแต่เก้าอี้',
  privacy: 'เห็นชื่อโรงเรียนกับเลขที่บ้านด้วย 😳',
  net: 'ค้างอีกแล้ว หมุนติ้ว ๆ',
}

export function streamView(s: ReturnType<typeof useStream.getState>, now: number): StreamView {
  const c = s.cfg
  const r = s.replayAt !== null && s.testResults ? (now - s.replayAt) / REPLAY_MS : null
  if (r !== null && r >= 0 && r < 1 && s.testResults) {
    const i = Math.min(LIVE_EVENTS.length - 1, Math.floor(r * LIVE_EVENTS.length))
    const e = LIVE_EVENTS[i]
    const phase = e.phase
    const ok = s.testResults.checkpoints.find((x) => x.id === EVENT_CHECK[e.kind])?.pass ?? false
    const reacted = r * LIVE_EVENTS.length - i > 0.35
    const upload = e.kind === 'net' ? SLOW_MBPS : UPLOAD_MBPS
    const sent = sentQuality(c, upload)
    const face = faceLight(c, phase)
    const chat = LIVE_EVENTS.slice(0, i + (reacted ? 1 : 0)).map((x) => {
      const good = s.testResults!.checkpoints.find((k) => k.id === EVENT_CHECK[x.kind])?.pass
      return good ? CHAT_OK[x.kind] : CHAT_BAD[x.kind]
    })
    return {
      phase,
      daylight: DAYLIGHT[phase],
      ring: ringLight(c, phase),
      face,
      faceOk: faceOk(face),
      standing: e.kind === 'stand',
      noise: e.kind === 'noise' ? heardNoise(c, 70) : heardNoise(c, 30),
      noiseBad: e.kind === 'noise' && heardNoise(c, 70) >= NOISE_LIMIT,
      talkMusic: musicWhileTalking(c),
      quality: sent.q,
      buffering: sent.buffering,
      event: e,
      ok: reacted ? ok : null,
      label: `นาทีที่ ${e.min} · ${e.th}${reacted ? (ok ? ' ✓' : ' ✗') : ''}`,
      chat: chat.slice(-4),
    }
  }
  const phase = s.phase
  const face = faceLight(c, phase)
  const sent = sentQuality(c, UPLOAD_MBPS)
  return {
    phase,
    daylight: DAYLIGHT[phase],
    ring: ringLight(c, phase),
    face,
    faceOk: faceOk(face),
    standing: false,
    noise: heardNoise(c, 30),
    noiseBad: false,
    talkMusic: musicWhileTalking(c),
    quality: sent.q,
    buffering: sent.buffering,
    event: null,
    ok: null,
    label: `เตรียมไลฟ์ · ความสว่างหน้า ${Math.round(face)} ${faceOk(face) ? '✓' : '(ควร 55–80)'} · ภาพ ${QUALITY[sent.q].th}${sent.buffering ? ' ค้าง!' : ''}`,
    chat: [],
  }
}
