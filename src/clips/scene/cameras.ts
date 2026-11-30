/** Camera presets — kept apart from the 3D scene so the page can list them without loading three.js. */
import type { ClipsCamera } from '../engine/missions'

export type V3 = [number, number, number]
export const CLIPS_CAMERAS: Record<ClipsCamera, { pos: V3; target: V3; th: string }> = {
  overview: { pos: [0.3, 2.8, 6.2], target: [0.2, 1.3, -0.5], th: 'ภาพรวม' },
  data: { pos: [-1.5, 1.9, 2.4], target: [-1.5, 1.4, -1.2], th: 'ข้อมูล' },
  ai: { pos: [1.6, 1.8, 2.9], target: [1.9, 1.2, -0.2], th: 'AI' },
  feed: { pos: [1.9, 1.9, 3.2], target: [1.9, 1.9, 0.6], th: 'ฟีดผู้ใช้' },
}
