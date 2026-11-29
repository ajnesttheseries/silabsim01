/** What the bedroom scene shows right now: recording, training, idle, or a replay of the day. */
import { DAY_EVENTS, type Background, type DayEvent, type Speaker } from './engine/voice'
import { REPLAY_MS, TRAIN_MS, useVoice } from './store'

/** which checkpoint decides each event of the day */
const EVENT_CHECK: Record<string, string> = { kid: 'kid', adult: 'kid', elder: 'elder', tv: 'tv', party: 'party', offline: 'offline' }

export interface VoiceView {
  /** someone speaking (recording or in the replay) */
  speaker: Speaker | null
  /** a background sound playing */
  sound: Background | null
  lampOn: boolean
  /** replay: the event now, and whether it went right */
  event: DayEvent | null
  ok: boolean | null
  /** training progress 0–1, or null */
  training: number | null
  label: string
}

export function voiceView(s: ReturnType<typeof useVoice.getState>, now: number): VoiceView {
  const r = s.replayAt !== null && s.testResults ? (now - s.replayAt) / REPLAY_MS : null
  if (r !== null && r >= 0 && r < 1 && s.testResults) {
    const i = Math.min(DAY_EVENTS.length - 1, Math.floor(r * DAY_EVENTS.length))
    const e = DAY_EVENTS[i]
    const ok = s.testResults.checkpoints.find((c) => c.id === EVENT_CHECK[e.id])?.pass ?? false
    // within each event: first the voice/sound, then the lamp reacts
    const phase = r * DAY_EVENTS.length - i
    const reacted = phase > 0.45
    const lampOn = e.kind === 'cmd' ? reacted && ok : reacted && !ok && Math.floor(now / 250) % 2 === 0
    return {
      speaker: e.kind === 'cmd' ? e.who! : null,
      sound: e.kind === 'tv' ? 'tv' : e.noisy ? 'music' : null,
      lampOn,
      event: e,
      ok: reacted ? ok : null,
      training: null,
      label: `${e.time} · ${e.th}${reacted ? (e.kind === 'cmd' ? (ok ? ' → ไฟเปิด ✓' : ' → ไฟไม่เปิด ✗') : ok ? ' → ไฟไม่เปิดเอง ✓' : ' → ไฟเปิดเองมั่ว ✗') : ''}`,
    }
  }
  const t = s.trainingAt !== null ? (now - s.trainingAt) / TRAIN_MS : null
  if (t !== null && t >= 0 && t < 1) return { speaker: null, sound: null, lampOn: false, event: null, ok: null, training: t, label: `🧠 กำลังฝึก AI… ${Math.round(t * 100)}%` }
  const rec = s.recording && now - s.recording.at < 1600 ? s.recording.who : null
  const isSpeaker = (w: string): w is Speaker => w === 'kid' || w === 'adult' || w === 'elder'
  if (rec) return { speaker: isSpeaker(rec) ? rec : null, sound: isSpeaker(rec) ? null : rec, lampOn: false, event: null, ok: null, training: null, label: '🎙️ กำลังอัดเสียงตัวอย่าง…' }
  const ready = !!s.trained && s.cfg.deploy !== 'none'
  return { speaker: null, sound: null, lampOn: false, event: null, ok: null, training: null, label: ready ? 'โคมไฟพร้อมฟังคำสั่ง' : s.trained ? 'AI ฝึกแล้ว ยังไม่ได้ใส่ลงโคมไฟ' : 'AI ยังไม่ได้เรียนอะไรเลย' }
}
