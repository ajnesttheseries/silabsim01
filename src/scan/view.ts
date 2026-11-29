/** What the scan studio shows right now: the photo shoot, the rebuilt model, or customers trying it in the shop app. */
import { reconstruct, type ScanResult } from './engine/scan'
import { REPLAY_MS, useScan } from './store'

export interface ShopStep {
  id: string
  th: string
  icon: string
}
/** what each of the five customers does, in the order of the checkpoints */
export const SHOP_STEPS: ShopStep[] = [
  { id: 'spin', th: 'ลูกค้าคนที่ 1 หมุนดูรอบรองเท้า', icon: '🔄' },
  { id: 'color', th: 'ลูกค้าคนที่ 2 ซูมดูสีและลาย', icon: '🎨' },
  { id: 'clean', th: 'ลูกค้าคนที่ 3 ดูรอบ ๆ โมเดล', icon: '🔍' },
  { id: 'phone', th: 'ลูกค้าคนที่ 4 เปิดด้วยมือถือรุ่นเก่า', icon: '📱' },
  { id: 'ar', th: 'ลูกค้าคนที่ 5 วางบนพื้นห้องด้วย AR', icon: '🪄' },
]

export interface ScanView {
  result: ScanResult
  /** 0–1 while the phone circles the shoe taking photos, or null */
  shooting: number | null
  step: ShopStep | null
  ok: boolean | null
  label: string
}

export function scanView(s: ReturnType<typeof useScan.getState>, now: number): ScanView {
  const result = reconstruct(s.cfg)
  const r = s.replayAt !== null && s.testResults ? (now - s.replayAt) / REPLAY_MS : null
  if (r !== null && r >= 0 && r < 1 && s.testResults) {
    const i = Math.min(SHOP_STEPS.length - 1, Math.floor(r * SHOP_STEPS.length))
    const st = SHOP_STEPS[i]
    const cp = s.testResults.checkpoints.find((x) => x.id === st.id)
    const reacted = r * SHOP_STEPS.length - i > 0.4
    return { result, shooting: null, step: st, ok: reacted ? !!cp?.pass : null, label: `${st.icon} ${st.th}${reacted && cp ? ` → ${cp.pass ? '✓' : '✗'} ${cp.note}` : ''}` }
  }
  const t = s.shootAt !== null ? (now - s.shootAt) / 2600 : null
  const shooting = t !== null && t >= 0 && t < 1 ? t : null
  const label = shooting !== null ? `📸 กำลังถ่ายรูป ${s.cfg.rings * s.cfg.photosPerRing} รูป แล้วให้ AI สร้างโมเดล…` : `โมเดล: ครบ ${Math.round(result.coverage * 100)}% · ${result.tris.toLocaleString()} สามเหลี่ยม · ${result.fileMb} MB`
  return { result, shooting, step: null, ok: null, label }
}
