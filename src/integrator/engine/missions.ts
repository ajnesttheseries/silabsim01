/** System Integrator lab (stage 1: Hardware Integration) — missions, guided steps and quizzes (Thai). */
import type { QuizQuestion } from '../../engine/quiz'
import { CAN_KBPS, JOINT_MAP, JOINT_TH, JOINTS, POWER_SPEC, type DeviceId, type JointId, type PowerDev, type Rail, type SysConfig, type SystemStatus } from './system'

export interface IntCtx {
  tutorial: { seenIntro?: boolean }
  found: string[]
  miniQuizCorrect: number
  cfg: SysConfig
  st: SystemStatus
  testCheckpoints: boolean[]
  testScore: { score: number; total: number } | null
  finalDone: boolean
}

export interface IntObjective {
  id: string
  th: string
  check: (c: IntCtx) => boolean
}
export interface IntMission {
  id: number
  title: string
  short: string
  minutes: number
  intro: string
  objectives: IntObjective[]
  theory: { title: string; body: string[]; formula?: string }
  hints: [string, string]
}

export const DEVICE_INFO: Record<DeviceId, { nameTh: string; func: string; caution: string }> = {
  controller: { nameTh: 'บอร์ดควบคุมหลัก', func: 'สมองของหุ่น สั่งมอเตอร์ทุกตัวผ่านบัส CAN และอ่านเซนเซอร์ผ่านบัส I2C', caution: 'ใช้ไฟ 5V เท่านั้น ต่อ 12V หรือ 24V จะไหม้ทันที' },
  powerBoard: { nameTh: 'แผงจ่ายไฟ', func: 'แปลงไฟ 24V จากแบตเตอรี่เป็นราง 12V (มอเตอร์) และราง 5V (บอร์ดและกล้อง) มีฟิวส์ป้องกัน', caution: 'ราง 12V จ่ายได้ 10 A ราง 5V จ่ายได้ 3 A ใช้เกินไฟจะตก' },
  battery: { nameTh: 'แบตเตอรี่ 24V', func: 'แหล่งพลังงานของทั้งหุ่น', caution: 'ห้ามต่ออุปกรณ์เข้าไฟ 24V ตรง ๆ ถ้าอุปกรณ์ไม่ได้ออกแบบมาสำหรับ 24V' },
  camera: { nameTh: 'กล้องที่หัว', func: 'ให้หุ่นมองเห็นเด็ก ๆ', caution: 'ใช้ไฟ 5V' },
  estop: { nameTh: 'ปุ่มหยุดฉุกเฉิน (E-stop)', func: 'กดแล้วหุ่นต้องหยุดขยับทันที เพื่อความปลอดภัยของเด็ก ๆ', caution: 'ต้องตัดไฟมอเตอร์ แต่ไม่ควรตัดไฟสมอง' },
  shoulderR: { nameTh: 'มอเตอร์ไหล่ขวา', func: 'ยกแขนขวา ใช้โบกมือทักทาย', caution: 'มาจากโรงงานด้วย ID 1 เหมือนกันทุกตัว ต้องตั้ง ID ใหม่' },
  shoulderL: { nameTh: 'มอเตอร์ไหล่ซ้าย', func: 'ยกแขนซ้าย', caution: 'มาจากโรงงานด้วย ID 1 ต้องตั้ง ID ใหม่' },
  hipR: { nameTh: 'มอเตอร์สะโพกขวา', func: 'ก้าวขาขวา', caution: 'มาจากโรงงานด้วย ID 1 ต้องตั้ง ID ใหม่' },
  hipL: { nameTh: 'มอเตอร์สะโพกซ้าย', func: 'ก้าวขาซ้าย', caution: 'มาจากโรงงานด้วย ID 1 ต้องตั้ง ID ใหม่' },
  kneeR: { nameTh: 'มอเตอร์เข่าขวา', func: 'งอเข่าขวา', caution: 'มาจากโรงงานด้วย ID 1 ต้องตั้ง ID ใหม่' },
  kneeL: { nameTh: 'มอเตอร์เข่าซ้าย', func: 'งอเข่าซ้าย เป็นตัวสุดท้ายของสาย CAN', caution: 'มาจากผู้ผลิตอื่น ตั้งความเร็วบัสไว้ 250 kbps ไม่ตรงกับตัวอื่น' },
  imuTorso: { nameTh: 'เซนเซอร์ทรงตัว (IMU) ลำตัว', func: 'บอกว่าหุ่นเอียงไปทางไหน', caution: 'ที่อยู่ I2C 0x68' },
  imuHead: { nameTh: 'เซนเซอร์ทรงตัว (IMU) หัว', func: 'บอกว่าหัวหันไปทางไหน', caution: 'รุ่นเดียวกับตัวที่ลำตัว ที่อยู่ 0x68 ซ้ำกัน! มีจัมเปอร์เปลี่ยนเป็น 0x69' },
  temp: { nameTh: 'เซนเซอร์อุณหภูมิแบตเตอรี่', func: 'เฝ้าดูว่าแบตเตอรี่ร้อนเกินหรือไม่', caution: 'ที่อยู่ I2C 0x48' },
  touch: { nameTh: 'เซนเซอร์สัมผัสที่มือขวา', func: 'รู้ว่ามีเด็กแตะมือ', caution: 'ที่อยู่ I2C 0x5A' },
}

export const INT_FIND_LIST: DeviceId[] = ['controller', 'powerBoard', 'battery', 'shoulderR', 'kneeL', 'imuHead', 'touch', 'estop']
export const INT_FIND_TARGET = 5

export const INT_MISSIONS: IntMission[] = [
  {
    id: 0,
    title: 'เปิดห้องประกอบหุ่น',
    short: 'แนะนำแล็บ',
    minutes: 1,
    intro: 'NOVA-1 ประกอบจากชิ้นส่วนหลายยี่ห้อ ทุกชิ้นดีอยู่แล้ว แต่ยังไม่ "คุยกัน" น้องคือวิศวกรบูรณาการ ที่ทำให้ทุกชิ้นทำงานร่วมกันจนหุ่นพร้อมขึ้นโชว์ให้เด็ก ๆ',
    objectives: [{ id: 'intro', th: 'อ่านแนะนำแล็บแล้วกด "เริ่มเลย"', check: (c) => !!c.tutorial.seenIntro }],
    theory: {
      title: 'วิศวกรบูรณาการระบบทำอะไร',
      body: [
        'ระบบจริงประกอบจากอุปกรณ์หลายผู้ผลิต แต่ละตัวมีแรงดันไฟ วิธีสื่อสาร และการตั้งค่าของตัวเอง',
        'วิศวกรบูรณาการทำให้ทุกชิ้นใช้ไฟถูก คุยภาษาเดียวกัน ไม่ชนกัน และปลอดภัย',
        'ด่านที่ 1 "บูรณาการฮาร์ดแวร์": เชื่อมเซนเซอร์และเครื่องจักรเข้าด้วยกัน ให้ฮาร์ดแวร์คุยกันรู้เรื่อง',
      ],
    },
    hints: ['อ่านหน้าต่างแนะนำให้ครบ แล้วกด "เริ่มเลย"', 'ลากบนฉากเพื่อหมุนกล้อง'],
  },
  {
    id: 1,
    title: 'รู้จักระบบในตัวหุ่น',
    short: 'รู้จักระบบ',
    minutes: 3,
    intro: 'แตะชิ้นส่วนที่มีลูกศรชี้ แล้วอ่านการ์ด จะรู้ว่าแต่ละชิ้นทำอะไร และต้องระวังอะไร',
    objectives: [
      { id: 'find', th: `แตะดูชิ้นส่วนอย่างน้อย ${INT_FIND_TARGET} อย่าง`, check: (c) => c.found.length >= INT_FIND_TARGET },
      { id: 'quiz', th: 'ตอบ Mini quiz ถูกครบ 3 ข้อ', check: (c) => c.miniQuizCorrect >= 3 },
    ],
    theory: {
      title: '3 เส้นทางในตัวหุ่น',
      body: ['ไฟ: แบตเตอรี่ 24V → แผงจ่ายไฟ → ราง 12V (มอเตอร์) และราง 5V (สมองและกล้อง)', 'คำสั่งมอเตอร์: บอร์ดควบคุม → บัส CAN → มอเตอร์ 6 ตัว (ต่อพ่วงเป็นสายเดียว)', 'ข้อมูลเซนเซอร์: เซนเซอร์ 4 ตัว → บัส I2C → บอร์ดควบคุม'],
    },
    hints: ['แตะชิ้นส่วนที่มีลูกศรสีเหลือง', 'คำตอบ Mini quiz อยู่ในการ์ดของแต่ละชิ้น'],
  },
  {
    id: 2,
    title: 'จ่ายไฟให้ถูกแรงดัน',
    short: 'ระบบไฟ',
    minutes: 3,
    intro: 'ต่อไฟให้ทุกชิ้นตามที่มันต้องการ และเลือกฟิวส์ให้พอดี ต่อผิดได้ ระบบจะบอกว่าเกิดอะไรขึ้น',
    objectives: [
      { id: 'servos', th: 'มอเตอร์ 6 ตัวได้ไฟ 12V', check: (c) => c.st.power.ok('servos') },
      { id: 'controller', th: 'บอร์ดควบคุมได้ไฟ 5V', check: (c) => c.st.power.ok('controller') },
      { id: 'camera', th: 'กล้องได้ไฟ 5V', check: (c) => c.st.power.ok('camera') },
      { id: 'fuse', th: 'เลือกฟิวส์ราง 12V ให้พอดี', check: (c) => c.st.power.fuse.state === 'ok' },
    ],
    theory: {
      title: 'แรงดันไฟและฟิวส์',
      formula: 'กระแสปกติ < ฟิวส์ ≤ ที่สายทนได้',
      body: [
        'อุปกรณ์แต่ละตัวออกแบบมาสำหรับแรงดันหนึ่ง: ไฟสูงเกินทำให้ไหม้ ไฟต่ำเกินทำให้ทำงานไม่ได้',
        'มอเตอร์ 6 ตัว × 1.2 A = 7.2 A ฟิวส์ต้องใหญ่กว่านี้ ไม่เช่นนั้นจะขาดตอนหุ่นเต้น',
        'แต่ฟิวส์ต้องไม่ใหญ่กว่าที่สายทนได้ (12 A) เพราะถ้าลัดวงจร สายจะไหม้ก่อนฟิวส์ขาด',
      ],
    },
    hints: ['มอเตอร์ใช้ 12V ส่วนบอร์ดควบคุมและกล้องใช้ 5V', 'ฟิวส์ 10 A: มากกว่า 7.2 A และไม่เกิน 12 A'],
  },
  {
    id: 3,
    title: 'ให้มอเตอร์คุยกันรู้เรื่อง (บัส CAN)',
    short: 'บัส CAN',
    minutes: 4,
    intro: 'มอเตอร์ 6 ตัวต่อพ่วงกันเป็นสายเดียว แต่ทุกตัวมาจากโรงงานด้วย ID 1 เหมือนกัน ต้องตั้ง ID ให้ตรงตารางของโปรแกรม ตั้งความเร็วให้ตรงกัน และใส่ตัวต้านทานที่ปลายสาย',
    objectives: [
      { id: 'ids', th: 'ตั้ง ID มอเตอร์ทุกตัวตรงตามตาราง (1–6)', check: (c) => c.st.can.idsMapped },
      { id: 'speed', th: `ทุกตัวใช้ความเร็วบัสเดียวกัน ${CAN_KBPS} kbps`, check: (c) => c.st.can.speedOk },
      { id: 'term', th: 'ตัวต้านทาน 120 Ω ที่ปลายสายทั้งสองข้าง (วัดได้ 60 Ω)', check: (c) => c.st.can.term === 'ok' },
      { id: 'all', th: 'มอเตอร์ทั้ง 6 ตัวตอบกลับ', check: (c) => c.st.can.allOk },
    ],
    theory: {
      title: 'บัส CAN: สายเดียวคุยได้หลายตัว',
      formula: '120 Ω ∥ 120 Ω = 60 Ω',
      body: [
        'บัสคืออุปกรณ์หลายตัวต่อพ่วงบนสายเดียวกัน ทุกตัวได้ยินทุกข้อความ จึงต้องมี ID ไม่ซ้ำกัน',
        'โปรแกรมเขียนไว้ว่า ID 1 = ไหล่ขวา ถ้าตั้งสลับ คำสั่งโบกมือจะไปขยับขาแทน',
        'ทุกตัวต้องตั้งความเร็ว (bitrate) เท่ากัน ไม่เช่นนั้นจะฟังกันไม่รู้เรื่อง',
        'ปลายสายทั้งสองข้างต้องมีตัวต้านทาน 120 Ω กันสัญญาณสะท้อน วัดระหว่างสาย H กับ L ต้องได้ 60 Ω',
      ],
    },
    hints: ['ปลายสายคือบอร์ดควบคุม กับมอเตอร์เข่าซ้าย (ตัวสุดท้าย)', 'ID: ไหล่ขวา 1 · ไหล่ซ้าย 2 · สะโพกขวา 3 · สะโพกซ้าย 4 · เข่าขวา 5 · เข่าซ้าย 6 และเข่าซ้ายต้องเปลี่ยนเป็น 500 kbps'],
  },
  {
    id: 4,
    title: 'ให้เซนเซอร์ส่งข้อมูลได้ (บัส I2C)',
    short: 'บัส I2C',
    minutes: 3,
    intro: 'เซนเซอร์ 4 ตัวต่อกับบอร์ดควบคุมด้วยบัส I2C แต่ตอนนี้อ่านไม่ได้สักตัว ต้องหาว่าทำไม',
    objectives: [
      { id: 'pullup', th: 'เปิดตัวต้านทาน pull-up ของบัส I2C', check: (c) => c.cfg.pullup },
      { id: 'addr', th: 'ไม่มีที่อยู่ซ้ำกัน', check: (c) => c.cfg.pullup && !c.st.i2c.conflict && c.st.i2c.sensors.every((s) => s.state !== 'off') },
      { id: 'all', th: 'บอร์ดควบคุมพบเซนเซอร์ครบ 4 ตัว', check: (c) => c.st.i2c.allOk },
    ],
    theory: {
      title: 'บัส I2C และที่อยู่',
      body: [
        'I2C ใช้สายแค่ 2 เส้น (SDA ข้อมูล, SCL สัญญาณนาฬิกา) ต่อเซนเซอร์ได้หลายตัว',
        'สายต้องมีตัวต้านทาน pull-up ดึงขึ้นไว้ ถ้าไม่มี สัญญาณจะลอยและอ่านไม่ได้เลย',
        'เซนเซอร์แต่ละตัวมีที่อยู่ (address) ถ้าใช้รุ่นเดียวกัน 2 ตัว ที่อยู่จะซ้ำ ต้องเปลี่ยนด้วยจัมเปอร์',
      ],
    },
    hints: ['เปิด pull-up ที่บอร์ดควบคุมก่อน แล้วดูผลสแกน', 'IMU ที่หัวใช้ 0x68 ซ้ำกับตัวที่ลำตัว ต่อจัมเปอร์ให้เป็น 0x69'],
  },
  {
    id: 5,
    title: 'ภารกิจท้าทาย: NOVA-1 พร้อมขึ้นโชว์',
    short: 'พร้อมโชว์',
    minutes: 4,
    intro: 'ก่อนให้หุ่นเล่นกับเด็ก ๆ ต้องผ่านการทดสอบระบบรวม 4 ข้อ: เปิดเครื่องไม่ไฟตก ทุกชิ้นตอบกลับ ปุ่มหยุดฉุกเฉินปลอดภัย และโบกมือทักทายเมื่อเด็กแตะมือ',
    objectives: [{ id: 'test', th: 'ผ่านการทดสอบระบบรวมครบ 4 ข้อ', check: (c) => !!c.testScore && c.testScore.score >= c.testScore.total }],
    theory: {
      title: 'ทดสอบระบบรวม (Integration Test)',
      body: [
        'แต่ละชิ้นทำงานได้ ไม่ได้แปลว่าทั้งระบบทำงานได้ ต้องทดสอบตอนทำงานพร้อมกันจริง',
        'มอเตอร์ตอนออกตัวกินไฟมากกว่าตอนหมุนปกติ (3 A เทียบกับ 1.2 A) ถ้าออกตัวพร้อมกันทั้ง 6 ตัว ไฟจะตก',
        'ปุ่มหยุดฉุกเฉินควรตัดไฟมอเตอร์ แต่ให้สมองยังเปิดอยู่ เพื่อรายงานและเริ่มใหม่ได้อย่างปลอดภัย',
      ],
    },
    hints: ['ต่อ E-stop ที่ราง 12V ของมอเตอร์ และเปิด "ออกตัวทีละตัว" ที่แผงจ่ายไฟ', 'ถ้าข้อ "โบกมือ" ไม่ผ่าน ให้ตรวจ ID ไหล่ขวาต้องเป็น 1'],
  },
  {
    id: 6,
    title: 'ภารกิจสุดท้าย: แบบทดสอบ',
    short: 'แบบทดสอบ',
    minutes: 3,
    intro: 'ทบทวน 5 ข้อ แล้วรับใบประกาศนักวิศวกรบูรณาการระบบฝึกหัด',
    objectives: [{ id: 'quiz', th: 'ทำแบบทดสอบครบ 5 ข้อ', check: (c) => c.finalDone }],
    theory: {
      title: 'เส้นทางของวิศวกรบูรณาการระบบอัจฉริยะ',
      body: ['ด้านที่ 1 บูรณาการฮาร์ดแวร์: สิ่งที่ทำวันนี้', 'ด้านที่ 2 บูรณาการปัญญาประดิษฐ์: ฝังสมองกลให้เครื่องจักรตัดสินใจเองได้', 'ด้านที่ 3 บูรณาการซอฟต์แวร์: เขียนโปรแกรมให้ทุกส่วนทำงานประสานกัน'],
    },
    hints: ['อ่านคำอธิบายหลังตอบแต่ละข้อ', 'ทบทวนได้จากปุ่ม "ทฤษฎี"'],
  },
]

export function intObjectives(m: IntMission, c: IntCtx): Record<string, boolean> {
  return Object.fromEntries(m.objectives.map((o) => [o.id, o.check(c)]))
}

export const INT_MINI_QUIZ: QuizQuestion[] = [
  { id: 'in-m-power', topic: 'ระบบไฟ', q: 'บอร์ดควบคุมใช้ไฟ 5V ถ้าต่อเข้าราง 12V จะเกิดอะไรขึ้น?', choices: ['ทำงานเร็วขึ้น', 'วงจรไหม้', 'ไม่มีผลอะไร', 'ประหยัดไฟ'], answer: 1, explain: 'แรงดันสูงเกินพิกัดทำให้ชิ้นส่วนอิเล็กทรอนิกส์เสียหายทันที' },
  { id: 'in-m-bus', topic: 'บัส', q: 'ทำไมมอเตอร์ทุกตัวบนบัส CAN ต้องมี ID ไม่ซ้ำกัน?', choices: ['เพื่อความสวยงาม', 'เพราะทุกตัวได้ยินทุกข้อความ ID บอกว่าคำสั่งนี้ของใคร', 'เพื่อประหยัดไฟ', 'ไม่จำเป็น'], answer: 1, explain: 'บัสคือสายเดียวที่ทุกตัวต่อร่วมกัน ID จึงเหมือนชื่อของแต่ละตัว' },
  { id: 'in-m-estop', topic: 'ความปลอดภัย', q: 'ปุ่มหยุดฉุกเฉินที่ดีควรทำอะไร?', choices: ['ปิดกล้อง', 'ตัดไฟมอเตอร์ให้หยุดขยับทันที', 'เปิดเพลง', 'รีสตาร์ทหุ่น'], answer: 1, explain: 'สิ่งที่อันตรายคือการเคลื่อนไหว จึงต้องตัดไฟมอเตอร์ก่อน' },
]

export const INT_FINAL_QUIZ: QuizQuestion[] = [
  { id: 'in-q-fuse', topic: 'ฟิวส์', q: 'มอเตอร์ใช้กระแสรวม 7.2 A สายไฟทนได้ 12 A ควรใช้ฟิวส์ขนาดเท่าไร?', choices: ['5 A', '10 A', '20 A', '30 A'], answer: 1, explain: 'ฟิวส์ต้องมากกว่ากระแสปกติ (ไม่ขาดเอง) และไม่เกินที่สายทนได้ (สายไม่ไหม้ก่อนฟิวส์)' },
  { id: 'in-q-term', topic: 'บัส CAN', q: 'วัดความต้านทานระหว่างสาย CAN-H กับ CAN-L ได้ 120 Ω หมายความว่าอะไร?', choices: ['ถูกต้องแล้ว', 'มีตัวต้านทานปลายสายแค่ข้างเดียว ขาดอีกข้าง', 'มีตัวต้านทาน 3 ตัว', 'สายขาด'], answer: 1, explain: 'ปลายสายสองข้างต้องมี 120 Ω ข้างละตัว ต่อขนานกันจึงวัดได้ 60 Ω' },
  { id: 'in-q-addr', topic: 'บัส I2C', q: 'ใช้เซนเซอร์รุ่นเดียวกัน 2 ตัวบนบัส I2C เดียวกัน ต้องทำอะไร?', choices: ['ไม่ต้องทำอะไร', 'เปลี่ยนที่อยู่ของตัวหนึ่ง (เช่น ด้วยจัมเปอร์) ให้ไม่ซ้ำกัน', 'ตัดสาย SDA ออก', 'ใช้ไฟ 12V'], answer: 1, explain: 'ที่อยู่ซ้ำทำให้ตอบพร้อมกันจนข้อมูลชนกัน' },
  { id: 'in-q-inrush', topic: 'ระบบไฟ', q: 'ทำไมหุ่นรีสตาร์ทตอนมอเตอร์ทุกตัวออกตัวพร้อมกัน?', choices: ['โปรแกรมผิด', 'กระแสตอนออกตัวสูงกว่าปกติ รวมกันเกินที่ตัวแปลงไฟจ่ายได้ ไฟจึงตก', 'มอเตอร์เสีย', 'ไม่มีสาเหตุ'], answer: 1, explain: 'แก้ได้โดยให้มอเตอร์ออกตัวทีละตัว (soft start) หรือใช้ตัวแปลงไฟที่ใหญ่ขึ้น' },
  { id: 'in-q-map', topic: 'การตั้งค่า', q: 'ID ทุกตัวไม่ซ้ำกันแล้ว แต่สั่งโบกมือแล้วขาขยับแทน เกิดจากอะไร?', choices: ['มอเตอร์เสีย', 'ID ไม่ตรงกับตารางที่โปรแกรมใช้ (ID 1 ต้องเป็นไหล่ขวา)', 'ไฟไม่พอ', 'เซนเซอร์เสีย'], answer: 1, explain: 'ฮาร์ดแวร์กับซอฟต์แวร์ต้องตกลงกันด้วยเอกสารเดียวกัน (ตารางการต่อ) นี่คือหัวใจของงานบูรณาการ' },
]

/* ---------------- guided steps ---------------- */
export interface IntGuideStep {
  id: string
  kind: 'info' | 'select' | 'rail' | 'fuse' | 'id' | 'kbps' | 'term' | 'pullup' | 'jumper' | 'estop' | 'soft' | 'test' | 'observe'
  title: string
  why: string
  device?: DeviceId
  power?: PowerDev
  rail?: Rail
  joint?: JointId
  value?: number
  ctrl?: boolean
  camera?: 'overview' | 'chest' | 'legs' | 'head'
  panel?: 'mission' | 'power' | 'can' | 'i2c' | 'test'
  observe?: 'miniQuiz' | 'quiz'
  check: (c: IntCtx) => boolean
}

const JOINT_CAM: Record<JointId, IntGuideStep['camera']> = { shoulderR: 'chest', shoulderL: 'chest', hipR: 'legs', hipL: 'legs', kneeR: 'legs', kneeL: 'legs' }

export function intGuideSteps(mission: number): IntGuideStep[] {
  switch (mission) {
    case 0:
      return [{ id: 'm0', kind: 'info', title: 'อ่านแนะนำแล็บแล้วกด "เริ่มเลย"', why: 'จากนั้นโหมดพาทำจะชี้จุดที่ต้องแตะทีละขั้น', check: (c) => !!c.tutorial.seenIntro }]
    case 1:
      return [
        ...(['controller', 'powerBoard', 'shoulderR', 'imuHead', 'estop'] as DeviceId[]).map<IntGuideStep>((d) => ({
          id: `m1-${d}`,
          kind: 'select',
          device: d,
          title: `แตะ "${DEVICE_INFO[d].nameTh}" ที่ลูกศรชี้`,
          why: DEVICE_INFO[d].func,
          camera: d === 'imuHead' ? 'head' : d === 'estop' ? 'overview' : 'chest',
          check: (c) => c.found.includes(d) || c.found.length >= INT_FIND_TARGET,
        })),
        { id: 'm1-quiz', kind: 'observe', observe: 'miniQuiz', title: 'ตอบ Mini quiz 3 ข้อในแผงภารกิจ', why: 'ทบทวนสิ่งที่อ่านในการ์ด', panel: 'mission', check: (c) => c.miniQuizCorrect >= 3 },
      ]
    case 2:
      return [
        ...(['servos', 'controller', 'camera'] as PowerDev[]).map<IntGuideStep>((p) => ({
          id: `rail-${p}`,
          kind: 'rail',
          power: p,
          rail: POWER_SPEC[p].need,
          device: p === 'servos' ? 'shoulderR' : p,
          title: `ต่อ${POWER_SPEC[p].nameTh}เข้าราง ${POWER_SPEC[p].need}`,
          why: p === 'servos' ? 'มอเตอร์ต้องการ 12V จึงมีแรงพอยกแขนขา' : `${POWER_SPEC[p].nameTh}ใช้ 5V ถ้าได้ไฟสูงกว่านี้จะไหม้`,
          camera: p === 'camera' ? 'head' : 'chest',
          check: (c) => c.st.power.ok(p),
        })),
        { id: 'fuse', kind: 'fuse', value: 10, device: 'powerBoard', title: 'เลือกฟิวส์ราง 12V ขนาด 10 A', why: 'มอเตอร์ใช้ 7.2 A ฟิวส์ต้องใหญ่กว่านี้ แต่ไม่เกินที่สายทนได้ 12 A', camera: 'chest', check: (c) => c.st.power.fuse.state === 'ok' },
      ]
    case 3:
      return [
        ...JOINTS.map<IntGuideStep>((j) => ({
          id: `id-${j}`,
          kind: 'id',
          joint: j,
          device: j,
          value: JOINT_MAP[j],
          title: `ตั้ง ID ${JOINT_TH[j]} = ${JOINT_MAP[j]}`,
          why: j === 'shoulderR' ? 'โปรแกรมเขียนไว้ว่า ID 1 คือไหล่ขวา (ใช้โบกมือ)' : 'แต่ละตัวต้องมี ID ไม่ซ้ำ และตรงกับตารางของโปรแกรม',
          camera: JOINT_CAM[j],
          check: (c) => c.cfg.nodes[j].id === JOINT_MAP[j],
        })),
        { id: 'kbps', kind: 'kbps', joint: 'kneeL', device: 'kneeL', value: CAN_KBPS, title: 'เปลี่ยนความเร็วบัสของเข่าซ้ายเป็น 500 kbps', why: 'มอเตอร์ตัวนี้มาจากผู้ผลิตอื่น ตั้งไว้ 250 kbps ต้องเท่ากับตัวอื่น', camera: 'legs', check: (c) => c.cfg.nodes.kneeL.kbps === CAN_KBPS },
        { id: 'term-ctrl', kind: 'term', ctrl: true, device: 'controller', title: 'เปิดตัวต้านทานปลายสายที่บอร์ดควบคุม', why: 'บอร์ดควบคุมคือปลายสายข้างแรก', camera: 'chest', check: (c) => c.cfg.ctrlTerm },
        { id: 'term-end', kind: 'term', joint: 'kneeL', device: 'kneeL', title: 'เปิดตัวต้านทานปลายสายที่เข่าซ้าย', why: 'เข่าซ้ายคือตัวสุดท้ายของสาย จึงเป็นปลายสายอีกข้าง', camera: 'legs', check: (c) => c.cfg.nodes.kneeL.term },
      ]
    case 4:
      return [
        { id: 'pullup', kind: 'pullup', device: 'controller', title: 'เปิด pull-up ของบัส I2C ที่บอร์ดควบคุม', why: 'ไม่มี pull-up สาย SDA/SCL จะลอย อ่านเซนเซอร์ไม่ได้สักตัว', camera: 'chest', check: (c) => c.cfg.pullup },
        { id: 'jumper', kind: 'jumper', device: 'imuHead', title: 'ต่อจัมเปอร์ที่ IMU หัว ให้ที่อยู่เป็น 0x69', why: 'IMU สองตัวเป็นรุ่นเดียวกัน ที่อยู่ 0x68 ซ้ำกัน ข้อมูลชนกัน', camera: 'head', check: (c) => c.cfg.headJumper },
        { id: 'scan', kind: 'info', title: 'ดูผลสแกน: พบเซนเซอร์ครบ 4 ตัว', why: 'ที่อยู่ 0x48, 0x5A, 0x68, 0x69', panel: 'i2c', check: (c) => c.st.i2c.allOk },
      ]
    case 5:
      return [
        { id: 'estop', kind: 'estop', device: 'estop', title: 'ต่อปุ่มหยุดฉุกเฉินให้ตัดไฟราง 12V ของมอเตอร์', why: 'มอเตอร์หยุดทันที แต่สมองยังเปิดอยู่ รายงานผลและเริ่มใหม่ได้', camera: 'overview', check: (c) => c.cfg.estop === 'servoRail' },
        { id: 'soft', kind: 'soft', device: 'powerBoard', title: 'เปิด "ออกตัวทีละตัว" ที่แผงจ่ายไฟ', why: 'ออกตัวพร้อมกัน 6 × 3 A = 18 A เกิน 10 A ไฟตก ออกตัวทีละตัวใช้แค่ 9 A', camera: 'chest', check: (c) => c.cfg.softStart },
        { id: 'test', kind: 'test', title: 'กด "🧪 ทดสอบระบบรวม"', why: 'ทดสอบทั้ง 4 ข้อพร้อมกัน แบบที่วิศวกรทำก่อนส่งงานจริง', panel: 'test', check: (c) => !!c.testScore && c.testScore.score >= c.testScore.total },
      ]
    case 6:
      return [{ id: 'quiz', kind: 'observe', observe: 'quiz', title: 'ทำแบบทดสอบ 5 ข้อในแผงภารกิจ', why: 'ทุกข้อมีคำอธิบายหลังตอบ', panel: 'mission', check: (c) => c.finalDone }]
    default:
      return []
  }
}

export function intGuide(mission: number, c: IntCtx) {
  const steps = intGuideSteps(mission).map((step) => ({ step, done: step.check(c) }))
  const index = steps.findIndex((s) => !s.done)
  const current = index >= 0 ? steps[index].step : null
  let note: string | null = null
  if (mission === 2) {
    const bad = c.st.power.devs.find((d) => d.state !== 'ok' && d.state !== 'none')
    if (bad) note = bad.message
    else if (c.st.power.fuse.state === 'low' || c.st.power.fuse.state === 'high') note = c.st.power.fuse.message
  }
  if (mission === 3 && c.cfg.ctrlTerm && c.st.can.term !== 'ok' && c.st.can.term !== 'one') note = c.st.can.termMsg
  return { steps, index: index >= 0 ? index : steps.length, total: steps.length, current, note }
}
