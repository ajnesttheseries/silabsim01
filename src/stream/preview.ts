/** "What the viewers see": the live stream drawn on a canvas, shared by the panel and the 3D hologram. */
import { FONT } from '../scene/textures'
import { QUALITY, type StreamCfg } from './engine/stream'
import type { StreamView } from './view'

export function drawPreview(g: CanvasRenderingContext2D, w: number, h: number, v: StreamView, c: StreamCfg, now: number) {
  const k = w / 640
  g.save()
  g.scale(k, k)
  const W = 640
  const H = h / k
  // ---- background ----
  if (c.background === 'virtual') {
    const grd = g.createLinearGradient(0, 0, 0, H)
    grd.addColorStop(0, '#1e1b4b')
    grd.addColorStop(1, '#581c87')
    g.fillStyle = grd
    g.fillRect(0, 0, W, H)
    for (let i = 0; i < 40; i++) {
      g.fillStyle = 'rgba(255,255,255,0.7)'
      g.fillRect((i * 97) % W, (i * 53) % H, 2, 2)
    }
    g.fillStyle = '#f472b6'
    g.beginPath()
    g.arc(520, 90, 36, 0, Math.PI * 2)
    g.fill()
  } else {
    g.fillStyle = '#cbd5e1'
    g.fillRect(0, 0, W, H)
    g.fillStyle = '#94a3b8'
    g.fillRect(0, H * 0.72, W, H * 0.28)
    if (c.background === 'blur') {
      // soft colour blobs: the room is there but nothing can be read
      for (const [x, y, r, col] of [
        [110, 110, 70, 'rgba(59,130,246,0.35)'],
        [520, 120, 80, 'rgba(250,204,21,0.35)'],
        [560, 300, 70, 'rgba(244,114,182,0.3)'],
      ] as Array<[number, number, number, string]>) {
        const grd = g.createRadialGradient(x, y, 4, x, y, r)
        grd.addColorStop(0, col)
        grd.addColorStop(1, 'rgba(203,213,225,0)')
        g.fillStyle = grd
        g.fillRect(x - r, y - r, r * 2, r * 2)
      }
    } else {
      // the poster with private information
      g.fillStyle = '#1d4ed8'
      g.fillRect(40, 50, 170, 120)
      g.fillStyle = '#fff'
      g.font = `700 17px ${FONT}`
      g.fillText('โรงเรียนบ้านหนองนาค', 50, 90)
      g.fillText('ม.4/2 เลขที่ 12', 50, 116)
      g.fillStyle = '#facc15'
      g.fillRect(470, 60, 130, 70)
      g.fillStyle = '#111'
      g.font = `800 22px ${FONT}`
      g.fillText('บ้านเลขที่', 480, 92)
      g.fillText('99/1', 480, 120)
    }
  }
  // ---- the streamer ----
  const away = v.standing && !c.autoFrame
  const zoom = v.standing && c.autoFrame ? 1.25 : 1
  if (away) {
    g.fillStyle = '#334155'
    g.fillRect(260, 230, 120, 140)
    g.fillRect(250, 330, 140, 30)
  } else {
    const cx = 320
    const cy = 200 * (zoom > 1 ? 0.95 : 1)
    g.fillStyle = '#7c3aed'
    g.beginPath()
    g.ellipse(cx, cy + 150 * zoom, 120 * zoom, 90 * zoom, 0, Math.PI, 0)
    g.fill()
    g.fillStyle = '#f5d0b0'
    g.beginPath()
    g.arc(cx, cy, 62 * zoom, 0, Math.PI * 2)
    g.fill()
    g.fillStyle = '#1f2937'
    g.beginPath()
    g.arc(cx, cy - 14 * zoom, 64 * zoom, Math.PI, 0)
    g.fill()
    g.fillStyle = '#1f2937'
    g.beginPath()
    g.arc(cx - 22 * zoom, cy + 4 * zoom, 6 * zoom, 0, Math.PI * 2)
    g.arc(cx + 22 * zoom, cy + 4 * zoom, 6 * zoom, 0, Math.PI * 2)
    g.fill()
    g.strokeStyle = '#be123c'
    g.lineWidth = 4
    g.beginPath()
    g.arc(cx, cy + 22 * zoom, 18 * zoom, 0.15 * Math.PI, 0.85 * Math.PI)
    g.stroke()
    if (v.standing) {
      g.fillStyle = '#facc15'
      g.font = `800 64px ${FONT}`
      g.fillText('🎁', cx + 70, cy + 120)
    }
    // virtual background breaking up around the edges in the dark
    if (c.background === 'virtual' && !v.faceOk && v.phase === 'evening' && Math.floor(now / 200) % 2 === 0) {
      g.fillStyle = '#cbd5e1'
      g.fillRect(cx - 150, cy - 40, 40, 90)
      g.fillStyle = '#1d4ed8'
      g.fillRect(cx + 120, cy - 60, 50, 70)
    }
  }
  // ---- light on the face ----
  if (v.face < 55) {
    g.fillStyle = `rgba(0,0,0,${Math.min(0.75, (55 - v.face) / 55 + 0.15)})`
    g.fillRect(0, 0, W, H)
  } else if (v.face > 80) {
    g.fillStyle = `rgba(255,255,255,${Math.min(0.6, (v.face - 80) / 30 + 0.15)})`
    g.fillRect(0, 0, W, H)
  }
  // ---- overlays ----
  g.fillStyle = '#ef4444'
  g.fillRect(16, 14, 70, 30)
  g.fillStyle = '#fff'
  g.font = `800 20px ${FONT}`
  g.fillText('LIVE', 26, 36)
  g.fillStyle = 'rgba(0,0,0,0.55)'
  g.fillRect(94, 14, 110, 30)
  g.fillStyle = '#fff'
  g.font = `600 18px ${FONT}`
  g.fillText('👀 1,284', 104, 35)
  g.fillStyle = 'rgba(0,0,0,0.55)'
  g.fillRect(W - 190, 14, 174, 30)
  g.fillStyle = v.buffering ? '#fca5a5' : '#86efac'
  g.fillText(`${QUALITY[v.quality].th}`, W - 180, 35)
  // sound meters
  const meter = (y: number, label: string, val: number, col: string) => {
    g.fillStyle = 'rgba(0,0,0,0.55)'
    g.fillRect(16, y - 16, 210, 22)
    g.fillStyle = '#e2e8f0'
    g.font = `600 14px ${FONT}`
    g.fillText(label, 22, y)
    g.fillStyle = col
    g.fillRect(96, y - 11, Math.max(2, (val / 100) * 120), 12)
  }
  meter(H - 66, 'เสียงพูด', 70, '#22d3ee')
  meter(H - 40, 'เสียงรบกวน', v.noise, v.noise >= 40 ? '#ef4444' : '#a3e635')
  meter(H - 14, 'เพลง', v.talkMusic, v.talkMusic > 25 ? '#f472b6' : '#a3e635')
  // chat
  v.chat.forEach((m, i) => {
    const y = 90 + i * 40
    g.fillStyle = 'rgba(15,23,42,0.75)'
    const tw = Math.min(300, m.length * 12 + 20)
    g.fillRect(W - tw - 16, y, tw, 30)
    g.fillStyle = '#f1f5f9'
    g.font = `600 15px ${FONT}`
    g.fillText(m, W - tw - 6, y + 20)
  })
  // buffering spinner
  if (v.buffering) {
    g.fillStyle = 'rgba(0,0,0,0.55)'
    g.fillRect(0, 0, W, H)
    g.strokeStyle = '#fff'
    g.lineWidth = 8
    g.beginPath()
    const a = (now / 150) % (Math.PI * 2)
    g.arc(W / 2, H / 2, 34, a, a + Math.PI * 1.4)
    g.stroke()
    g.fillStyle = '#fff'
    g.font = `700 20px ${FONT}`
    g.fillText('กำลังโหลด…', W / 2 - 52, H / 2 + 70)
  }
  g.restore()
}
