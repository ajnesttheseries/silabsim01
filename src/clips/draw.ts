/** Canvas drawings shared by the panels and the 3D scene: the phone feed and the team dashboard. */
import { FONT } from '../scene/textures'
import type { ClipsCfg } from './engine/clips'
import type { ClipsView } from './view'

/** A phone showing the vertical feed, the current clip playing large. */
export function drawFeed(g: CanvasRenderingContext2D, w: number, h: number, v: ClipsView, now: number) {
  g.fillStyle = '#0b1026'
  g.fillRect(0, 0, w, h)
  g.fillStyle = '#c7d2fe'
  g.font = `800 ${w * 0.075}px ${FONT}`
  g.fillText('▶ NOVA Clips', w * 0.06, h * 0.07)
  if (v.persona) {
    g.fillStyle = '#e0e7ff'
    g.font = `600 ${w * 0.045}px ${FONT}`
    g.fillText(`${v.persona.icon} ${v.persona.th.slice(0, 22)}`, w * 0.06, h * 0.12)
  }
  // the four clips, one after another as the user swipes
  const idx = Math.floor((v.t * 4) % 4)
  const card = v.feed[idx]
  const top = h * 0.16
  const ch = h * 0.56
  g.fillStyle = card.harmful ? '#7f1d1d' : '#1e1b4b'
  g.fillRect(w * 0.06, top, w * 0.88, ch)
  g.font = `800 ${w * 0.34}px ${FONT}`
  g.fillText(card.emoji, w * 0.3, top + ch * 0.6)
  g.fillStyle = card.harmful ? '#fecaca' : '#e0e7ff'
  g.font = `700 ${w * 0.06}px ${FONT}`
  g.fillText(card.th, w * 0.1, top + ch * 0.9)
  if (card.harmful) {
    g.fillStyle = '#ef4444'
    g.font = `800 ${w * 0.055}px ${FONT}`
    g.fillText('⚠️ คลิปอันตรายหลุดมา!', w * 0.1, top + ch * 0.12)
  }
  // swipe progress
  g.fillStyle = '#818cf8'
  g.fillRect(w * 0.06, top + ch + 6, w * 0.88 * ((v.t * 4) % 1), 6)
  // the next clips, small
  v.feed.forEach((c, i) => {
    const x = w * 0.06 + i * w * 0.225
    const y = h * 0.78
    g.fillStyle = i === idx ? '#4f46e5' : c.harmful ? '#7f1d1d' : '#1e293b'
    g.fillRect(x, y, w * 0.2, h * 0.12)
    g.font = `700 ${w * 0.09}px ${FONT}`
    g.fillText(c.emoji, x + w * 0.04, y + h * 0.085)
  })
  if (v.blocked) {
    g.fillStyle = 'rgba(22,101,52,0.9)'
    g.fillRect(w * 0.06, h * 0.92, w * 0.88, h * 0.06)
    g.fillStyle = '#fff'
    g.font = `700 ${w * 0.045}px ${FONT}`
    g.fillText('🛡️ คลิปอันตรายถูกกันไว้ก่อนถึงฟีด', w * 0.09, h * 0.965)
  }
  if (v.ok !== null) {
    g.fillStyle = v.ok ? '#22c55e' : '#ef4444'
    g.font = `800 ${w * 0.22}px ${FONT}`
    g.fillText(v.ok ? '✓' : '✗', w * 0.72, h * 0.3)
  }
  void now
}

/** The team's dashboard: watch-through by topic, minutes a day, and a sample of the raw data. */
export function drawDashboard(g: CanvasRenderingContext2D, w: number, h: number, c: ClipsCfg, minutes: number) {
  g.fillStyle = '#0f172a'
  g.fillRect(0, 0, w, h)
  g.fillStyle = '#c7d2fe'
  g.font = `800 30px ${FONT}`
  g.fillText('📊 แดชบอร์ด NOVA Clips', 20, 42)
  if (!c.events || !c.dashboard) {
    g.fillStyle = '#94a3b8'
    g.font = `600 24px ${FONT}`
    g.fillText(!c.events ? 'ยังไม่ได้เก็บข้อมูลการดู' : 'มีข้อมูลแต่ยังไม่มีกราฟ (ตัวเลขดิบล้านแถว)', 20, 100)
    if (c.events) {
      g.font = `500 18px ${FONT}`
      for (let i = 0; i < 6; i++) g.fillText(`${1729400000 + i * 37},clip_${900 + i},watch=${(i * 13) % 30}s,skip=${i % 2}`, 20, 140 + i * 26)
    }
    return
  }
  // watch-through by topic
  const bars: Array<[string, number]> = [
    ['🐱 แมว', 0.82],
    ['🎮 เกม', 0.74],
    ['😂 มุก', 0.66],
    ['📚 ติว', 0.48],
    ['📈 หุ้น', 0.12],
  ]
  g.font = `600 18px ${FONT}`
  g.fillStyle = '#94a3b8'
  g.fillText('ดูจบ (%) แยกตามแนวคลิป', 20, 80)
  bars.forEach(([k, v], i) => {
    const y = 96 + i * 36
    g.fillStyle = '#e2e8f0'
    g.fillText(k, 20, y + 20)
    g.fillStyle = '#818cf8'
    g.fillRect(110, y + 4, 260 * v, 22)
    g.fillStyle = '#e0e7ff'
    g.fillText(`${Math.round(v * 100)}%`, 120 + 260 * v, y + 21)
  })
  g.fillStyle = '#94a3b8'
  g.fillText('ดูเฉลี่ยต่อวัน', 450, 80)
  g.fillStyle = minutes >= 20 ? '#86efac' : '#fbbf24'
  g.font = `800 56px ${FONT}`
  g.fillText(`${minutes} นาที`, 450, 140)
  g.font = `600 18px ${FONT}`
  g.fillStyle = '#94a3b8'
  g.fillText('ตัวอย่างข้อมูล', 450, 190)
  g.fillStyle = c.anonymize ? '#86efac' : '#fca5a5'
  g.fillText(c.anonymize ? 'ผู้ใช้ #A93F ดูแมวจบ' : 'สมชาย 081-234-xxxx ดูแมวจบ', 450, 218)
  g.fillText(c.anonymize ? 'ผู้ใช้ #77C1 ข้ามหุ้น' : 'มิว 089-555-xxxx ข้ามหุ้น', 450, 246)
}
