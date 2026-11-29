/** What the scene and screens show right now: a normal day, the Children's Day peak, or a replay of the whole day. */
import { clock, DATA_LOSS_AT, loadAt, NORMAL_RPS, PEAK_RPS, serversFor, type LoadState } from './engine/cloud'
import { REPLAY_MS, usePlat } from './store'

export interface PlatView extends LoadState {
  label: string
  rps: number
  running: number
  booting: number
  zoneDown: boolean
  /** replay progress 0–1, or null when not replaying */
  replay: number | null
}

export function platView(s: ReturnType<typeof usePlat.getState>, now: number): PlatView {
  const r = s.replayAt !== null && s.testResults ? (now - s.replayAt) / REPLAY_MS : null
  if (r !== null && r >= 0 && r < 1 && s.testResults) {
    const pts = s.testResults.pts
    const p = pts[Math.min(pts.length - 1, Math.floor(r * pts.length))]
    const event = p.zoneDown ? ' · ⚠️ โซน A ดับ!' : p.min >= DATA_LOSS_AT && p.min < DATA_LOSS_AT + 30 ? (s.cfg.backup ? ' · ลบข้อมูลผิด → กู้คืนแล้ว' : ' · ⚠️ ข้อมูลการจองหาย!') : p.min >= 12 * 60 + 30 && p.min < 13 * 60 + 30 ? ' · 📺 ข่าวทีวี คนแห่เข้า' : ''
    return { ...p, label: `วันเด็ก ${clock(p.min)}${event}`, replay: r }
  }
  const m = s.progress.current
  const peak = m >= 3
  const rps = peak ? PEAK_RPS : NORMAL_RPS
  const running = s.cfg.autoscale ? Math.min(s.cfg.asMax, Math.max(s.cfg.asMin, serversFor(s.cfg, rps, s.cfg.asTarget))) : s.cfg.servers
  return { ...loadAt(s.cfg, rps, running), label: peak ? 'ช่วงพีควันเด็ก' : 'วันปกติ', rps, running, booting: 0, zoneDown: false, replay: null }
}
