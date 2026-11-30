/** AV Stage 3 — Simulation & Evaluation: design stage lighting in simulation, check it on the real kit. */
import { S3LabPage } from '../../framework/S3LabPage'
import { S3Summary } from '../../framework/S3Summary'
import type { S3LabDef } from '../../framework/types'
import { Av3Extras } from './Extras'
import { MISSIONS, QUIZ } from './missions'
import { DesignPanel, MeasurePanel, ShowPanel } from './panels'
import { useAv3, useAv3Runtime, type Av3State } from './state'

export { QUIZ }

export const AV3: S3LabDef<Av3State> = {
  id: 'av3',
  career: 'av',
  route: 'av3',
  summaryRoute: 'av3summary',
  name: 'AV Lab · Simulation & Evaluation',
  place: 'เวทีจำลองการแสดง',
  accent: 'fuchsia',
  accentHex: '#e879f9',
  hello: 'ก่อนยกไฟขึ้นราวเวทีจริง วิศวกรระบบภาพและเสียงออกแบบแสงในโลกจำลองก่อน วันนี้น้องจะจัดไฟเวที ประเมินกับสเปกของลูกค้า พิสูจน์แบบจำลองด้วยการวัดจริง และเล่นคิวไฟบนอุปกรณ์จริง',
  kitUse: 'แถบไฟ RGB บนบอร์ดคือไฟเวที เซนเซอร์แสง LDR คือเครื่องวัดแสง และบัซเซอร์คือเสียงบี๊บบอกคิว ส่งสีจากเว็บแล้วแถบไฟจริงเปลี่ยนตาม ฉากหลังของเวที 3D ก็เปลี่ยนตามสีที่บอร์ดรายงานกลับมา',
  missions: MISSIONS,
  quiz: QUIZ,
  useLabState: () => useAv3(),
  resetLabState: () => useAv3.getState().reset(),
  tabs: [
    { id: 'design', th: 'ออกแบบไฟ', icon: '🎨', Panel: DesignPanel },
    { id: 'measure', th: 'วัดของจริง', icon: '📏', Panel: MeasurePanel },
    { id: 'show', th: 'โชว์', icon: '🎬', Panel: ShowPanel },
  ],
  cameras: {
    overview: { pos: [0.05, 1.42, 1.22], target: [0, 0.86, -0.05], th: 'ภาพรวม' },
    stage: { pos: [-0.62, 1.12, 0.5], target: [-0.85, 0.84, -0.05], th: 'เวทีจำลอง' },
    kit: { pos: [0, 1.25, 0.62], target: [0, 0.78, 0], th: 'บอร์ด ESP32' },
    strip: { pos: [0.1, 1.02, 0.6], target: [0.08, 0.78, 0.12], th: 'แถบไฟและเซนเซอร์แสง' },
  },
  Extras: Av3Extras,
  parts: {
    stage: { name: 'เวทีจำลอง (ย่อส่วน 8 × 4 ม.)', func: 'พื้นเวทีระบายสีตามความสว่างที่แบบจำลองคำนวณ ฉากหลังเปลี่ยนสีตามแถบไฟ RGB จริง', pos: [-0.85, 0.82, -0.05] },
    truss: { name: 'ราวแขวนไฟ (สูง 6 ม.)', func: 'ไฟเวทีแขวนอยู่บนราวหน้าเวที กรวยแสงแสดงทิศที่ไฟแต่ละดวงเล็ง', pos: [-0.85, 1.1, 0.1] },
  },
  useRuntime: useAv3Runtime,
  cert: {
    topLine: 'Virtual AV Lab · ด่านที่ 3 การจำลองและประเมินระบบ',
    title: 'ใบประกาศนักวิศวกรระบบภาพและเสียงฝึกหัด (จำลองและประเมินระบบ)',
    lines: ['ได้ออกแบบไฟเวทีในแบบจำลอง ประเมินความสว่างและความสม่ำเสมอกับสเปก', 'ปรับเทียบแบบจำลองด้วยการวัดจริง และทดสอบคิวไฟกับ latency บนอุปกรณ์จริง'],
    careerLine: 'สาย Audio-Visual & Show Control Systems Engineer',
  },
}

export default function Av3Page() {
  return <S3LabPage def={AV3} />
}
export function Av3Summary() {
  return <S3Summary def={AV3} />
}
