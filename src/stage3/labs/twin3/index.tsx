/** Digital Twin Stage 3 — Simulation & Control: a twin robot arm synced both ways with the kit servo. */
import { S3LabPage } from '../../framework/S3LabPage'
import { S3Summary } from '../../framework/S3Summary'
import type { S3LabDef } from '../../framework/types'
import { Twin3Extras } from './Extras'
import { MISSIONS, QUIZ } from './missions'
import { ProgramPanel, SafetyPanel, TwinPanel } from './panels'
import { useTwin3, useTwin3Runtime, type Twin3State } from './state'

export { QUIZ }

export const TWIN3: S3LabDef<Twin3State> = {
  id: 'twin3',
  career: 'twin',
  route: 'twin3',
  summaryRoute: 'twin3summary',
  name: 'Twin Lab · Simulation & Control',
  place: 'แขนกลแฝด',
  accent: 'teal',
  accentHex: '#2dd4bf',
  hello: 'โรงงานใช้แขนกลหยิบ-วางชิ้นงานทั้งวัน วันนี้น้องจะเป็นวิศวกร Digital Twin ทำแขนกลแฝดในคอมพิวเตอร์ให้ขยับตรงกับแขนจริงทั้งสองทาง ลองท่าบนแฝดก่อน กันท่าที่จะชน ติดม่านแสงนิรภัย และเช็กว่าแฝดทำนายเวลาได้แม่นแค่ไหน',
  kitUse: 'เซอร์โวบนบอร์ดจริงคือข้อต่อของแขนกล ลูกบิดคือจอยสติ๊ก ปุ่มกดคือม่านแสงนิรภัย (มีคนยื่นมือเข้ามา) และบัซเซอร์คือเสียงเตือน หมุนลูกบิดจริงแล้วแฝดขยับตาม สั่งจากแฝดแล้วเซอร์โวจริงหมุนตาม',
  missions: MISSIONS,
  quiz: QUIZ,
  useLabState: () => useTwin3(),
  resetLabState: () => useTwin3.getState().reset(),
  tabs: [
    { id: 'twin', th: 'ควบคุมแฝด', icon: '🦾', Panel: TwinPanel },
    { id: 'safety', th: 'ความปลอดภัย', icon: '🛡️', Panel: SafetyPanel },
    { id: 'program', th: 'โปรแกรม', icon: '📋', Panel: ProgramPanel },
  ],
  cameras: {
    overview: { pos: [0.05, 1.42, 1.22], target: [0, 0.86, -0.05], th: 'ภาพรวม' },
    arm: { pos: [-0.52, 1.18, 0.55], target: [-0.86, 0.86, -0.04], th: 'แขนกล' },
    top: { pos: [-0.84, 1.62, 0.32], target: [-0.84, 0.76, -0.04], th: 'มองจากด้านบน' },
    kit: { pos: [0, 1.25, 0.62], target: [0, 0.78, 0], th: 'บอร์ด ESP32' },
  },
  Extras: Twin3Extras,
  parts: {
    arm: { name: 'แขนกลจริง + แฝดดิจิทัล', func: 'แขนทึบสีส้มหมุนตามเซอร์โวจริง แขนโปร่งสีเขียวคือแฝดที่จำลองท่าก่อน (เป็นสีแดงเมื่อท่านั้นถูกบล็อก)', pos: [-0.84, 0.98, -0.02] },
    shelf: { name: 'ชั้นวางของ (สิ่งกีดขวาง)', func: 'อยู่ในโซน 120–180° ถ้าแขนหมุนเข้าไปจะชน ระบบตรวจท่าบนแฝดจะบล็อกไว้ก่อน', pos: [-1.0, 1.02, -0.115] },
    curtain: { name: 'ม่านแสงนิรภัย', func: 'ลำแสงระหว่างเสาสองต้น ถ้ามีคนยื่นมือผ่าน (กดปุ่มบนบอร์ด) แขนจะหยุดทันที', pos: [-0.85, 1.1, 0.2] },
  },
  useRuntime: useTwin3Runtime,
  cert: {
    topLine: 'Virtual Digital Twin Lab · ด่านที่ 3 จำลองและควบคุม',
    title: 'ใบประกาศนักวิศวกร Digital Twin ฝึกหัด (จำลองและควบคุม)',
    lines: ['ได้ทำแขนกลแฝดที่ซิงก์กับเซอร์โวจริงทั้งสองทาง และจำลองท่าก่อนสั่งงานจริง', 'บล็อกท่าที่จะชน ติดตั้งม่านแสงนิรภัย และตรวจว่าแฝดทำนายเวลาได้แม่นยำ'],
    careerLine: 'สาย Digital Twin Engineer',
  },
}

export default function Twin3Page() {
  return <S3LabPage def={TWIN3} />
}
export function Twin3Summary() {
  return <S3Summary def={TWIN3} />
}
