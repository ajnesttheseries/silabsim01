/** Camera presets — kept apart from the 3D scene so the page can list them without loading three.js. */
import type { VoiceCamera } from '../engine/missions'

export type V3 = [number, number, number]
export const VOICE_CAMERAS: Record<VoiceCamera, { pos: V3; target: V3; th: string }> = {
  overview: { pos: [0.5, 2.7, 5.4], target: [0.4, 1.0, -1.0], th: 'ภาพรวม' },
  desk: { pos: [1.55, 1.75, 0.7], target: [1.6, 0.95, -1.8], th: 'โต๊ะ' },
  tv: { pos: [-0.6, 1.7, 1.9], target: [-0.6, 1.4, -2.4], th: 'ทีวี' },
  screen: { pos: [1.5, 2.25, 1.4], target: [1.5, 2.2, -1.6], th: 'จอโฮโลแกรม' },
}
