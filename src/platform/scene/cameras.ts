/** Camera presets — kept apart from the 3D scene so the page can list them without loading three.js. */
import type { PlatCamera } from '../store'

export type V3 = [number, number, number]
export const PLAT_CAMERAS: Record<PlatCamera, { pos: V3; target: V3; th: string }> = {
  overview: { pos: [0.4, 3.4, 7.0], target: [0.35, 0.9, 0], th: 'ภาพรวม' },
  entry: { pos: [-1.7, 2.5, 4.3], target: [-2.0, 1.35, 0.2], th: 'ทางเข้า' },
  servers: { pos: [1.6, 2.2, 3.9], target: [1.6, 0.75, 0], th: 'เซิร์ฟเวอร์' },
  data: { pos: [3.7, 2.1, 3.3], target: [3.6, 0.8, 0], th: 'ข้อมูล' },
  screen: { pos: [0.4, 2.3, 2.6], target: [0.4, 2.3, -2.3], th: 'จอเฝ้าระบบ' },
}
