/** "What the AI sees": the camera image with face boxes, smile meters and the chosen frame. Shared by the panel and the hologram. */
import { FONT } from '../scene/textures'
import type { BoothCfg } from './engine/booth'
import type { BoothView } from './view'

const SHIRTS = ['#f472b6', '#60a5fa', '#facc15', '#34d399']

export function drawAiView(g: CanvasRenderingContext2D, w: number, h: number, v: BoothView, c: BoothCfg, now: number) {
  const k = w / 640
  g.save()
  g.scale(k, k)
  const W = 640
  const H = h / k
  g.fillStyle = '#fdf2f8'
  g.fillRect(0, 0, W, H)
  // pastel booth backdrop
  for (let i = 0; i < 8; i++) {
    g.fillStyle = i % 2 ? '#fbcfe8' : '#e9d5ff'
    g.fillRect(i * 80, 0, 80, H)
  }
  const n = v.customer.people
  const gap = 130
  const x0 = W / 2 - ((n - 1) * gap) / 2
  // frame the photo will use
  const frameW = v.layout === 'wide' ? 560 : 300
  const fx = W / 2 - frameW / 2
  for (let i = 0; i < n; i++) {
    const x = x0 + i * gap
    const inFrame = x > fx + 20 && x < fx + frameW - 20
    g.globalAlpha = inFrame ? 1 : 0.35
    // body and head
    g.fillStyle = SHIRTS[i % 4]
    g.beginPath()
    g.ellipse(x, H - 40, 62, 90, 0, Math.PI, 0)
    g.fill()
    g.fillStyle = '#f5d0b0'
    g.beginPath()
    g.arc(x, 170, 46, 0, Math.PI * 2)
    g.fill()
    if (v.customer.hidden) {
      // cartoon mask hides the face
      g.fillStyle = '#fde047'
      g.beginPath()
      g.arc(x, 170, 50, 0, Math.PI * 2)
      g.fill()
      g.fillStyle = '#111'
      g.font = `800 40px ${FONT}`
      g.fillText('🐱', x - 22, 185)
    } else {
      const smile = v.smiles[i] ?? 0
      g.fillStyle = '#111'
      g.beginPath()
      // the 2nd person blinks early on
      const blink = i === 1 && smile < 60
      if (blink) {
        g.fillRect(x - 22, 160, 12, 3)
        g.fillRect(x + 10, 160, 12, 3)
      } else {
        g.arc(x - 16, 162, 5, 0, Math.PI * 2)
        g.arc(x + 16, 162, 5, 0, Math.PI * 2)
        g.fill()
      }
      g.strokeStyle = '#be123c'
      g.lineWidth = 4
      g.beginPath()
      g.arc(x, 182, 10 + smile / 10, 0.15 * Math.PI, 0.85 * Math.PI)
      g.stroke()
    }
    g.globalAlpha = 1
    // AI face box and smile meter
    if (c.faceAI && !v.customer.hidden) {
      g.strokeStyle = '#22c55e'
      g.lineWidth = 4
      g.strokeRect(x - 58, 112, 116, 120)
      g.fillStyle = '#22c55e'
      g.fillRect(x - 58, 92, 116, 22)
      g.fillStyle = '#052e16'
      g.font = `700 15px ${FONT}`
      g.fillText(c.smileShutter ? `ยิ้ม ${v.smiles[i] ?? 0}%` : `หน้า ${i + 1}`, x - 50, 109)
    }
    if (!inFrame) {
      g.fillStyle = '#ef4444'
      g.font = `800 18px ${FONT}`
      g.fillText('หลุดกรอบ', x - 36, 260)
    }
  }
  // the frame
  g.strokeStyle = '#7c3aed'
  g.lineWidth = 6
  g.setLineDash([14, 10])
  g.strokeRect(fx, 60, frameW, H - 80)
  g.setLineDash([])
  // header
  g.fillStyle = 'rgba(15,23,42,0.78)'
  g.fillRect(0, 0, W, 44)
  g.fillStyle = '#fde68a'
  g.font = `700 20px ${FONT}`
  g.fillText(c.faceAI ? `🤖 AI เห็น ${v.found} หน้า · กรอบ${v.layout === 'wide' ? 'แนวนอน' : 'แนวตั้ง'}` : '🤖 AI หาหน้า: ปิด', 14, 29)
  if (v.countdown !== null) {
    g.fillStyle = 'rgba(124,58,237,0.85)'
    g.beginPath()
    g.arc(W / 2, H / 2, 70, 0, Math.PI * 2)
    g.fill()
    g.fillStyle = '#fff'
    g.font = `800 90px ${FONT}`
    g.fillText(String(v.countdown), W / 2 - 26, H / 2 + 32)
  }
  if (v.coachMsg) {
    g.fillStyle = 'rgba(124,58,237,0.9)'
    g.fillRect(W / 2 - 200, H - 70, 400, 44)
    g.fillStyle = '#fff'
    g.font = `700 22px ${FONT}`
    g.fillText(v.coachMsg, W / 2 - 188, H - 40)
  }
  if (v.flash) {
    g.fillStyle = 'rgba(255,255,255,0.85)'
    g.fillRect(0, 0, W, H)
  }
  if (v.customer.hidden && !c.fallback && v.t > 0.5) {
    g.fillStyle = 'rgba(0,0,0,0.5)'
    g.fillRect(0, H / 2 - 30, W, 60)
    g.fillStyle = '#fff'
    g.font = `700 22px ${FONT}`
    g.fillText(`รอยิ้ม… ${'.'.repeat(1 + (Math.floor(now / 400) % 3))} (ไม่ถ่ายสักที)`, 160, H / 2 + 8)
  }
  g.restore()
}
