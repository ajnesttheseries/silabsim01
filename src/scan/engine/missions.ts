/** Digital Twin stage 2 (3D Modeling): scanning a sneaker — missions, guided steps and quizzes (Thai). */
import type { QuizQuestion } from '../../engine/quiz'
import { DETAIL_TRIS, PHONE_MB, PHOTOS_GOOD, reconstruct, type ScanCfg } from './scan'

export type DeviceId = 'phone' | 'turntable' | 'lights' | 'shoe' | 'marker' | 'pc' | 'twin' | 'customer'

export interface ScanCtx {
  tutorial: { seenIntro?: boolean }
  found: string[]
  miniQuizCorrect: number
  cfg: ScanCfg
  testScore: { score: number; total: number } | null
  finalDone: boolean
}

export interface ScanMission {
  id: number
  title: string
  short: string
  minutes: number
  intro: string
  objectives: Array<{ id: string; th: string; check: (c: ScanCtx) => boolean }>
  theory: { title: string; body: string[]; formula?: string }
  hints: [string, string]
}

export const DEVICE_INFO: Record<DeviceId, { nameTh: string; func: string; caution: string }> = {
  phone: { nameTh: 'มือถือถ่ายรูป', func: 'ถ่ายรูปรองเท้ารอบตัวหลายมุม รูปเหล่านี้คือ "วัตถุดิบ" ของโมเดล 3D', caution: 'มุมไหนไม่มีรูป โมเดลตรงนั้นจะเป็นรูโหว่' },
  turntable: { nameTh: 'แท่นหมุน + ฉากพื้นเรียบ', func: 'หมุนรองเท้าทีละนิดให้ถ่ายครบรอบ และฉากเรียบช่วยให้ AI แยกรองเท้าออกจากพื้นหลัง', caution: 'ถ่ายบนโต๊ะรก ๆ ของบนโต๊ะจะติดมาในโมเดล' },
  lights: { nameTh: 'ไฟซอฟต์บ็อกซ์', func: 'ให้แสงนุ่มรอบด้าน ไม่มีเงาแข็งหรือจุดสะท้อน', caution: 'แฟลชหรือแดดจัดทำให้แสงสะท้อนและเงาติดอยู่ในสีของโมเดล' },
  shoe: { nameTh: 'รองเท้าผ้าใบตัวจริง', func: 'สินค้าที่ร้านอยากให้ลูกค้าหมุนดูและลองวางด้วย AR', caution: 'มีเชือกผูกและโลโก้ที่ต้องเห็นชัดในโมเดล' },
  marker: { nameTh: 'ป้ายวัดขนาด', func: 'ป้ายลายตารางที่รู้ขนาดจริง วางข้างรองเท้า ให้ AI รู้ว่ารองเท้ายาวกี่เซนติเมตร', caution: 'ไม่มีป้าย โมเดลไม่รู้ขนาดจริง' },
  pc: { nameTh: 'คอมพิวเตอร์สร้างโมเดล (AI Photogrammetry)', func: 'หาจุดเดียวกันในหลายรูป คำนวณตำแหน่งกล้อง แล้วสร้างพื้นผิว 3D และระบายสีจากรูป', caution: 'รูปที่ซ้อนกันน้อยเกินไป AI จะต่อไม่ติด' },
  twin: { nameTh: 'โมเดล 3D (ร่างแฝดโฮโลแกรม)', func: 'ผลลัพธ์จากรูปถ่าย แสดงเป็นโฮโลแกรมข้างของจริง เห็นทันทีว่ามีรูหรือข้อบกพร่องตรงไหน', caution: 'ใช้จำลองลูกค้าเปิดดูในแอปในภารกิจที่ 5' },
  customer: { nameTh: 'มือถือลูกค้า (แอปร้าน + AR)', func: 'ลูกค้าหมุนดูรองเท้า 3D และวางบนพื้นห้องตัวเองด้วย AR', caution: 'ไฟล์ใหญ่เกินไปมือถือจะโหลดนานและกระตุก' },
}

export const SCAN_FIND_LIST: DeviceId[] = ['phone', 'turntable', 'lights', 'shoe', 'marker', 'pc', 'twin', 'customer']
export const SCAN_FIND_TARGET = 5

export const SCAN_MISSIONS: ScanMission[] = [
  {
    id: 0,
    title: 'เปิดสตูดิโอสแกน 3D',
    short: 'แนะนำแล็บ',
    minutes: 1,
    intro: 'ร้านรองเท้าออนไลน์อยากให้ลูกค้าหมุนดูรองเท้าแบบ 3D และลองวางบนพื้นห้องด้วย AR น้องคือวิศวกรดิจิทัลทวินที่ต้องเปลี่ยนรองเท้าจริงให้เป็นโมเดล 3D ด้วยแค่มือถือ',
    objectives: [{ id: 'intro', th: 'อ่านแนะนำแล็บแล้วกด "เริ่มเลย"', check: (c) => !!c.tutorial.seenIntro }],
    theory: {
      title: 'สร้างโมเดล 3 มิติจากของจริง',
      body: [
        'แฝดดิจิทัลเริ่มจากร่าง 3D ที่เหมือนของจริงทั้งรูปทรง ขนาด และสี',
        'โฟโตแกรมเมทรี (Photogrammetry): ถ่ายรูปรอบวัตถุหลายสิบรูป แล้วให้ AI คำนวณเป็นโมเดล 3D ใช้ทำเกม หนัง พิพิธภัณฑ์ และร้านค้าออนไลน์',
        'ด่านที่ 2 "สร้างโมเดล 3 มิติ": เนรมิตแฝดดิจิทัลแบบ 3D ขึ้นมาในระบบคอมพิวเตอร์',
      ],
    },
    hints: ['อ่านหน้าต่างแนะนำให้ครบ แล้วกด "เริ่มเลย"', 'ลากบนฉากเพื่อหมุนกล้อง'],
  },
  {
    id: 1,
    title: 'รู้จักสตูดิโอสแกน',
    short: 'รู้จักอุปกรณ์',
    minutes: 3,
    intro: 'แตะอุปกรณ์ที่ลูกศรชี้ แล้วอ่านการ์ด จะรู้ว่ารูปถ่ายธรรมดากลายเป็นโมเดล 3D ได้อย่างไร',
    objectives: [
      { id: 'find', th: `แตะดูอุปกรณ์อย่างน้อย ${SCAN_FIND_TARGET} อย่าง`, check: (c) => c.found.length >= SCAN_FIND_TARGET },
      { id: 'quiz', th: 'ตอบ Mini quiz ถูกครบ 3 ข้อ', check: (c) => c.miniQuizCorrect >= 3 },
    ],
    theory: { title: 'จากรูปถ่ายเป็น 3D', body: ['AI หาจุดเด่นเดียวกัน (เช่น ขอบโลโก้) ที่เห็นในหลายรูป', 'จากตำแหน่งจุดในแต่ละรูป คำนวณย้อนกลับได้ว่ากล้องอยู่ตรงไหน และจุดนั้นอยู่ตรงไหนในอวกาศ 3D', 'ได้จุดเป็นล้านจุด (Point cloud) แล้วต่อเป็นผิว (Mesh) และระบายสีจากรูป (Texture)'] },
    hints: ['แตะอุปกรณ์ที่มีลูกศรสีเหลือง', 'คำตอบ Mini quiz อยู่ในการ์ดของแต่ละชิ้น'],
  },
  {
    id: 2,
    title: 'ถ่ายให้ครบทุกมุม',
    short: 'ถ่ายรูป',
    minutes: 3,
    intro: `ลองถ่ายไปแค่ 8 รูปรอบเดียว โมเดลเลยมีรูโหว่และแหว่ง ถ่ายให้ครบ 3 ระดับ (ต่ำ กลาง บน) ระดับละ ${PHOTOS_GOOD} รูป ให้แต่ละรูปซ้อนกับรูปข้าง ๆ พอ`,
    objectives: [
      { id: 'rings', th: 'ถ่ายครบ 3 ระดับ: ต่ำ (พื้นรองเท้า) กลาง และบน (ช่องใส่เท้า)', check: (c) => c.cfg.rings >= 3 },
      { id: 'overlap', th: `ระดับละ ${PHOTOS_GOOD} รูปขึ้นไป ทุกรูปต่อกันติด`, check: (c) => reconstruct(c.cfg).lostPhotos === 0 },
    ],
    theory: {
      title: 'รูปต้องซ้อนกัน (Overlap)',
      formula: 'มุมห่าง = 360° ÷ จำนวนรูปต่อรอบ',
      body: ['AI ต่อรูปเข้าด้วยกันจากส่วนที่เห็นซ้ำในรูปข้าง ๆ ต้องซ้อนกันราว 60–70%', `${PHOTOS_GOOD} รูปต่อรอบ = ห่างกันรูปละ 15° ซ้อนกันพอ ส่วน 8 รูป = ห่าง 45° ต่อกันไม่ติด`, 'ด้านไหนกล้องไม่เคยเห็น AI ก็สร้างด้านนั้นไม่ได้'],
    },
    hints: ['แตะมือถือ ตั้ง 3 ระดับ และ 24 รูปต่อระดับ', 'ดูโมเดลโฮโลแกรม รูโหว่จะหายเมื่อถ่ายครบ'],
  },
  {
    id: 3,
    title: 'แสงนุ่ม ฉากเรียบ',
    short: 'แสงและฉาก',
    minutes: 2,
    intro: 'โมเดลมีจุดขาวจากแฟลชติดบนผ้า และมีปากกากับแก้วน้ำจากโต๊ะลอยติดมา เปลี่ยนเป็นไฟซอฟต์บ็อกซ์ และวางรองเท้าบนแท่นหมุนพื้นเรียบ',
    objectives: [
      { id: 'light', th: 'สีโมเดลสะอาด ไม่มีแสงสะท้อนหรือเงาติด', check: (c) => c.cfg.lighting === 'softbox' },
      { id: 'clean', th: 'ไม่มีของจากฉากหลังติดมาในโมเดล', check: (c) => c.cfg.backdrop === 'plain' },
    ],
    theory: {
      title: 'สีในโมเดลมาจากรูปถ่ายตรง ๆ',
      body: ['แสงสะท้อนหรือเงาในรูป จะถูก "ระบาย" ติดลงไปในโมเดลด้วย หมุนไปมุมไหนก็ยังเห็นเงาเดิม', 'ไฟนุ่มรอบด้านให้สีจริงของวัตถุ', 'ฉากหลังเรียบ ๆ ช่วยให้ AI รู้ว่าอะไรคือวัตถุ อะไรคือพื้นหลัง'],
    },
    hints: ['แตะไฟ เลือก "ไฟซอฟต์บ็อกซ์" แล้วแตะแท่นหมุน เลือก "แท่นหมุนพื้นเรียบ"', 'แดดจากหน้าต่างก็ให้เงาแข็งเหมือนกัน'],
  },
  {
    id: 4,
    title: 'ย่อขนาดให้มือถือเปิดลื่น',
    short: 'ย่อขนาด',
    minutes: 3,
    intro: `โมเดลละเอียดเต็มมีล้านสามเหลี่ยม ไฟล์ใหญ่เกิน ${PHONE_MB} MB มือถือลูกค้าโหลดนานและกระตุก ลดความละเอียดให้พอดี แต่เชือกผูกกับโลโก้ต้องยังชัด`,
    objectives: [
      { id: 'phone', th: `ไฟล์ไม่เกิน ${PHONE_MB} MB และไม่เกิน 150,000 สามเหลี่ยม`, check: (c) => reconstruct(c.cfg).smoothOnPhone },
      { id: 'detail', th: `ยังเห็นเชือกผูกและโลโก้ชัด (${DETAIL_TRIS.toLocaleString()} สามเหลี่ยมขึ้นไป)`, check: (c) => reconstruct(c.cfg).detailKept },
    ],
    theory: {
      title: 'ลดรูปโมเดล (Decimation) และขนาดภาพสี',
      body: ['โมเดล 3D ประกอบจากสามเหลี่ยมเล็ก ๆ ยิ่งมากยิ่งละเอียดแต่ยิ่งหนัก', 'ลดสามเหลี่ยมตรงที่เรียบ ๆ เก็บไว้ตรงที่มีรายละเอียด', 'ภาพสี (Texture) 4K ใหญ่กว่า 2K ถึง 4 เท่า แต่บนจอมือถือแทบดูไม่ออก', 'ลดมากเกินไป โมเดลเป็นเหลี่ยม เชือกผูกหายเป็นก้อน'],
    },
    hints: ['แตะคอมพิวเตอร์ เลือกความละเอียด "กลาง" และภาพสี 2K', 'ความละเอียด "หยาบ" เล็กสุดแต่รายละเอียดหาย'],
  },
  {
    id: 5,
    title: 'ภารกิจท้าทาย: ขึ้นร้านออนไลน์',
    short: 'ขึ้นร้าน',
    minutes: 4,
    intro: 'ใส่ป้ายวัดขนาด ส่งออกโมเดล แล้วจำลองลูกค้า 5 คนเปิดดูในแอป: หมุนดูรอบ ดูสีและลาย ดูความสะอาดของโมเดล เปิดบนมือถือ และวางบนพื้นด้วย AR ต้องผ่านครบ 5 ข้อ',
    objectives: [{ id: 'shop', th: 'ผ่านการจำลองลูกค้าครบ 5 ข้อ', check: (c) => !!c.testScore && c.testScore.score >= c.testScore.total }],
    theory: {
      title: 'ขนาดจริงและ AR',
      body: ['รูปถ่ายไม่ได้บอกขนาดจริง (รองเท้าเล็กถ่ายใกล้ กับรองเท้ายักษ์ถ่ายไกล ดูเหมือนกัน)', 'ป้ายวัดขนาดที่รู้ความยาวแน่นอน ทำให้ AI ปรับโมเดลให้เท่าของจริง', 'AR (Augmented Reality) วางโมเดลลงในภาพกล้องมือถือ ขนาดต้องถูกต้องลูกค้าจึงเชื่อ'],
    },
    hints: ['แตะป้ายวัดขนาดแล้ววางข้างรองเท้า จากนั้นกดจำลองลูกค้าที่มือถือลูกค้า', 'ถ้าข้ออื่นไม่ผ่าน กลับไปดูภารกิจ 2–4'],
  },
  {
    id: 6,
    title: 'ภารกิจสุดท้าย: แบบทดสอบ',
    short: 'แบบทดสอบ',
    minutes: 3,
    intro: 'ทบทวน 6 ข้อ แล้วรับใบประกาศนักสร้างแฝดดิจิทัล 3 มิติฝึกหัด',
    objectives: [{ id: 'quiz', th: 'ทำแบบทดสอบครบ 6 ข้อ', check: (c) => c.finalDone }],
    theory: { title: 'เส้นทางของวิศวกรดิจิทัลทวิน', body: ['ด้านที่ 1 จำลองข้อมูลจริง: ด่านแรกของแล็บนี้', 'ด้านที่ 2 สร้างโมเดล 3 มิติ: สิ่งที่ทำวันนี้', 'ด้านที่ 3 จำลองและควบคุม: ใช้โมเดลทดสอบสถานการณ์และควบคุมของจริง'] },
    hints: ['อ่านคำอธิบายหลังตอบแต่ละข้อ', 'ทบทวนได้จากปุ่ม "ทฤษฎี"'],
  },
]

export function scanObjectives(m: ScanMission, c: ScanCtx): Record<string, boolean> {
  return Object.fromEntries(m.objectives.map((o) => [o.id, o.check(c)]))
}

export const SCAN_MINI_QUIZ: QuizQuestion[] = [
  { id: 'sc-m-photo', topic: 'โฟโตแกรมเมทรี', q: 'โฟโตแกรมเมทรี (Photogrammetry) คืออะไร?', choices: ['การสร้างโมเดล 3D จากรูปถ่ายหลายมุม', 'การพิมพ์รูป', 'การแต่งรูปให้สวย', 'การถ่ายวิดีโอ'], answer: 0, explain: 'AI หาจุดเดียวกันในหลายรูป แล้วคำนวณตำแหน่ง 3D' },
  { id: 'sc-m-marker', topic: 'ขนาดจริง', q: 'ป้ายวัดขนาดมีไว้ทำอะไร?', choices: ['ให้รูปสวย', 'กันรองเท้าหล่น', 'บอก AI ว่าวัตถุมีขนาดจริงเท่าไร', 'เป็นโลโก้ร้าน'], answer: 2, explain: 'รูปถ่ายไม่บอกขนาดจริง ต้องมีของที่รู้ขนาดแน่นอนอยู่ในรูปด้วย' },
  { id: 'sc-m-light', topic: 'แสง', q: 'ทำไมไม่ควรใช้แฟลชตอนถ่ายรูปไปสร้างโมเดล?', choices: ['แฟลชทำให้แบตหมด', 'แสงสะท้อนจะติดอยู่บนสีของโมเดล', 'แฟลชทำให้รูปเบลอ', 'ไม่มีผลอะไร'], answer: 1, explain: 'สีของโมเดลมาจากรูปถ่าย แสงสะท้อนในรูปก็ติดไปด้วย' },
]

export const SCAN_FINAL_QUIZ: QuizQuestion[] = [
  { id: 'sc-q-hole', topic: 'มุมกล้อง', q: 'โมเดลรองเท้ามีรูตรงช่องใส่เท้า เพราะอะไร?', choices: ['ไฟล์เสีย', 'ไม่ได้ถ่ายจากมุมบนลงมา กล้องไม่เคยเห็นตรงนั้น', 'แท่นหมุนเร็วไป', 'โมเดลใหญ่ไป'], answer: 1, explain: 'ด้านที่ไม่มีรูปถ่าย AI สร้างไม่ได้ ต้องถ่ายหลายระดับ' },
  { id: 'sc-q-overlap', topic: 'Overlap', q: 'ถ่าย 8 รูปต่อรอบ (ห่างกันรูปละ 45°) แล้ว AI ต่อรูปไม่ติด ควรทำอย่างไร?', choices: ['ใช้แฟลช', 'ถ่ายใกล้ขึ้น', 'ลดความละเอียด', 'ถ่ายถี่ขึ้น เช่น 24 รูปต่อรอบ ให้รูปซ้อนกันมากพอ'], answer: 3, explain: '24 รูป = ห่างรูปละ 15° แต่ละรูปซ้อนกับรูปข้าง ๆ ราว 70%' },
  { id: 'sc-q-texture', topic: 'Texture', q: 'โมเดลมีเงาดำติดอยู่ หมุนไปทางไหนก็เห็นเงาเดิม เพราะอะไร?', choices: ['ถ่ายใต้แดดจัด เงาในรูปถูกระบายติดลงในสีของโมเดล', 'เน็ตช้า', 'จอมือถือมืด', 'โมเดลละเอียดไป'], answer: 0, explain: 'ใช้ไฟนุ่มรอบด้านเพื่อให้ได้สีจริงของวัตถุ' },
  { id: 'sc-q-decimate', topic: 'Decimation', q: 'ทำไมต้องลดจำนวนสามเหลี่ยมก่อนขึ้นร้านออนไลน์?', choices: ['ให้โมเดลดูเหลี่ยม', 'ให้ไฟล์เล็ก มือถือลูกค้าเปิดได้เร็วและลื่น', 'เพราะกฎหมาย', 'ไม่จำเป็น'], answer: 1, explain: 'ล้านสามเหลี่ยมหนักเกินไปสำหรับมือถือ แต่ลดมากไปรายละเอียดหาย ต้องพอดี' },
  { id: 'sc-q-ar', topic: 'AR', q: 'ใน AR รองเท้าใหญ่เท่าโซฟา แก้อย่างไร?', choices: ['ถ่ายรูปเพิ่ม', 'เปลี่ยนไฟ', 'วางป้ายวัดขนาดตอนถ่าย ให้ AI รู้ขนาดจริง', 'ลดความละเอียด'], answer: 2, explain: 'ขนาดจริงต้องมีของอ้างอิงที่รู้ความยาวแน่นอนในรูป' },
  { id: 'sc-q-twin', topic: 'ดิจิทัลทวิน', q: 'โมเดล 3D ที่ได้วันนี้นำไปใช้ต่อในงานดิจิทัลทวินได้อย่างไร?', choices: ['ใช้เป็นร่างแฝดที่หน้าตาและขนาดเหมือนของจริง แล้วต่อข้อมูลเซนเซอร์เข้าไป', 'ใช้แทนของจริงได้ทุกอย่าง', 'ใช้ได้แค่ดูเล่น', 'ใช้ไม่ได้'], answer: 0, explain: 'ด่าน 1 คือข้อมูลจริง ด่าน 2 คือร่าง 3D รวมกันเป็นแฝดดิจิทัลที่ขยับตามของจริง' },
]

/* ---------------- guided steps ---------------- */
export type ScanCamera = 'overview' | 'studio' | 'twin' | 'customer'
export interface ScanGuideStep {
  id: string
  kind: 'info' | 'select' | 'rings' | 'photos' | 'softbox' | 'plain' | 'detail' | 'texture' | 'marker' | 'test' | 'observe'
  title: string
  why: string
  device?: DeviceId
  panel?: 'mission' | 'shoot' | 'build' | 'shop'
  observe?: 'miniQuiz' | 'quiz'
  camera?: ScanCamera
  check: (c: ScanCtx) => boolean
}

const DEVICE_CAM: Record<DeviceId, ScanCamera> = { phone: 'studio', turntable: 'studio', lights: 'overview', shoe: 'studio', marker: 'studio', pc: 'overview', twin: 'twin', customer: 'customer' }

export function scanGuideSteps(mission: number): ScanGuideStep[] {
  return rawSteps(mission).map((s) => (s.device && !s.camera ? { ...s, camera: DEVICE_CAM[s.device] } : s))
}

function rawSteps(mission: number): ScanGuideStep[] {
  switch (mission) {
    case 0:
      return [{ id: 'm0', kind: 'info', title: 'อ่านแนะนำแล็บแล้วกด "เริ่มเลย"', why: 'จากนั้นโหมดพาทำจะชี้จุดที่ต้องแตะทีละขั้น', check: (c) => !!c.tutorial.seenIntro }]
    case 1:
      return [
        ...(['phone', 'turntable', 'lights', 'pc', 'twin'] as DeviceId[]).map<ScanGuideStep>((d) => ({ id: `m1-${d}`, kind: 'select', device: d, title: `แตะ "${DEVICE_INFO[d].nameTh}" ที่ลูกศรชี้`, why: DEVICE_INFO[d].func, check: (c) => c.found.includes(d) || c.found.length >= SCAN_FIND_TARGET })),
        { id: 'm1-quiz', kind: 'observe', observe: 'miniQuiz', title: 'ตอบ Mini quiz 3 ข้อในแผงภารกิจ', why: 'ทบทวนสิ่งที่อ่านในการ์ด', panel: 'mission', check: (c) => c.miniQuizCorrect >= 3 },
      ]
    case 2:
      return [
        { id: 'rings', kind: 'rings', device: 'phone', title: 'ถ่าย 3 ระดับ: ต่ำ กลาง บน', why: 'ระดับต่ำเห็นพื้นรองเท้า ระดับบนเห็นช่องใส่เท้า', check: (c) => c.cfg.rings >= 3 },
        { id: 'photos', kind: 'photos', device: 'phone', title: `ถ่ายระดับละ ${PHOTOS_GOOD} รูป`, why: 'ห่างกันรูปละ 15° แต่ละรูปซ้อนกับรูปข้าง ๆ ราว 70% AI จึงต่อรูปได้', check: (c) => reconstruct(c.cfg).lostPhotos === 0 },
      ]
    case 3:
      return [
        { id: 'softbox', kind: 'softbox', device: 'lights', title: 'เปลี่ยนเป็นไฟซอฟต์บ็อกซ์', why: 'แสงนุ่มรอบด้าน ไม่มีจุดสะท้อนหรือเงาแข็งติดในสี', check: (c) => c.cfg.lighting === 'softbox' },
        { id: 'plain', kind: 'plain', device: 'turntable', title: 'วางรองเท้าบนแท่นหมุนพื้นเรียบ', why: 'AI แยกรองเท้าออกจากฉากหลังได้ ไม่มีของบนโต๊ะติดมา', check: (c) => c.cfg.backdrop === 'plain' },
      ]
    case 4:
      return [
        { id: 'detail', kind: 'detail', device: 'pc', title: 'ลดความละเอียดเป็น "กลาง" (150,000 สามเหลี่ยม)', why: 'เบาพอให้มือถือลื่น แต่ยังเห็นเชือกผูกและโลโก้', check: (c) => c.cfg.detail === 'medium' },
        { id: 'texture', kind: 'texture', device: 'pc', title: 'ลดภาพสีเป็น 2K', why: '4K ใหญ่กว่า 2K ถึง 4 เท่า แต่บนจอมือถือดูแทบไม่ต่าง', check: (c) => reconstruct(c.cfg).smoothOnPhone },
      ]
    case 5:
      return [
        { id: 'marker', kind: 'marker', device: 'marker', title: 'วางป้ายวัดขนาดข้างรองเท้า', why: 'ให้ AI รู้ขนาดจริง รองเท้าใน AR จะเท่าของจริง', check: (c) => c.cfg.scaleMarker },
        { id: 'test', kind: 'test', device: 'customer', title: 'กด "▶ จำลองลูกค้า 5 คน"', why: 'ดูว่าโมเดลผ่านทุกการใช้งานในร้านหรือไม่', panel: 'shop', check: (c) => !!c.testScore && c.testScore.score >= c.testScore.total },
      ]
    case 6:
      return [{ id: 'quiz', kind: 'observe', observe: 'quiz', title: 'ทำแบบทดสอบ 6 ข้อในแผงภารกิจ', why: 'ทุกข้อมีคำอธิบายหลังตอบ', panel: 'mission', check: (c) => c.finalDone }]
    default:
      return []
  }
}

export function scanGuide(mission: number, c: ScanCtx) {
  const steps = scanGuideSteps(mission).map((step) => ({ step, done: step.check(c) }))
  const index = steps.findIndex((s) => !s.done)
  const current = index >= 0 ? steps[index].step : null
  const r = reconstruct(c.cfg)
  let note: string | null = null
  if (mission === 2 && r.lostPhotos > 0) note = `มี ${r.lostPhotos} รูปที่ AI ต่อไม่ติด เพราะแต่ละรูปห่างกันมากไป`
  if (mission === 4 && !r.detailKept) note = 'ลดมากไป เชือกผูกและโลโก้หลอมเป็นก้อนแล้ว'
  if (mission === 4 && r.detailKept && !r.smoothOnPhone) note = `ไฟล์ ${r.fileMb} MB ยังใหญ่เกิน ${PHONE_MB} MB`
  return { steps, index: index >= 0 ? index : steps.length, total: steps.length, current, note }
}
