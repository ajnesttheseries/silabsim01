/** World layout of the System Integrator lab (metres). */
import type { DeviceId } from '../engine/system'
import type { IntCamera } from '../store'

export type V3 = [number, number, number]

/** feet of NOVA-1 on its assembly stand */
export const ROBOT: V3 = [0, 0.12, 0]
export const SHOULDER_R: V3 = [-0.29, 1.37, 0]
export const SHOULDER_L: V3 = [0.29, 1.37, 0]
export const ESTOP_POS: V3 = [0.95, 0, 0.75]
export const SCREEN = { pos: [0, 2.15, -2.2] as V3, w: 3.6, h: 1.7 }

const LOCAL: Record<Exclude<DeviceId, 'battery' | 'temp' | 'estop'>, V3> = {
  controller: [0, 1.25, 0.135],
  powerBoard: [0, 1.06, 0.135],
  camera: [0, 1.66, 0.155],
  shoulderR: [-0.29, 1.37, 0.09],
  shoulderL: [0.29, 1.37, 0.09],
  hipR: [-0.11, 0.86, 0.12],
  hipL: [0.11, 0.86, 0.12],
  kneeR: [-0.11, 0.48, 0.09],
  kneeL: [0.11, 0.48, 0.09],
  imuTorso: [0.13, 0.96, 0.135],
  imuHead: [0.17, 1.62, 0.03],
  touch: [-0.29, 0.79, 0.06],
}

export const BATTERY_POS: V3 = [-0.62, 0.27, 0.05]

export function devicePos(d: DeviceId): V3 {
  if (d === 'battery') return BATTERY_POS
  if (d === 'temp') return [BATTERY_POS[0] + 0.12, BATTERY_POS[1] + 0.13, BATTERY_POS[2] + 0.1]
  if (d === 'estop') return [ESTOP_POS[0], 1.0, ESTOP_POS[2]]
  const l = LOCAL[d]
  return [ROBOT[0] + l[0], ROBOT[1] + l[1], ROBOT[2] + l[2]]
}

/** Each view keeps its subject in the upper-left, clear of the floating guide card. */
export const INT_CAMERAS: Record<IntCamera, { pos: V3; target: V3; th: string }> = {
  overview: { pos: [1.75, 1.7, 3.7], target: [0.25, 0.95, 0.1], th: 'ภาพรวม' },
  chest: { pos: [1.35, 1.55, 2.45], target: [0.35, 1.0, 0], th: 'ลำตัว' },
  legs: { pos: [1.25, 1.05, 2.35], target: [0.35, 0.52, 0], th: 'ขา' },
  head: { pos: [0.95, 1.85, 1.6], target: [0.3, 1.45, 0], th: 'หัว' },
}
