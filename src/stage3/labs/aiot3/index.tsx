/** AIoT Stage 3 — Control & Cloud: the smart greenhouse (real ESP32 or the virtual board). */
import { S3LabPage } from '../../framework/S3LabPage'
import { S3Summary } from '../../framework/S3Summary'
import type { S3LabDef } from '../../framework/types'
import { Aiot3Extras } from './Extras'
import { MISSIONS, QUIZ } from './missions'
import { DashboardPanel, RulesPanel, SafetyPanel } from './panels'
import { useAiot3, useAiot3Runtime, type Aiot3State } from './state'

export { QUIZ }

export const AIOT3: S3LabDef<Aiot3State> = {
  id: 'aiot3',
  career: 'aiot',
  route: 'aiot3',
  summaryRoute: 'aiot3summary',
  name: 'AIoT Lab · Control & Cloud',
  place: 'เรือนเพาะชำอัจฉริยะ',
  accent: 'cyan',
  accentHex: '#22d3ee',
  hello: 'เรือนเพาะชำต้องการคนเฝ้าทั้งวัน วันนี้น้องจะเป็นวิศวกร AIoT ที่ต่อบอร์ด ESP32 ขึ้นคลาวด์ ทำแดชบอร์ดบนมือถือ ตั้งกฎให้ระบบดูแลต้นไม้เอง และออกแบบให้ทำงานต่อได้แม้เน็ตล่ม',
  kitUse: 'เซนเซอร์ DHT22 และ LDR บนบอร์ดจริงคือเซนเซอร์ของเรือนเพาะชำ รีเลย์คือพัดลม เซอร์โวคือช่องลมหลังคา และ LED คือไฟปลูก กดในเว็บแล้วของจริงทำตาม เอามือกุมเซนเซอร์แล้วค่าในเว็บเปลี่ยนตาม',
  missions: MISSIONS,
  quiz: QUIZ,
  useLabState: () => useAiot3(),
  resetLabState: () => useAiot3.getState().reset(),
  tabs: [
    { id: 'dash', th: 'แดชบอร์ด', icon: '📊', Panel: DashboardPanel },
    { id: 'rules', th: 'กฎ', icon: '🧠', Panel: RulesPanel },
    { id: 'safe', th: 'กันล่ม', icon: '🛡️', Panel: SafetyPanel },
  ],
  cameras: {
    overview: { pos: [0.05, 1.42, 1.22], target: [0, 0.86, -0.05], th: 'ภาพรวม' },
    kit: { pos: [0, 1.25, 0.62], target: [0, 0.78, 0], th: 'บอร์ด ESP32' },
    greenhouse: { pos: [-0.55, 1.15, 0.6], target: [-0.82, 0.9, -0.05], th: 'เรือนเพาะชำ' },
    phone: { pos: [0.6, 1.15, 0.65], target: [0.9, 1.05, 0.05], th: 'มือถือ' },
  },
  Extras: Aiot3Extras,
  parts: {
    greenhouse: { name: 'เรือนเพาะชำจำลอง', func: 'หลังคาเปิดตามเซอร์โว ไฟปลูกคือ LED พัดลมคือรีเลย์', pos: [-0.82, 1.1, -0.05] },
    cloud: { name: 'คลาวด์ (MQTT Broker)', func: 'ตัวกลางรับส่งข้อความระหว่างบอร์ดกับแอป ตามหัวข้อ silab/ห้อง/up และ /down', pos: [0, 1.62, -0.7] },
    phone: { name: 'แดชบอร์ดบนมือถือ', func: 'แสดงค่าจริงจากบอร์ด และสั่งงานได้จากทุกที่', pos: [0.92, 1.05, 0.05] },
  },
  useRuntime: useAiot3Runtime,
  cert: {
    topLine: 'Virtual AIoT Lab · ด่านที่ 3 ระบบควบคุมและคลาวด์',
    title: 'ใบประกาศนักวิศวกร AIoT ฝึกหัด (ควบคุมผ่านคลาวด์)',
    lines: ['ได้เชื่อมบอร์ด ESP32 ขึ้นคลาวด์ด้วย MQTT สั่งงานจากระยะไกล ทำแดชบอร์ด', 'ตั้งกฎอัตโนมัติ และออกแบบระบบให้ทำงานต่อได้แม้คลาวด์ล่ม'],
    careerLine: 'สาย AIoT & Embedded Control Systems Engineer',
  },
}

export default function Aiot3Page() {
  return <S3LabPage def={AIOT3} />
}
export function Aiot3Summary() {
  return <S3Summary def={AIOT3} />
}
