/** Camera presets — kept apart from the 3D scene so the page can list them without loading three.js. */
import type { BoothCamera } from '../engine/missions'

export type V3 = [number, number, number]
export const BOOTH_CAMERAS: Record<BoothCamera, { pos: V3; target: V3; th: string }> = {
  overview: { pos: [0.4, 2.6, 5.4], target: [0.4, 1.3, -0.6], th: 'ภาพรวม' },
  inside: { pos: [0.1, 1.7, 1.9], target: [0, 1.6, -1.4], th: 'ในตู้' },
  outside: { pos: [-0.3, 1.7, 3.0], target: [-0.2, 1.2, 0.0], th: 'หน้าตู้' },
  aiview: { pos: [2.5, 1.7, 2.6], target: [2.6, 1.7, 0.2], th: 'สิ่งที่ AI เห็น' },
}
