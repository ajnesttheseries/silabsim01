/** AV stage 2 (Sensing & AI): the streamer room — missions, guided steps and quizzes (Thai). */
import type { QuizQuestion } from '../../engine/quiz'
import { faceLight, faceOk, IDLE_MUSIC_MIN, musicWhileTalking, PHASES, QUALITY, TALK_MUSIC_MAX, UPLOAD_MBPS, type StreamCfg } from './stream'

export type DeviceId = 'camera' | 'ring' | 'sensor' | 'mic' | 'pc' | 'router' | 'preview' | 'poster'

export interface StreamCtx {
  tutorial: { seenIntro?: boolean }
  found: string[]
  miniQuizCorrect: number
  cfg: StreamCfg
  testScore: { score: number; total: number } | null
  finalDone: boolean
}

export interface StreamMission {
  id: number
  title: string
  short: string
  minutes: number
  intro: string
  objectives: Array<{ id: string; th: string; check: (c: StreamCtx) => boolean }>
  theory: { title: string; body: string[]; formula?: string }
  hints: [string, string]
}

export const DEVICE_INFO: Record<DeviceId, { nameTh: string; func: string; caution: string }> = {
  camera: { nameTh: 'กล้องไลฟ์ AI', func: 'ถ่ายภาพไลฟ์ มี AI หาใบหน้าแล้วซูมและเลื่อนตามให้อยู่กลางจอ', caution: 'ถ้าตั้งนิ่ง ลุกจากเก้าอี้เมื่อไรก็หลุดเฟรม' },
  ring: { nameTh: 'ไฟวงแหวน (Ring light)', func: 'ไฟส่องหน้าให้สว่างสม่ำเสมอ ปรับความสว่างได้', caution: 'สว่างไปหน้าขาวจ้า มืดไปหน้าดำ ต้องพอดีกับแสงจากหน้าต่าง' },
  sensor: { nameTh: 'เซนเซอร์แสง', func: 'วัดแสงในห้องตลอดเวลา แล้วสั่งไฟวงแหวนให้สว่างขึ้นหรือลดลงเอง', caution: 'แสงจากหน้าต่างเปลี่ยนทั้งวัน ตั้งไฟค่าเดียวไม่พอ' },
  mic: { nameTh: 'ไมโครโฟน + AI ตัดเสียงรบกวน', func: 'รับเสียงพูด และใช้ AI แยกเสียงคนออกจากเสียงพัดลม คีย์บอร์ด รถ', caution: 'เสียงรบกวนดังกว่าเสียงพูด คนดูจะกดออก' },
  pc: { nameTh: 'คอมพิวเตอร์ไลฟ์ (AI มิกซ์ภาพและเสียง)', func: 'ผสมภาพกล้อง เสียงพูด และเพลง แล้วส่งขึ้นไลฟ์ AI ฟังว่ากำลังพูดอยู่ไหม เพื่อลดเพลงเอง', caution: 'เพลงดังทับเสียงพูด คนดูฟังไม่รู้เรื่อง' },
  router: { nameTh: 'Wi-Fi และเน็ตบ้าน', func: `ส่งไลฟ์ขึ้นอินเทอร์เน็ต ปกติส่งได้ ${UPLOAD_MBPS} Mbps`, caution: 'ถ้าเลือกภาพชัดเกินเน็ต ไลฟ์จะค้างหมุนติ้ว' },
  preview: { nameTh: 'จอโฮโลแกรม "ภาพที่คนดูเห็น"', func: 'แสดงไลฟ์แบบที่คนดูเห็นจริง พร้อมแชตและคุณภาพเสียง', caution: 'ใช้จำลองไลฟ์ 1 ชั่วโมงในภารกิจที่ 5' },
  poster: { nameTh: 'ผนังหลังห้อง (ป้ายชื่อโรงเรียน เลขที่บ้าน)', func: 'ของบนผนังที่กล้องเห็นได้ บางอย่างเป็นข้อมูลส่วนตัว', caution: 'ข้อมูลส่วนตัวหลุดออกไลฟ์ คนแปลกหน้ารู้ได้ว่าเราอยู่ที่ไหน' },
}

export const STREAM_FIND_LIST: DeviceId[] = ['camera', 'ring', 'sensor', 'mic', 'pc', 'router', 'preview', 'poster']
export const STREAM_FIND_TARGET = 5

const lightAllDay = (c: StreamCfg) => PHASES.every((p) => faceOk(faceLight(c, p)))

export const STREAM_MISSIONS: StreamMission[] = [
  {
    id: 0,
    title: 'เตรียมห้องไลฟ์',
    short: 'แนะนำแล็บ',
    minutes: 1,
    intro: 'มายด์จะไลฟ์เล่นเกมและคุยกับคนดู 1 ชั่วโมง น้องคือวิศวกรที่ใช้เซนเซอร์และ AI ให้ไลฟ์ภาพสวย เสียงชัด ปลอดภัย และไม่ค้าง โดยมายด์ไม่ต้องลุกไปปรับอะไรเลย',
    objectives: [{ id: 'intro', th: 'อ่านแนะนำแล็บแล้วกด "เริ่มเลย"', check: (c) => !!c.tutorial.seenIntro }],
    theory: {
      title: 'เซนเซอร์ + AI ในงานภาพและเสียง',
      body: [
        'สตรีมเมอร์ ห้องประชุมออนไลน์ และสตูดิโอข่าว ใช้เซนเซอร์กับ AI ปรับภาพและเสียงให้เองตลอดเวลา',
        'เซนเซอร์ "รับรู้" (แสง เสียง การเคลื่อนไหว ความเร็วเน็ต) แล้ว AI "ตัดสินใจ" ปรับอุปกรณ์ให้',
        'ด่านที่ 2 "เซนเซอร์และปัญญาประดิษฐ์": ใช้เซนเซอร์ตรวจจับสภาพแสง เสียง และการเคลื่อนไหว แล้วให้ระบบปรับการทำงานตามเงื่อนไข',
      ],
    },
    hints: ['อ่านหน้าต่างแนะนำให้ครบ แล้วกด "เริ่มเลย"', 'ลากบนฉากเพื่อหมุนกล้อง'],
  },
  {
    id: 1,
    title: 'รู้จักอุปกรณ์ไลฟ์',
    short: 'รู้จักอุปกรณ์',
    minutes: 3,
    intro: 'แตะอุปกรณ์ที่ลูกศรชี้ แล้วอ่านการ์ด จะรู้ว่าภาพและเสียงเดินทางจากห้องเราไปถึงมือถือคนดูได้อย่างไร',
    objectives: [
      { id: 'find', th: `แตะดูอุปกรณ์อย่างน้อย ${STREAM_FIND_TARGET} อย่าง`, check: (c) => c.found.length >= STREAM_FIND_TARGET },
      { id: 'quiz', th: 'ตอบ Mini quiz ถูกครบ 3 ข้อ', check: (c) => c.miniQuizCorrect >= 3 },
    ],
    theory: { title: 'เส้นทางของไลฟ์', body: ['กล้องและไมโครโฟน → คอมพิวเตอร์ผสมภาพ เสียง และเพลง → ย่อขนาดข้อมูล → Wi-Fi → แพลตฟอร์มไลฟ์ → มือถือคนดู', 'ทุกจุดมีเซนเซอร์หรือ AI ช่วยได้'] },
    hints: ['แตะอุปกรณ์ที่มีลูกศรสีเหลือง', 'คำตอบ Mini quiz อยู่ในการ์ดของแต่ละชิ้น'],
  },
  {
    id: 2,
    title: 'หน้าสวยตลอดไลฟ์',
    short: 'แสงอัตโนมัติ',
    minutes: 2,
    intro: 'ไลฟ์เริ่มตอนบ่ายแดดจัด แล้วฟ้าครึ้ม จนหัวค่ำ ไฟวงแหวนตั้งไว้ค่าเดียว หน้าเลยมืดลงเรื่อย ๆ ให้เซนเซอร์แสงช่วยปรับไฟเอง',
    objectives: [
      { id: 'auto', th: 'ให้เซนเซอร์แสงปรับไฟวงแหวนอัตโนมัติ', check: (c) => c.cfg.autoLight },
      { id: 'face', th: 'หน้าสว่างพอดีทั้ง 3 ช่วงเวลา (บ่าย · ครึ้ม · ค่ำ)', check: (c) => lightAllDay(c.cfg) },
    ],
    theory: {
      title: 'วงจรควบคุมด้วยเซนเซอร์ (Feedback)',
      formula: 'ไฟวงแหวน = (เป้าหมาย − แสงจากหน้าต่าง) ÷ ประสิทธิภาพไฟ',
      body: ['เซนเซอร์วัดแสง → เทียบกับความสว่างที่อยากได้ → ขาดเท่าไรเติมด้วยไฟวงแหวน', 'แบบเดียวกับจอมือถือที่ปรับความสว่างเองตามแสงรอบตัว'],
    },
    hints: ['แตะเซนเซอร์แสงข้างหน้าต่าง แล้วเปิด "ปรับไฟอัตโนมัติ"', 'ดูกราฟความสว่างหน้าในการ์ด ทุกช่วงต้องอยู่ในแถบสีเขียว'],
  },
  {
    id: 3,
    title: 'เสียงชัดทุกคำ',
    short: 'เสียง AI',
    minutes: 3,
    intro: 'คนดูพิมพ์ว่า "ได้ยินแต่เสียงพัดลมกับคีย์บอร์ด" และ "เพลงดังจนไม่ได้ยินมายด์พูด" ใช้ AI แยกเสียงคน และให้ระบบลดเพลงเองตอนพูด',
    objectives: [
      { id: 'noise', th: 'เปิด AI ตัดเสียงรบกวน', check: (c) => c.cfg.noiseAI },
      { id: 'duck', th: `ตอนพูด เพลงเบาลงไม่เกิน ${TALK_MUSIC_MAX} แต่ตอนไม่พูดยังดัง ${IDLE_MUSIC_MIN} ขึ้นไป`, check: (c) => musicWhileTalking(c.cfg) <= TALK_MUSIC_MAX && c.cfg.music >= IDLE_MUSIC_MIN },
    ],
    theory: {
      title: 'AI ฟังเสียงแทนเรา',
      body: [
        'AI ตัดเสียงรบกวนเรียนรู้จากเสียงคนพูดหลายพันชั่วโมง จึงรู้ว่าส่วนไหนคือเสียงคน ส่วนไหนคือพัดลมหรือรถ แล้วตัดทิ้ง',
        'การลดเพลงอัตโนมัติ (Ducking): ตรวจจับว่ามีเสียงพูดเข้ามา แล้วลดเพลงลงชั่วคราว พอหยุดพูดเพลงก็ดังกลับมา เหมือนดีเจวิทยุ',
      ],
    },
    hints: ['แตะไมโครโฟน เปิด AI ตัดเสียงรบกวน แล้วแตะคอมพิวเตอร์ เปิดลดเพลงอัตโนมัติ', 'ถ้าลดเพลงตลอดเวลา ตอนไม่พูดจะเงียบจนคนดูนึกว่าไลฟ์ค้าง'],
  },
  {
    id: 4,
    title: 'กล้อง AI และความเป็นส่วนตัว',
    short: 'กล้อง AI',
    minutes: 3,
    intro: 'มายด์ชอบลุกไปหยิบของมาโชว์จนหลุดเฟรม และผนังหลังห้องมีป้ายชื่อโรงเรียนกับเลขที่บ้าน ให้กล้อง AI ตามตัว และใช้ AI ซ่อนฉากหลัง',
    objectives: [
      { id: 'frame', th: 'เปิดกล้อง AI ตามใบหน้า', check: (c) => c.cfg.autoFrame },
      { id: 'privacy', th: 'ซ่อนฉากหลังให้อ่านป้ายชื่อและเลขที่บ้านไม่ออก', check: (c) => c.cfg.background === 'blur' || (c.cfg.background === 'virtual' && faceOk(faceLight(c.cfg, 'evening'))) },
    ],
    theory: {
      title: 'AI มองเห็นคน',
      body: [
        'AI หาใบหน้าและโครงร่างคนในภาพได้ทุกเฟรม (Face / Body detection) กล้องจึงซูมตามได้',
        'AI แยกพิกเซลที่เป็นคนออกจากฉากหลัง (Segmentation) แล้วเบลอหรือเปลี่ยนฉากหลังได้',
        'ฉากหลังเสมือนต้องมีแสงพอ ไม่อย่างนั้น AI แยกขอบตัวไม่ออก ห้องจริงจะโผล่แวบ ๆ',
        'ก่อนไลฟ์ทุกครั้ง เช็กว่าไม่มีชื่อ ที่อยู่ หรือเลขบัตรอยู่ในภาพ',
      ],
    },
    hints: ['แตะกล้อง เปิด "AI ตามใบหน้า" แล้วแตะผนังหลังห้อง เลือก "เบลอฉากหลัง"', 'เบลอปลอดภัยที่สุด ฉากหลังเสมือนต้องมีแสงพอ'],
  },
  {
    id: 5,
    title: 'ภารกิจท้าทาย: ไลฟ์ 1 ชั่วโมง',
    short: 'ไลฟ์จริง',
    minutes: 4,
    intro: `ภาพ 4K ต้องใช้เน็ต ${QUALITY['4k'].mbps} Mbps แต่บ้านส่งได้ ${UPLOAD_MBPS} และช่วงท้ายแม่เปิดดูหนังจนเน็ตช้าลงอีก ให้ระบบปรับคุณภาพเอง แล้วจำลองไลฟ์ 1 ชั่วโมงให้ผ่านครบ 5 ข้อ`,
    objectives: [{ id: 'live', th: 'ผ่านการจำลองไลฟ์ครบ 5 ข้อ', check: (c) => !!c.testScore && c.testScore.score >= c.testScore.total }],
    theory: {
      title: 'ปรับคุณภาพตามเน็ต (Adaptive bitrate)',
      body: ['ภาพยิ่งชัด ยิ่งต้องส่งข้อมูลมาก: 720p ราว 3 Mbps, 1080p ราว 6 Mbps, 4K ราว 20 Mbps', 'ระบบวัดความเร็วเน็ตตลอดเวลา (เซนเซอร์ของเครือข่าย) แล้วลดความชัดลงชั่วคราวตอนเน็ตช้า ไลฟ์จึงไม่ค้าง แบบเดียวกับแอปดูคลิปที่เราใช้ทุกวัน'],
    },
    hints: ['แตะ Wi-Fi เปิด "ปรับคุณภาพอัตโนมัติ" แล้วกดจำลองไลฟ์ที่จอโฮโลแกรม', 'ถ้าข้ออื่นไม่ผ่าน กลับไปดูภารกิจ 2–4'],
  },
  {
    id: 6,
    title: 'ภารกิจสุดท้าย: แบบทดสอบ',
    short: 'แบบทดสอบ',
    minutes: 3,
    intro: 'ทบทวน 6 ข้อ แล้วรับใบประกาศนักวิศวกรระบบภาพและเสียงอัจฉริยะฝึกหัด',
    objectives: [{ id: 'quiz', th: 'ทำแบบทดสอบครบ 6 ข้อ', check: (c) => c.finalDone }],
    theory: { title: 'เส้นทางของวิศวกร AV', body: ['ด้านที่ 1 ระบบภาพ เสียง และแสง: ด่านแรกของแล็บนี้', 'ด้านที่ 2 เซนเซอร์และปัญญาประดิษฐ์: สิ่งที่ทำวันนี้', 'ด้านที่ 3 การจำลองและประเมินระบบ: ออกแบบห้องไลฟ์และสตูดิโอในคอมพิวเตอร์ก่อนสร้างจริง'] },
    hints: ['อ่านคำอธิบายหลังตอบแต่ละข้อ', 'ทบทวนได้จากปุ่ม "ทฤษฎี"'],
  },
]

export function streamObjectives(m: StreamMission, c: StreamCtx): Record<string, boolean> {
  return Object.fromEntries(m.objectives.map((o) => [o.id, o.check(c)]))
}

export const STREAM_MINI_QUIZ: QuizQuestion[] = [
  { id: 'st-m-sensor', topic: 'เซนเซอร์แสง', q: 'เซนเซอร์แสงในห้องไลฟ์มีไว้ทำอะไร?', choices: ['วัดแสงแล้วสั่งไฟวงแหวนให้สว่างขึ้นหรือลดลงเอง', 'ถ่ายรูป', 'วัดอุณหภูมิ', 'เปิดเพลง'], answer: 0, explain: 'แสงจากหน้าต่างเปลี่ยนทั้งวัน เซนเซอร์ช่วยให้หน้าสว่างคงที่' },
  { id: 'st-m-noise', topic: 'AI เสียง', q: 'AI ตัดเสียงรบกวนรู้ได้อย่างไรว่าเสียงไหนคือเสียงคน?', choices: ['เดาสุ่ม', 'ดูจากสีของไมโครโฟน', 'เรียนจากเสียงคนพูดจำนวนมาก จนจำรูปแบบเสียงคนได้', 'ฟังเฉพาะเสียงดังที่สุด'], answer: 2, explain: 'AI เรียนจากตัวอย่างนับพันชั่วโมง เหมือนแล็บ Edge AI ที่สอน AI ฟังคำสั่ง' },
  { id: 'st-m-privacy', topic: 'ความเป็นส่วนตัว', q: 'ทำไมต้องซ่อนป้ายชื่อโรงเรียนและเลขที่บ้านตอนไลฟ์?', choices: ['เพราะไม่สวย', 'เพื่อไม่ให้คนแปลกหน้ารู้ว่าเราอยู่ที่ไหน', 'เพราะกล้องไม่ชัด', 'ไม่จำเป็นต้องซ่อน'], answer: 1, explain: 'ข้อมูลส่วนตัวในภาพไลฟ์อาจถูกนำไปใช้ตามหาตัวเราได้' },
]

export const STREAM_FINAL_QUIZ: QuizQuestion[] = [
  { id: 'st-q-light', topic: 'Feedback', q: 'แดดจากหน้าต่างหายไปตอนค่ำ ระบบที่มีเซนเซอร์แสงจะทำอะไร?', choices: ['ปิดไฟวงแหวน', 'เปิดไฟวงแหวนให้สว่างขึ้นชดเชยแสงที่หายไป', 'ไม่ทำอะไร', 'ปิดกล้อง'], answer: 1, explain: 'วัดแสง → เทียบกับเป้าหมาย → ปรับไฟ วนไปเรื่อย ๆ เรียกว่าวงจรป้อนกลับ (Feedback)' },
  { id: 'st-q-duck', topic: 'Ducking', q: 'ทำไมไม่ลดเพลงให้เบาตลอดทั้งไลฟ์?', choices: ['ตอนไม่พูดจะเงียบจนคนดูนึกว่าไลฟ์ค้าง', 'เพลงเบาทำให้คอมพิวเตอร์ร้อน', 'ผิดกฎหมาย', 'ไม่มีเหตุผล'], answer: 0, explain: 'ระบบที่ดีลดเพลงเฉพาะตอนพูด แล้วเพลงกลับมาเองตอนหยุดพูด' },
  { id: 'st-q-seg', topic: 'Segmentation', q: 'ฉากหลังเสมือนแหว่ง เห็นห้องจริงแวบ ๆ ตอนค่ำ เพราะอะไร?', choices: ['เน็ตช้า', 'ไมโครโฟนเสีย', 'เพลงดังไป', 'แสงน้อย AI แยกขอบตัวคนกับฉากหลังไม่ออก'], answer: 3, explain: 'AI ต้องเห็นภาพชัดพอ ให้เปิดไฟ หรือใช้เบลอฉากหลังแทน' },
  { id: 'st-q-abr', topic: 'Adaptive bitrate', q: 'บ้านส่งเน็ตได้ 8 Mbps ควรตั้งไลฟ์อย่างไร?', choices: ['4K ตลอด เพราะชัดที่สุด', '480p ตลอด เพื่อความปลอดภัย', 'ให้ระบบปรับความชัดเองตามความเร็วเน็ต', 'ปิดภาพ ไลฟ์แต่เสียง'], answer: 2, explain: '4K ต้องใช้ราว 20 Mbps จะค้าง ส่วน 480p แตกเป็นเม็ด ให้ระบบเลือกความชัดสูงสุดที่เน็ตไหว' },
  { id: 'st-q-frame', topic: 'AI กล้อง', q: 'กล้อง AI ตามตัวเราได้อย่างไร?', choices: ['มีคนถือกล้องตาม', 'AI หาใบหน้าในภาพทุกเฟรม แล้วซูมและเลื่อนภาพให้หน้าอยู่กลางจอ', 'ใช้ GPS', 'เดาจากเสียง'], answer: 1, explain: 'เทคนิคเดียวกับกล้องมือถือที่โฟกัสหน้าคนอัตโนมัติ' },
  { id: 'st-q-sense', topic: 'เซนเซอร์ + AI', q: 'ข้อใดคือ "เซนเซอร์" และข้อใดคือ "AI" ในห้องไลฟ์นี้?', choices: ['เซนเซอร์วัดแสง/เสียง/ความเร็วเน็ต ส่วน AI ตัดสินใจและปรับอุปกรณ์', 'ทั้งสองคือสิ่งเดียวกัน', 'เซนเซอร์คือคนดู', 'AI คือไฟวงแหวน'], answer: 0, explain: 'เซนเซอร์ = รับรู้ AI = คิดและตัดสินใจ อุปกรณ์ = ลงมือทำ' },
]

/* ---------------- guided steps ---------------- */
export type StreamCamera = 'overview' | 'desk' | 'window' | 'preview'
export interface StreamGuideStep {
  id: string
  kind: 'info' | 'select' | 'autoLight' | 'noiseAI' | 'ducking' | 'autoFrame' | 'blur' | 'adaptive' | 'test' | 'observe'
  title: string
  why: string
  device?: DeviceId
  panel?: 'mission' | 'look' | 'sound' | 'live'
  observe?: 'miniQuiz' | 'quiz'
  camera?: StreamCamera
  check: (c: StreamCtx) => boolean
}

const DEVICE_CAM: Record<DeviceId, StreamCamera> = { camera: 'desk', ring: 'desk', sensor: 'window', mic: 'desk', pc: 'desk', router: 'overview', preview: 'preview', poster: 'overview' }

export function streamGuideSteps(mission: number): StreamGuideStep[] {
  return rawSteps(mission).map((s) => (s.device && !s.camera ? { ...s, camera: DEVICE_CAM[s.device] } : s))
}

function rawSteps(mission: number): StreamGuideStep[] {
  switch (mission) {
    case 0:
      return [{ id: 'm0', kind: 'info', title: 'อ่านแนะนำแล็บแล้วกด "เริ่มเลย"', why: 'จากนั้นโหมดพาทำจะชี้จุดที่ต้องแตะทีละขั้น', check: (c) => !!c.tutorial.seenIntro }]
    case 1:
      return [
        ...(['camera', 'ring', 'sensor', 'mic', 'preview'] as DeviceId[]).map<StreamGuideStep>((d) => ({ id: `m1-${d}`, kind: 'select', device: d, title: `แตะ "${DEVICE_INFO[d].nameTh}" ที่ลูกศรชี้`, why: DEVICE_INFO[d].func, check: (c) => c.found.includes(d) || c.found.length >= STREAM_FIND_TARGET })),
        { id: 'm1-quiz', kind: 'observe', observe: 'miniQuiz', title: 'ตอบ Mini quiz 3 ข้อในแผงภารกิจ', why: 'ทบทวนสิ่งที่อ่านในการ์ด', panel: 'mission', check: (c) => c.miniQuizCorrect >= 3 },
      ]
    case 2:
      return [{ id: 'autoLight', kind: 'autoLight', device: 'sensor', title: 'เปิดให้เซนเซอร์แสงปรับไฟวงแหวนเอง', why: 'แดดจัด → ไฟเบา · ค่ำ → ไฟสว่าง หน้าจึงสว่างเท่าเดิมตลอด', check: (c) => c.cfg.autoLight }]
    case 3:
      return [
        { id: 'noiseAI', kind: 'noiseAI', device: 'mic', title: 'เปิด AI ตัดเสียงรบกวน', why: 'AI แยกเสียงคนออกจากพัดลม คีย์บอร์ด และรถมอเตอร์ไซค์', check: (c) => c.cfg.noiseAI },
        { id: 'ducking', kind: 'ducking', device: 'pc', title: 'เปิดลดเพลงอัตโนมัติตอนพูด', why: 'ระบบตรวจจับเสียงพูด แล้วลดเพลงลงชั่วคราว', check: (c) => c.cfg.ducking },
      ]
    case 4:
      return [
        { id: 'autoFrame', kind: 'autoFrame', device: 'camera', title: 'เปิดกล้อง AI ตามใบหน้า', why: 'ลุกไปไหน กล้องก็ซูมตามให้อยู่กลางจอ', check: (c) => c.cfg.autoFrame },
        { id: 'blur', kind: 'blur', device: 'poster', title: 'เบลอฉากหลัง', why: 'AI แยกตัวคนออกจากห้อง แล้วเบลอห้อง ป้ายชื่อและเลขที่บ้านจะอ่านไม่ออก', check: (c) => c.cfg.background === 'blur' || (c.cfg.background === 'virtual' && faceOk(faceLight(c.cfg, 'evening'))) },
      ]
    case 5:
      return [
        { id: 'adaptive', kind: 'adaptive', device: 'router', title: 'เปิดปรับคุณภาพภาพอัตโนมัติตามเน็ต', why: '4K ต้องใช้เน็ต 20 Mbps แต่บ้านส่งได้ 8 ระบบจะเลือกความชัดสูงสุดที่เน็ตไหว', check: (c) => c.cfg.adaptive },
        { id: 'test', kind: 'test', device: 'preview', title: 'กด "▶ จำลองไลฟ์ 1 ชั่วโมง"', why: 'ดูว่าไลฟ์ผ่านทุกเหตุการณ์หรือไม่', panel: 'live', check: (c) => !!c.testScore && c.testScore.score >= c.testScore.total },
      ]
    case 6:
      return [{ id: 'quiz', kind: 'observe', observe: 'quiz', title: 'ทำแบบทดสอบ 6 ข้อในแผงภารกิจ', why: 'ทุกข้อมีคำอธิบายหลังตอบ', panel: 'mission', check: (c) => c.finalDone }]
    default:
      return []
  }
}

export function streamGuide(mission: number, c: StreamCtx) {
  const steps = streamGuideSteps(mission).map((step) => ({ step, done: step.check(c) }))
  const index = steps.findIndex((s) => !s.done)
  const current = index >= 0 ? steps[index].step : null
  let note: string | null = null
  if (mission === 2 && !c.cfg.autoLight) note = `ตอนค่ำหน้ามืดเหลือ ${Math.round(faceLight(c.cfg, 'evening'))} (ควร ${55}–${80})`
  if (mission === 3 && c.cfg.music < IDLE_MUSIC_MIN) note = 'เพลงเบาไปจนตอนไม่พูดเงียบ ให้ระบบลดเพลงเฉพาะตอนพูดแทน'
  if (mission === 4 && c.cfg.background === 'virtual' && !faceOk(faceLight(c.cfg, 'evening'))) note = 'ตอนค่ำแสงน้อย AI แยกขอบตัวไม่ออก ฉากหลังเสมือนแหว่ง'
  return { steps, index: index >= 0 ? index : steps.length, total: steps.length, current, note }
}
