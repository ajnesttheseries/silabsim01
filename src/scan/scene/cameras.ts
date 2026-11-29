/** Camera presets — kept apart from the 3D scene so the page can list them without loading three.js. */
import type { ScanCamera } from '../engine/missions'

export type V3 = [number, number, number]
export const SCAN_CAMERAS: Record<ScanCamera, { pos: V3; target: V3; th: string }> = {
  overview: { pos: [0.2, 2.6, 5.0], target: [0.1, 1.1, -0.3], th: 'ภาพรวม' },
  studio: { pos: [0.3, 1.7, 2.2], target: [0.1, 1.0, 0], th: 'แท่นถ่าย' },
  twin: { pos: [2.2, 1.7, 1.6], target: [2.3, 1.25, -0.6], th: 'โมเดล 3D' },
  customer: { pos: [-2.0, 1.7, 2.0], target: [-2.4, 1.6, -0.2], th: 'มือถือลูกค้า' },
}
