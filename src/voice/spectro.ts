/** A stylised "picture of a sound" (spectrogram), shared by the panels and the hologram screen. */
import type { Background, Speaker } from './engine/voice'

export type SoundKind = Speaker | Background
const rnd = (i: number) => {
  const x = Math.sin(i * 12.9898) * 43758.5453
  return x - Math.floor(x)
}
/** Draw a stylised spectrogram: time → right, pitch ↑, brightness = loudness. */
export function drawSpectro(g: CanvasRenderingContext2D, w: number, h: number, kind: SoundKind) {
  g.fillStyle = '#020617'
  g.fillRect(0, 0, w, h)
  const cols = 64
  const rows = 24
  const cw = w / cols
  const rh = h / rows
  const pitch = kind === 'kid' ? 0.62 : kind === 'adult' ? 0.4 : kind === 'elder' ? 0.33 : 0.45
  for (let x = 0; x < cols; x++) {
    for (let y = 0; y < rows; y++) {
      const f = 1 - y / rows // 0 = low pitch (bottom)
      let v = 0
      if (kind === 'kid' || kind === 'adult' || kind === 'elder') {
        // two words: "เฮ้ไบต์" and "เปิดไฟ", with harmonics above the base pitch
        const word = (x > 8 && x < 26) || (x > 34 && x < 54)
        const slow = kind === 'elder' ? 0.85 : 1
        if (word) for (let k = 1; k <= 4; k++) v += Math.max(0, 1 - Math.abs(f - pitch * k * 0.45 * slow) * 18) / k
        v *= 0.8 + 0.2 * Math.sin(x * 0.9)
      } else if (kind === 'tv') v = 0.25 + 0.45 * rnd(x * 31 + y * 7) * (f < 0.7 ? 1 : 0.4)
      else if (kind === 'music') v = (x % 8 < 2 ? 0.9 : 0.2) * (f < 0.25 ? 1 : 0.35) + (Math.abs(f - 0.5 - 0.1 * Math.sin(x / 3)) < 0.05 ? 0.8 : 0)
      else v = rnd(Math.floor(x / 5) * 13 + 3) > 0.45 ? Math.max(0, 1 - Math.abs(f - 0.35 - rnd(Math.floor(x / 5)) * 0.2) * 9) : 0.05
      v = Math.max(0, Math.min(1, v))
      // dark blue → cyan → yellow, like a thermal picture
      const r = Math.round(255 * Math.max(0, v * 1.6 - 0.6))
      const gg = Math.round(255 * Math.min(1, v * 1.4))
      const b = Math.round(120 + 135 * Math.min(1, v * 2) * (1 - v * 0.6))
      g.fillStyle = `rgb(${r},${gg},${b})`
      g.fillRect(x * cw, (rows - 1 - y) * rh, cw + 0.5, rh + 0.5)
    }
  }
}
