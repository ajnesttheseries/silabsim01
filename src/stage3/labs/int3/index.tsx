/** Integrator Stage 3 — Software Integration: a smart nurse-call system built from Node-RED-style flows. */
import { S3LabPage } from '../../framework/S3LabPage'
import { S3Summary } from '../../framework/S3Summary'
import type { S3LabDef } from '../../framework/types'
import { Int3Extras } from './Extras'
import { MISSIONS, QUIZ } from './missions'
import { DebugPanel, FlowPanel, ServicesPanel } from './panels'
import { useInt3, useInt3Runtime, type Int3State } from './state'

export { QUIZ }

export const INT3: S3LabDef<Int3State> = {
  id: 'int3',
  career: 'integrator',
  route: 'int3',
  summaryRoute: 'int3summary',
  name: 'Integrator Lab · Software Integration',
  place: 'ระบบเรียกพยาบาลอัจฉริยะ',
  accent: 'amber',
  accentHex: '#fbbf24',
  hello: 'วอร์ดผู้ป่วยต้องการระบบเรียกพยาบาลที่ไม่พลาดสักครั้ง วันนี้น้องจะเป็นผู้บูรณาการระบบ ต่อปุ่มและเซนเซอร์บนบอร์ดจริงเข้ากับไฟ เสียง แชทพยาบาล และฐานข้อมูล ด้วย Flow แบบ Node-RED แล้วทำให้ทนต่อบริการล่ม',
  kitUse: 'ปุ่มบนบอร์ดคือปุ่มเรียกข้างเตียง DHT22 และ LDR วัดอุณหภูมิและแสงในห้องผู้ป่วย LED บัซเซอร์ และแถบไฟ RGB คือไฟและเสียงเรียก กดปุ่มจริงแล้ว Flow ในเว็บทำงาน และสั่งของจริงกลับได้ทันที',
  missions: MISSIONS,
  quiz: QUIZ,
  useLabState: () => useInt3(),
  resetLabState: () => useInt3.getState().reset(),
  tabs: [
    { id: 'flow', th: 'Flow', icon: '🔀', Panel: FlowPanel },
    { id: 'services', th: 'บริการ', icon: '🌐', Panel: ServicesPanel },
    { id: 'debug', th: 'Debug', icon: '🐞', Panel: DebugPanel },
  ],
  cameras: {
    overview: { pos: [-0.15, 1.42, 1.22], target: [-0.3, 0.86, -0.1], th: 'ภาพรวม' },
    kit: { pos: [0, 1.25, 0.62], target: [0, 0.78, 0], th: 'บอร์ด ESP32' },
    ward: { pos: [-0.6, 1.12, 0.55], target: [-0.84, 0.85, 0.02], th: 'เตียงผู้ป่วย' },
    station: { pos: [-0.3, 1.2, 0.35], target: [-0.42, 1.06, -0.4], th: 'สถานีพยาบาล' },
  },
  Extras: Int3Extras,
  parts: {
    bed: { name: 'เตียงผู้ป่วยและปุ่มเรียก', func: 'ปุ่มแดงบนแผ่นเรียกคือปุ่มบนบอร์ด ไฟเหนือเตียงคือแถบไฟ RGB', pos: [-0.84, 0.95, 0.04] },
    station: { name: 'จอสถานีพยาบาล', func: 'แสดงการเรียกล่าสุดจากแชทพยาบาล สถานะ API และจำนวนแถวในฐานข้อมูล', pos: [-0.42, 1.25, -0.4] },
    server: { name: 'เซิร์ฟเวอร์ฐานข้อมูล', func: 'เก็บทุกการเรียก (เวลา topic payload) ไว้ย้อนดูและวิเคราะห์ สว่างขึ้นเมื่อมีข้อมูลเข้า', pos: [-0.95, 0.92, -0.36] },
  },
  useRuntime: useInt3Runtime,
  cert: {
    topLine: 'Virtual SI Lab · ด่านที่ 3 บูรณาการซอฟต์แวร์',
    title: 'ใบประกาศนักบูรณาการระบบฝึกหัด (บูรณาการซอฟต์แวร์)',
    lines: ['ได้ต่อบอร์ด ESP32 เข้ากับบริการซอฟต์แวร์ด้วย Flow แบบ Node-RED ใช้เงื่อนไขและแปลงข้อมูล', 'จัดการ error ด้วยคิวและการลองใหม่ และทดสอบระบบเรียกพยาบาลอัตโนมัติจนผ่าน'],
    careerLine: 'สาย System Integrator & Integration Engineer',
  },
}

export default function Int3Page() {
  return <S3LabPage def={INT3} />
}
export function Int3Summary() {
  return <S3Summary def={INT3} />
}
