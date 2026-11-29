/** What the scene and screens show right now: a normal day, the Children's Day peak, a bot attack, or a replay of the whole day. */
import { clock, DATA_LOSS_AT, HACK_AT, loadAt, NORMAL_RPS, PEAK_RPS, serversFor, type LoadState } from './engine/cloud'
import { REPLAY_MS, usePlat } from './store'

export interface PlatView extends LoadState {
  label: string
  rps: number
  running: number
  booting: number
  zoneDown: boolean
  /** bots are attacking right now (blocked or not) */
  attack: boolean
  /** replay progress 0–1, or null when not replaying */
  replay: number | null
}

export function platView(s: ReturnType<typeof usePlat.getState>, now: number): PlatView {
  const r = s.replayAt !== null && s.testResults ? (now - s.replayAt) / REPLAY_MS : null
  if (r !== null && r >= 0 && r < 1 && s.testResults) {
    const pts = s.testResults.pts
    const p = pts[Math.min(pts.length - 1, Math.floor(r * pts.length))]
    const c = s.cfg
    const event = p.zoneDown
      ? ' · ⚠️ โซน A ดับ!'
      : p.attack
        ? c.waf
          ? ' · 🤖 บอทบุก → WAF บล็อกแล้ว'
          : ' · ⚠️ บอทยิงจองปลอม!'
        : p.min >= HACK_AT && p.min < HACK_AT + 30
          ? c.dbPrivate
            ? ' · 🕵️ แฮกเกอร์ลองเจาะ → ไฟร์วอลล์กั้นไว้'
            : ' · ⚠️ ฐานข้อมูลถูกเจาะ!'
          : p.min >= DATA_LOSS_AT && p.min < DATA_LOSS_AT + 30
            ? c.backup
              ? ' · ลบข้อมูลผิด → กู้คืนแล้ว'
              : ' · ⚠️ ข้อมูลการจองหาย!'
            : p.min >= 12 * 60 + 30 && p.min < 13 * 60 + 30
              ? ' · 📺 ข่าวทีวี คนแห่เข้า'
              : ''
    return { ...p, label: `วันเด็ก ${clock(p.min)}${event}`, replay: r }
  }
  const m = s.progress.current
  const peak = m >= 3
  // the security mission plays out under a live bot attack
  const attack = m === 5
  const rps = peak ? PEAK_RPS : NORMAL_RPS
  const running = s.cfg.autoscale ? Math.min(s.cfg.asMax, Math.max(s.cfg.asMin, serversFor(s.cfg, rps, s.cfg.asTarget))) : s.cfg.servers
  const label = attack ? (s.cfg.waf ? 'บอทบุก แต่ WAF บล็อกไว้' : '⚠️ บอทกำลังโจมตี') : peak ? 'ช่วงพีควันเด็ก' : 'วันปกติ'
  return { ...loadAt(s.cfg, rps, running, attack), label, rps, running, booting: 0, zoneDown: false, attack, replay: null }
}
