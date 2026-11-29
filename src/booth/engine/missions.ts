/** System Integrator stage 2 (AI Integration): the AI photo booth — missions, guided steps and quizzes (Thai). */
import type { QuizQuestion } from '../../engine/quiz'
import type { BoothCfg } from './booth'

export type DeviceId = 'camera' | 'aibox' | 'flash' | 'screen' | 'printer' | 'payment' | 'cloud' | 'aiview'

export interface BoothCtx {
  tutorial: { seenIntro?: boolean }
  found: string[]
  miniQuizCorrect: number
  cfg: BoothCfg
  testScore: { score: number; total: number } | null
  finalDone: boolean
}

export interface BoothMission {
  id: number
  title: string
  short: string
  minutes: number
  intro: string
  objectives: Array<{ id: string; th: string; check: (c: BoothCtx) => boolean }>
  theory: { title: string; body: string[]; formula?: string }
  hints: [string, string]
}

export const DEVICE_INFO: Record<DeviceId, { nameTh: string; func: string; caution: string }> = {
  camera: { nameTh: 'กล้องในตู้', func: 'ถ่ายภาพลูกค้า และส่งภาพสดให้กล่อง AI ดูตลอดเวลา', caution: 'กล้องเห็นแค่ภาพ ไม่รู้ว่ามีกี่คนหรือใครยิ้ม ต้องมี AI ช่วย' },
  aibox: { nameTh: 'กล่อง AI (คอมพิวเตอร์จิ๋วในตู้)', func: 'รันโมเดล AI หาหน้า นับคน และดูว่ายิ้มหรือยัง แล้วส่งผลให้ระบบตู้', caution: 'AI ไม่ได้ถูก 100% ระบบต้องมีทางสำรองเมื่อ AI ไม่แน่ใจ' },
  flash: { nameTh: 'ไฟแฟลช', func: 'ยิงแสงตอนถ่าย ให้หน้าสว่างและภาพไม่เบลอ', caution: 'ต้องต่อสัญญาณให้ยิงพร้อมชัตเตอร์ ไม่อย่างนั้นยิงผิดจังหวะ' },
  screen: { nameTh: 'จอหน้าตู้', func: 'แสดงภาพสด กรอบรูป และบอกลูกค้าว่าต้องทำอะไร', caution: 'ถ้าระบบเปลี่ยนโหมดแต่จอไม่บอก ลูกค้าจะงง' },
  printer: { nameTh: 'เครื่องพิมพ์สติกเกอร์', func: 'พิมพ์รูปออกมาภายในไม่กี่วินาทีหลังถ่าย', caution: 'พิมพ์เฉพาะรูปที่ลูกค้าเลือก ไม่เปลืองกระดาษ' },
  payment: { nameTh: 'เครื่องจ่ายเงิน QR', func: 'ลูกค้าสแกนจ่ายด้วยแอปธนาคาร ระบบได้สัญญาณ "จ่ายแล้ว"', caution: 'ถ้าไม่ต่อกับตู้ จ่ายแล้วตู้ก็ไม่รู้' },
  cloud: { nameTh: 'เซิร์ฟเวอร์รูปถ่าย', func: 'เก็บรูปให้ลูกค้าสแกน QR โหลดลงมือถือ', caution: 'รูปหน้าคนคือข้อมูลส่วนบุคคล ต้องมีกำหนดลบ' },
  aiview: { nameTh: 'จอโฮโลแกรม "สิ่งที่ AI เห็น"', func: 'แสดงกรอบหน้าที่ AI หาเจอ และเปอร์เซ็นต์ความยิ้มของแต่ละคน', caution: 'ใช้จำลองลูกค้าวันเสาร์ในภารกิจที่ 5' },
}

export const BOOTH_FIND_LIST: DeviceId[] = ['camera', 'aibox', 'flash', 'screen', 'printer', 'payment', 'cloud', 'aiview']
export const BOOTH_FIND_TARGET = 5

export const BOOTH_MISSIONS: BoothMission[] = [
  {
    id: 0,
    title: 'เปิดตู้ถ่ายรูปอัจฉริยะ',
    short: 'แนะนำแล็บ',
    minutes: 1,
    intro: 'ตู้ถ่ายรูปสติกเกอร์ในห้างได้กล่อง AI ใหม่มา แต่ยังไม่ได้ต่อเข้ากับระบบตู้เลย น้องคือวิศวกรบูรณาการระบบที่ต้องทำให้ AI กล้อง ไฟ จอ เครื่องพิมพ์ และระบบจ่ายเงินทำงานร่วมกัน',
    objectives: [{ id: 'intro', th: 'อ่านแนะนำแล็บแล้วกด "เริ่มเลย"', check: (c) => !!c.tutorial.seenIntro }],
    theory: {
      title: 'บูรณาการปัญญาประดิษฐ์ คืออะไร',
      body: [
        'โมเดล AI เก่ง ๆ ยังไม่มีประโยชน์ จนกว่าจะต่อเข้ากับระบบจริง ให้ผลของ AI ไปสั่งอุปกรณ์อื่นทำงาน',
        'ตู้ถ่ายรูป ประตูสแกนหน้า และกล้องจับป้ายทะเบียน ล้วนเป็นงานบูรณาการ AI',
        'ด่านที่ 2 "บูรณาการปัญญาประดิษฐ์": ฝังสมองกลลงไปในระบบ ให้เครื่องจักรเริ่มคิดและตัดสินใจเองได้',
      ],
    },
    hints: ['อ่านหน้าต่างแนะนำให้ครบ แล้วกด "เริ่มเลย"', 'ลากบนฉากเพื่อหมุนกล้อง'],
  },
  {
    id: 1,
    title: 'รู้จักชิ้นส่วนในตู้',
    short: 'รู้จักตู้',
    minutes: 3,
    intro: 'แตะชิ้นส่วนที่ลูกศรชี้ แล้วอ่านการ์ด จะรู้ว่า AI อยู่ตรงไหน และต้องคุยกับอุปกรณ์อะไรบ้าง',
    objectives: [
      { id: 'find', th: `แตะดูชิ้นส่วนอย่างน้อย ${BOOTH_FIND_TARGET} อย่าง`, check: (c) => c.found.length >= BOOTH_FIND_TARGET },
      { id: 'quiz', th: 'ตอบ Mini quiz ถูกครบ 3 ข้อ', check: (c) => c.miniQuizCorrect >= 3 },
    ],
    theory: { title: 'เส้นทางของรูป 1 ใบ', body: ['จ่ายเงิน → AI หาหน้าและนับคน → เลือกกรอบ → รอยิ้ม → แฟลช + ชัตเตอร์ → พิมพ์ + QR → ลบรูปเมื่อครบกำหนด', 'ทุกลูกศรคือ "การเชื่อมต่อ" ที่วิศวกรบูรณาการต้องออกแบบ'] },
    hints: ['แตะชิ้นส่วนที่มีลูกศรสีเหลือง', 'คำตอบ Mini quiz อยู่ในการ์ดของแต่ละชิ้น'],
  },
  {
    id: 2,
    title: 'ให้ AI หาหน้าและจัดกรอบ',
    short: 'หาหน้า',
    minutes: 2,
    intro: 'แก๊งเพื่อน 4 คนเข้าตู้ แต่กรอบแนวตั้งจุได้แค่ 2 คน เปิด AI หาหน้า แล้วส่ง "จำนวนคน" ให้ระบบเลือกกรอบเอง',
    objectives: [
      { id: 'face', th: 'เปิด AI หาใบหน้า', check: (c) => c.cfg.faceAI },
      { id: 'layout', th: 'ให้ระบบเลือกกรอบตามจำนวนคน (3 คนขึ้นไปใช้กรอบแนวนอน)', check: (c) => c.cfg.faceAI && c.cfg.autoLayout },
    ],
    theory: {
      title: 'ผลของ AI ต้องไปสั่งงานต่อ',
      formula: 'AI นับได้ ≥ 3 คน → กรอบแนวนอน',
      body: ['AI หาหน้า (Face detection) ตอบกลับเป็นกรอบสี่เหลี่ยมรอบหน้าแต่ละคน', 'แค่ "รู้" ว่ามี 4 คนยังไม่พอ ต้องต่อผลนั้นไปเป็นเงื่อนไขให้ระบบเลือกกรอบ นี่คืองานบูรณาการ'],
    },
    hints: ['แตะกล่อง AI เปิด "หาใบหน้า" แล้วแตะจอหน้าตู้ เปิด "เลือกกรอบตามจำนวนคน"', 'ดูจอโฮโลแกรม จะเห็นกรอบรอบหน้าทุกคน'],
  },
  {
    id: 3,
    title: 'ยิ้มแล้วถ่าย',
    short: 'ยิ้มแล้วถ่าย',
    minutes: 2,
    intro: 'ตู้นับถอยหลังแล้วถ่ายเลย ได้รูปคุณพ่อหลับตาทุกที ให้ AI รอจนทุกคนยิ้ม แล้วส่งสัญญาณให้แฟลชยิงพร้อมชัตเตอร์',
    objectives: [
      { id: 'smile', th: 'เปิดถ่ายเมื่อ AI เห็นทุกคนยิ้ม', check: (c) => c.cfg.smileShutter },
      { id: 'flash', th: 'ต่อสัญญาณให้แฟลชยิงพร้อมชัตเตอร์', check: (c) => c.cfg.flashSync },
    ],
    theory: {
      title: 'จังหวะเวลาก็ต้องบูรณาการ',
      body: ['AI ดูภาพสดหลายสิบภาพต่อวินาที บอกว่ายิ้มกี่เปอร์เซ็นต์', 'พอทุกคนยิ้ม AI ส่ง "สัญญาณทริกเกอร์" ไปที่ชัตเตอร์และแฟลชพร้อมกัน ถ้าแฟลชไม่ได้ต่อสัญญาณ ก็จะยิงผิดจังหวะ'],
    },
    hints: ['แตะกล่อง AI เปิด "ถ่ายเมื่อทุกคนยิ้ม" แล้วแตะแฟลช เปิด "ต่อสัญญาณพร้อมชัตเตอร์"', 'ลองดูเปอร์เซ็นต์ความยิ้มบนจอโฮโลแกรม'],
  },
  {
    id: 4,
    title: 'เมื่อ AI ไม่แน่ใจ',
    short: 'ทางสำรอง',
    minutes: 2,
    intro: 'น้องใส่หน้ากากการ์ตูนเข้ามา AI หาหน้าไม่เจอ ตู้เลยรอยิ้มไปเรื่อย ๆ ไม่ถ่ายสักที ทำทางสำรองให้ระบบ และให้จอบอกลูกค้าว่าต้องทำอะไร',
    objectives: [
      { id: 'fallback', th: 'ถ้า AI หาหน้าไม่เจอ สลับไปนับถอยหลัง 3-2-1 เอง', check: (c) => c.cfg.fallback },
      { id: 'coach', th: 'ให้จอบอกลูกค้าว่าต้องทำอะไร', check: (c) => c.cfg.coach },
    ],
    theory: {
      title: 'ออกแบบระบบให้รับมือตอน AI พลาด',
      body: ['AI ทุกตัวมีวันที่พลาด เช่น หน้ากาก หมวก แสงย้อน', 'ระบบที่ดีต้องมี "ทางสำรอง" (Fallback) ให้งานเดินต่อได้ และบอกผู้ใช้ตรง ๆ ว่าเกิดอะไรขึ้น', 'นี่คือความรับผิดชอบของวิศวกรบูรณาการ ไม่ใช่ของโมเดล AI'],
    },
    hints: ['แตะกล่อง AI เปิด "ทางสำรองนับถอยหลัง" แล้วแตะจอ เปิด "บอกลูกค้า"', 'ทางสำรองอย่างเดียวไม่พอ ลูกค้าต้องรู้ว่าต้องโพสท่าตอนไหน'],
  },
  {
    id: 5,
    title: 'ภารกิจท้าทาย: วันเสาร์ที่ห้าง',
    short: 'วันเสาร์',
    minutes: 4,
    intro: 'ต่อระบบจ่ายเงิน QR ให้ตู้เริ่มเอง และตั้งให้รูปบนเซิร์ฟเวอร์ถูกลบเองใน 24 ชั่วโมง แล้วจำลองลูกค้า 5 กลุ่มให้ผ่านครบ 5 ข้อ',
    objectives: [{ id: 'saturday', th: 'ผ่านการจำลองวันเสาร์ครบ 5 ข้อ', check: (c) => !!c.testScore && c.testScore.score >= c.testScore.total }],
    theory: {
      title: 'ต่อครบตั้งแต่ต้นจนจบ',
      body: ['ระบบจ่ายเงินส่งสัญญาณ "จ่ายแล้ว" ผ่านเครือข่าย ตู้จึงเริ่มเองได้', 'รูปหน้าคนเป็นข้อมูลส่วนบุคคล ตามหลัก PDPA ต้องเก็บเท่าที่จำเป็นและลบเมื่อหมดความจำเป็น'],
    },
    hints: ['แตะเครื่องจ่ายเงิน เปิด "ต่อกับตู้" แตะเซิร์ฟเวอร์ เปิด "ลบเองใน 24 ชั่วโมง" แล้วกดจำลองวันเสาร์', 'ถ้าข้ออื่นไม่ผ่าน กลับไปดูภารกิจ 2–4'],
  },
  {
    id: 6,
    title: 'ภารกิจสุดท้าย: แบบทดสอบ',
    short: 'แบบทดสอบ',
    minutes: 3,
    intro: 'ทบทวน 6 ข้อ แล้วรับใบประกาศนักบูรณาการ AI ฝึกหัด',
    objectives: [{ id: 'quiz', th: 'ทำแบบทดสอบครบ 6 ข้อ', check: (c) => c.finalDone }],
    theory: { title: 'เส้นทางของวิศวกรบูรณาการระบบ', body: ['ด้านที่ 1 บูรณาการฮาร์ดแวร์: ด่านแรกของแล็บนี้', 'ด้านที่ 2 บูรณาการปัญญาประดิษฐ์: สิ่งที่ทำวันนี้', 'ด้านที่ 3 บูรณาการซอฟต์แวร์: เขียนโปรแกรมควบคุมให้ทุกส่วนทำงานประสานกัน'] },
    hints: ['อ่านคำอธิบายหลังตอบแต่ละข้อ', 'ทบทวนได้จากปุ่ม "ทฤษฎี"'],
  },
]

export function boothObjectives(m: BoothMission, c: BoothCtx): Record<string, boolean> {
  return Object.fromEntries(m.objectives.map((o) => [o.id, o.check(c)]))
}

export const BOOTH_MINI_QUIZ: QuizQuestion[] = [
  { id: 'bo-m-ai', topic: 'กล่อง AI', q: 'กล่อง AI ในตู้ทำหน้าที่อะไร?', choices: ['พิมพ์รูป', 'รับเงิน', 'ดูภาพจากกล้อง หาหน้า นับคน และดูว่ายิ้มหรือยัง', 'เปิดเพลง'], answer: 2, explain: 'AI "ดู" แทนพนักงาน แล้วส่งผลให้ระบบตู้ตัดสินใจ' },
  { id: 'bo-m-pay', topic: 'การเชื่อมต่อ', q: 'ถ้าเครื่องจ่ายเงินไม่ได้ต่อกับตู้ จะเกิดอะไรขึ้น?', choices: ['จ่ายแล้วตู้ไม่รู้ ต้องรอพนักงานมากดเริ่ม', 'ตู้ถ่ายฟรี', 'ไม่มีผล', 'รูปสวยขึ้น'], answer: 0, explain: 'อุปกรณ์แต่ละชิ้นต้องส่งสัญญาณหากัน ระบบจึงทำงานต่อเนื่อง' },
  { id: 'bo-m-pdpa', topic: 'ข้อมูลส่วนบุคคล', q: 'ทำไมรูปบนเซิร์ฟเวอร์ต้องลบเองเมื่อครบกำหนด?', choices: ['ประหยัดไฟ', 'รูปหน้าคนเป็นข้อมูลส่วนบุคคล เก็บไว้นานเสี่ยงรั่ว', 'ให้ตู้เร็วขึ้น', 'ไม่จำเป็นต้องลบ'], answer: 1, explain: 'หลัก PDPA: เก็บเท่าที่จำเป็น และลบเมื่อหมดความจำเป็น' },
]

export const BOOTH_FINAL_QUIZ: QuizQuestion[] = [
  { id: 'bo-q-layout', topic: 'บูรณาการ', q: 'AI นับได้ว่ามี 4 คน แต่รูปยังใช้กรอบแนวตั้ง เพื่อนหลุดขอบ ปัญหาอยู่ที่ไหน?', choices: ['AI นับผิด', 'กล้องเสีย', 'ผลของ AI ไม่ได้ถูกส่งไปเป็นเงื่อนไขเลือกกรอบ', 'ไฟไม่พอ'], answer: 2, explain: 'AI ทำงานถูกแล้ว แต่ยังไม่ได้ "บูรณาการ" ผลเข้ากับระบบ' },
  { id: 'bo-q-sync', topic: 'สัญญาณทริกเกอร์', q: 'AI กดชัตเตอร์ตอนทุกคนยิ้ม แต่รูปมืดและเบลอ ควรแก้อย่างไร?', choices: ['ต่อสัญญาณให้แฟลชยิงพร้อมชัตเตอร์', 'ซื้อ AI ตัวใหม่', 'ให้ลูกค้ายิ้มนานขึ้น', 'ลดความละเอียดรูป'], answer: 0, explain: 'อุปกรณ์ต้องทำงานพร้อมกันตามสัญญาณเดียว' },
  { id: 'bo-q-fallback', topic: 'Fallback', q: 'ลูกค้าใส่หน้ากาก AI หาหน้าไม่เจอ ระบบที่ดีควรทำอย่างไร?', choices: ['รอไปเรื่อย ๆ จนกว่าจะเห็นหน้า', 'สลับไปนับถอยหลัง และบอกลูกค้าบนจอว่าต้องทำอะไร', 'ปิดตู้', 'ถ่ายรูปทันทีโดยไม่บอก'], answer: 1, explain: 'ระบบที่ใช้ AI ต้องมีทางสำรองเมื่อ AI ไม่แน่ใจ และสื่อสารกับผู้ใช้' },
  { id: 'bo-q-pdpa', topic: 'PDPA', q: 'การเก็บรูปลูกค้าบนเซิร์ฟเวอร์ข้อใดถูกต้องที่สุด?', choices: ['เก็บตลอดไปเผื่อใช้', 'เอาไปทำโฆษณาได้เลย', 'แชร์ให้ร้านอื่น', 'เก็บเท่าที่จำเป็น ให้ลูกค้าโหลดได้ แล้วลบเมื่อครบกำหนด'], answer: 3, explain: 'ข้อมูลใบหน้าเป็นข้อมูลส่วนบุคคล ต้องดูแลตามกฎหมาย' },
  { id: 'bo-q-who', topic: 'บทบาทวิศวกร', q: 'งานหลักของวิศวกรบูรณาการ AI คืออะไร?', choices: ['วาดรูปสติกเกอร์', 'ทำให้ AI กับอุปกรณ์และซอฟต์แวร์อื่นทำงานร่วมกันได้จริง', 'ซ่อมเครื่องพิมพ์อย่างเดียว', 'ขายตู้'], answer: 1, explain: 'เชื่อม AI เข้ากับกล้อง ไฟ จอ ระบบจ่ายเงิน และเซิร์ฟเวอร์ ให้กลายเป็นบริการที่ใช้ได้จริง' },
  { id: 'bo-q-pipe', topic: 'ลำดับงาน', q: 'ลำดับใดถูกต้องสำหรับตู้นี้?', choices: ['จ่ายเงิน → AI หาหน้า/นับคน → รอยิ้ม → แฟลช + ชัตเตอร์ → พิมพ์ + QR', 'พิมพ์ → จ่ายเงิน → ถ่าย', 'ถ่าย → จ่ายเงิน → หาหน้า', 'รอยิ้ม → จ่ายเงิน → นับคน'], answer: 0, explain: 'การออกแบบลำดับและเงื่อนไขระหว่างอุปกรณ์คือหัวใจของงานบูรณาการ' },
]

/* ---------------- guided steps ---------------- */
export type BoothCamera = 'overview' | 'inside' | 'outside' | 'aiview'
export interface BoothGuideStep {
  id: string
  kind: 'info' | 'select' | 'faceAI' | 'autoLayout' | 'smileShutter' | 'flashSync' | 'fallback' | 'coach' | 'payLink' | 'autoDelete' | 'test' | 'observe'
  title: string
  why: string
  device?: DeviceId
  panel?: 'mission' | 'ai' | 'devices' | 'saturday'
  observe?: 'miniQuiz' | 'quiz'
  camera?: BoothCamera
  check: (c: BoothCtx) => boolean
}

const DEVICE_CAM: Record<DeviceId, BoothCamera> = { camera: 'inside', aibox: 'inside', flash: 'inside', screen: 'inside', printer: 'outside', payment: 'outside', cloud: 'outside', aiview: 'aiview' }

export function boothGuideSteps(mission: number): BoothGuideStep[] {
  return rawSteps(mission).map((s) => (s.device && !s.camera ? { ...s, camera: DEVICE_CAM[s.device] } : s))
}

const toggle = (kind: BoothGuideStep['kind'], device: DeviceId, key: keyof BoothCfg, title: string, why: string): BoothGuideStep => ({ id: kind, kind, device, title, why, check: (c) => !!c.cfg[key] })

function rawSteps(mission: number): BoothGuideStep[] {
  switch (mission) {
    case 0:
      return [{ id: 'm0', kind: 'info', title: 'อ่านแนะนำแล็บแล้วกด "เริ่มเลย"', why: 'จากนั้นโหมดพาทำจะชี้จุดที่ต้องแตะทีละขั้น', check: (c) => !!c.tutorial.seenIntro }]
    case 1:
      return [
        ...(['camera', 'aibox', 'flash', 'screen', 'payment'] as DeviceId[]).map<BoothGuideStep>((d) => ({ id: `m1-${d}`, kind: 'select', device: d, title: `แตะ "${DEVICE_INFO[d].nameTh}" ที่ลูกศรชี้`, why: DEVICE_INFO[d].func, check: (c) => c.found.includes(d) || c.found.length >= BOOTH_FIND_TARGET })),
        { id: 'm1-quiz', kind: 'observe', observe: 'miniQuiz', title: 'ตอบ Mini quiz 3 ข้อในแผงภารกิจ', why: 'ทบทวนสิ่งที่อ่านในการ์ด', panel: 'mission', check: (c) => c.miniQuizCorrect >= 3 },
      ]
    case 2:
      return [
        toggle('faceAI', 'aibox', 'faceAI', 'เปิด AI หาใบหน้า', 'AI จะตีกรอบรอบหน้าทุกคนในภาพ และนับได้ว่ามีกี่คน'),
        toggle('autoLayout', 'screen', 'autoLayout', 'ให้ระบบเลือกกรอบตามจำนวนคน', 'ส่งจำนวนคนจาก AI ไปเป็นเงื่อนไข: 3 คนขึ้นไปใช้กรอบแนวนอน'),
      ]
    case 3:
      return [
        toggle('smileShutter', 'aibox', 'smileShutter', 'เปิดถ่ายเมื่อ AI เห็นทุกคนยิ้ม', 'AI ดูภาพสดทุกเฟรม พอทุกคนยิ้มก็ส่งสัญญาณถ่าย'),
        toggle('flashSync', 'flash', 'flashSync', 'ต่อสัญญาณให้แฟลชยิงพร้อมชัตเตอร์', 'สัญญาณเดียวสั่งทั้งชัตเตอร์และแฟลช รูปจึงสว่างและคม'),
      ]
    case 4:
      return [
        toggle('fallback', 'aibox', 'fallback', 'เปิดทางสำรอง: AI ไม่เห็นหน้า → นับถอยหลังเอง', 'ตู้ไม่ค้าง แม้ลูกค้าใส่หน้ากากหรือหมวก'),
        toggle('coach', 'screen', 'coach', 'ให้จอบอกลูกค้าว่าต้องทำอะไร', 'เช่น "ไม่เห็นหน้า จะนับถอยหลังให้ โพสท่าเลย!"'),
      ]
    case 5:
      return [
        toggle('payLink', 'payment', 'payLink', 'ต่อเครื่องจ่ายเงิน QR เข้ากับตู้', 'จ่ายแล้วระบบส่งสัญญาณ ตู้เริ่มถ่ายเองทันที'),
        toggle('autoDelete', 'cloud', 'autoDelete', 'ตั้งให้รูปบนเซิร์ฟเวอร์ลบเองใน 24 ชั่วโมง', 'ลูกค้าโหลดรูปทัน และข้อมูลใบหน้าไม่ค้างอยู่ตลอดไป'),
        { id: 'test', kind: 'test', device: 'aiview', title: 'กด "▶ จำลองวันเสาร์"', why: 'ดูว่าตู้ผ่านลูกค้าทั้ง 5 กลุ่มหรือไม่', panel: 'saturday', check: (c) => !!c.testScore && c.testScore.score >= c.testScore.total },
      ]
    case 6:
      return [{ id: 'quiz', kind: 'observe', observe: 'quiz', title: 'ทำแบบทดสอบ 6 ข้อในแผงภารกิจ', why: 'ทุกข้อมีคำอธิบายหลังตอบ', panel: 'mission', check: (c) => c.finalDone }]
    default:
      return []
  }
}

export function boothGuide(mission: number, c: BoothCtx) {
  const steps = boothGuideSteps(mission).map((step) => ({ step, done: step.check(c) }))
  const index = steps.findIndex((s) => !s.done)
  const current = index >= 0 ? steps[index].step : null
  let note: string | null = null
  if (mission === 2 && c.cfg.autoLayout && !c.cfg.faceAI) note = 'ระบบเลือกกรอบตามจำนวนคน แต่ยังไม่มี AI นับคนให้'
  if (mission === 3 && c.cfg.smileShutter && !c.cfg.faceAI) note = 'AI หาหน้ายังปิดอยู่ จะรู้ได้อย่างไรว่าใครยิ้ม'
  return { steps, index: index >= 0 ? index : steps.length, total: steps.length, current, note }
}
