/** Camera presets — kept apart from the 3D scene so the page can list them without loading three.js. */
import type { StreamCamera } from '../engine/missions'

export type V3 = [number, number, number]
export const STREAM_CAMERAS: Record<StreamCamera, { pos: V3; target: V3; th: string }> = {
  overview: { pos: [0.8, 2.6, 5.4], target: [0.4, 1.1, -0.8], th: 'ภาพรวม' },
  desk: { pos: [0.7, 1.65, 2.3], target: [0.6, 1.0, -0.3], th: 'โต๊ะไลฟ์' },
  window: { pos: [-1.5, 1.7, 1.8], target: [-3.6, 1.3, -0.4], th: 'หน้าต่าง' },
  preview: { pos: [2.5, 2.0, 1.9], target: [2.7, 2.0, -0.9], th: 'ภาพที่คนดูเห็น' },
}
