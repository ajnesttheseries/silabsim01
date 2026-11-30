/** Platform Stage 3 — Security & Access: a trustworthy IoT platform (real ESP32 or the virtual board). */
import { S3LabPage } from '../../framework/S3LabPage'
import { S3Summary } from '../../framework/S3Summary'
import type { S3LabDef } from '../../framework/types'
import { Plat3Extras } from './Extras'
import { MISSIONS, QUIZ } from './missions'
import { AccessPanel, AttackPanel, AuditPanel, DevicesPanel } from './panels'
import { usePlat3, usePlat3Runtime, type Plat3State } from './state'

export { QUIZ }

export const PLAT3: S3LabDef<Plat3State> = {
  id: 'plat3',
  career: 'platform',
  route: 'plat3',
  summaryRoute: 'plat3summary',
  name: 'Platform Lab · Security & Access',
  place: 'ศูนย์ควบคุมแพลตฟอร์ม IoT',
  accent: 'indigo',
  accentHex: '#818cf8',
  hello: 'แพลตฟอร์ม IoT รับข้อมูลจากอุปกรณ์นับพันชิ้น จะรู้ได้อย่างไรว่าข้อมูลไหนของจริง และใครควรสั่งงานได้? วันนี้น้องจะเป็นวิศวกรแพลตฟอร์มที่ลงทะเบียนบอร์ดด้วยกุญแจลับ ทิ้งข้อมูลปลอม แบ่งสิทธิ์ผู้ใช้ และลองเจาะระบบของตัวเอง',
  kitUse: 'บอร์ด ESP32 จริงเซ็นทุกข้อความด้วยกุญแจที่เราส่งให้ทางสาย USB เซนเซอร์ DHT22 คือข้อมูลที่ต้องปกป้อง และรีเลย์ + พัดลมคืออุปกรณ์ที่เฉพาะคนมีสิทธิ์เท่านั้นสั่งได้ การโจมตีทั้งหมดเป็นการจำลองในหน้านี้กับบอร์ดของเราเอง',
  missions: MISSIONS,
  quiz: QUIZ,
  useLabState: () => usePlat3(),
  resetLabState: () => usePlat3.getState().reset(),
  tabs: [
    { id: 'devices', th: 'ลงทะเบียน', icon: '📟', Panel: DevicesPanel },
    { id: 'access', th: 'สิทธิ์', icon: '👥', Panel: AccessPanel },
    { id: 'attack', th: 'ทดสอบโจมตี', icon: '🕵️', Panel: AttackPanel },
    { id: 'audit', th: 'บันทึก', icon: '📜', Panel: AuditPanel },
  ],
  cameras: {
    overview: { pos: [-0.15, 1.42, 1.22], target: [-0.2, 0.86, -0.1], th: 'ภาพรวม' },
    kit: { pos: [0, 1.25, 0.62], target: [0, 0.78, 0], th: 'บอร์ด ESP32' },
    server: { pos: [-0.5, 1.15, 0.55], target: [-0.82, 0.98, -0.05], th: 'เซิร์ฟเวอร์' },
    attacker: { pos: [-0.1, 1.15, 0.25], target: [-0.45, 0.85, -0.4], th: 'เครื่องผู้โจมตี' },
  },
  Extras: Plat3Extras,
  parts: {
    server: { name: 'เซิร์ฟเวอร์แพลตฟอร์ม', func: 'ด่านตรวจทุกข้อความก่อนใช้งาน กุญแจสีเขียว = รับเฉพาะข้อมูลที่เซ็นถูกต้อง สีแดง = ยังเปิดรับทุกอย่าง', pos: [-0.82, 1.27, -0.05] },
    attacker: { name: 'เครื่องผู้โจมตี (จำลอง)', func: 'ส่งข้อมูลปลอม ลายเซ็นปลอม ข้อความซ้ำ และข้อความถล่ม เข้ามาในระบบของเราเอง จอกะพริบแดงระหว่างโจมตี', pos: [-0.42, 0.95, -0.4] },
  },
  useRuntime: usePlat3Runtime,
  cert: {
    topLine: 'Virtual Platform Lab · ด่านที่ 3 ความปลอดภัยและการเข้าถึง',
    title: 'ใบประกาศนักวิศวกรแพลตฟอร์มฝึกหัด (ความปลอดภัย IoT)',
    lines: ['ได้ลงทะเบียนอุปกรณ์ด้วยกุญแจลับ ตรวจลายเซ็นดิจิทัล กันข้อมูลปลอมและการส่งซ้ำ', 'กำหนดสิทธิ์ผู้ใช้ตามหลักสิทธิ์น้อยที่สุด และผ่านการทดสอบเจาะระบบ'],
    careerLine: 'สาย Digital Platform & IoT Security Engineer',
  },
}

export default function Plat3Page() {
  return <S3LabPage def={PLAT3} />
}
export function Plat3Summary() {
  return <S3Summary def={PLAT3} />
}
