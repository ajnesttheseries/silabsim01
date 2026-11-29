/** AIoT stage 2 (Edge AI): the voice-command lamp — missions, guided steps and quizzes (Thai). */
import type { QuizQuestion } from '../../engine/quiz'
import { BOARD_KB, CLIPS_GOOD, evaluate, MODELS, staleModel, type Background, type ModelSize, type Speaker, type Trained, type VoiceCfg } from './voice'

export type DeviceId = 'mic' | 'board' | 'lamp' | 'laptop' | 'tv' | 'router' | 'screen'

export interface VoiceCtx {
  tutorial: { seenIntro?: boolean }
  found: string[]
  miniQuizCorrect: number
  cfg: VoiceCfg
  trained: Trained | null
  testScore: { score: number; total: number } | null
  finalDone: boolean
}

export interface VoiceMission {
  id: number
  title: string
  short: string
  minutes: number
  intro: string
  objectives: Array<{ id: string; th: string; check: (c: VoiceCtx) => boolean }>
  theory: { title: string; body: string[]; formula?: string }
  hints: [string, string]
}

export const DEVICE_INFO: Record<DeviceId, { nameTh: string; func: string; caution: string }> = {
  mic: { nameTh: 'ไมโครโฟน 2 ตัว', func: 'รับเสียงในห้อง แล้วแปลงเป็นข้อมูลให้ AI ฟัง', caution: 'AI จะเก่งแค่ไหน ขึ้นกับเสียงตัวอย่างที่เราอัดให้มันเรียน' },
  board: { nameTh: 'บอร์ด AI ในโคมไฟ (ชิป Edge AI)', func: `คอมพิวเตอร์จิ๋วที่รัน AI ได้เองในตัวโคมไฟ มีหน่วยความจำ ${BOARD_KB} KB`, caution: 'โมเดลที่ใหญ่เกินหน่วยความจำจะใส่ลงบอร์ดไม่ได้' },
  lamp: { nameTh: 'โคมไฟอัจฉริยะ NOVA', func: 'เปิด-ปิดไฟเมื่อ AI ได้ยินคำสั่ง "เฮ้ไบต์ เปิดไฟ"', caution: 'ถ้า AI ฟังพลาด ไฟจะเปิดเองตอนดูทีวี หรือไม่เปิดตอนเราสั่ง' },
  laptop: { nameTh: 'โน้ตบุ๊กสำหรับฝึก AI', func: 'ใช้เสียงตัวอย่างฝึกโมเดล AI แล้วส่งโมเดลไปใส่ในโคมไฟ', caution: 'ฝึกน้อยไป AI ยังไม่เก่ง ฝึกนานไปกับข้อมูลน้อย AI จะ "ท่องจำ" แทนที่จะเข้าใจ' },
  tv: { nameTh: 'ทีวีและลำโพงเพลง', func: 'เสียงในบ้านที่ "ไม่ใช่คำสั่ง" ซึ่ง AI ต้องรู้จักว่าห้ามเปิดไฟ', caution: 'ถ้าไม่เคยฝึกด้วยเสียงทีวี ไฟอาจเปิดเองตอนละครพูดคำคล้าย ๆ' },
  router: { nameTh: 'Wi-Fi และคลาวด์', func: 'ส่งเสียงขึ้นไปให้ AI บนคลาวด์ฟังแทนได้', caution: 'ต้องมีเน็ต ช้ากว่า และเสียงในห้องนอนต้องออกไปนอกบ้าน' },
  screen: { nameTh: 'จอโฮโลแกรม "ภาพของเสียง"', func: 'แสดงเสียงเป็นภาพสี (สเปกโตรแกรม) แบบที่ AI มองเห็น และผลทดสอบทั้งวัน', caution: 'ใช้จำลองหนึ่งวันในห้องนอนในภารกิจที่ 5' },
}

export const VOICE_FIND_LIST: DeviceId[] = ['mic', 'board', 'lamp', 'laptop', 'tv', 'router', 'screen']
export const VOICE_FIND_TARGET = 5

const ctxMetrics = (c: VoiceCtx) => (c.trained ? evaluate(c.trained, c.cfg.threshold) : null)
const fresh = (c: VoiceCtx) => !!c.trained && !staleModel(c.cfg, c.trained)

export const VOICE_MISSIONS: VoiceMission[] = [
  {
    id: 0,
    title: 'เปิดห้องนอนอัจฉริยะ',
    short: 'แนะนำแล็บ',
    minutes: 1,
    intro: 'โคมไฟ NOVA เปิดได้ด้วยเสียง "เฮ้ไบต์ เปิดไฟ" แต่ AI ข้างในยังไม่เคยเรียนอะไรเลย น้องคือวิศวกรที่ต้องสอนมันฟังให้เก่ง',
    objectives: [{ id: 'intro', th: 'อ่านแนะนำแล็บแล้วกด "เริ่มเลย"', check: (c) => !!c.tutorial.seenIntro }],
    theory: {
      title: 'Edge AI คืออะไร',
      body: [
        'ลำโพงอัจฉริยะและมือถือที่สั่งด้วยเสียงได้ มี AI ตัวเล็ก ๆ คอยฟังคำปลุกอยู่ในเครื่องตลอดเวลา',
        'Edge AI คือ AI ที่ทำงานบนตัวอุปกรณ์เอง ("ขอบ" ของเครือข่าย) ไม่ต้องส่งข้อมูลขึ้นคลาวด์ จึงเร็ว ทำงานได้แม้เน็ตล่ม และเป็นส่วนตัว',
        'ด่านที่ 2 "ฝังปัญญาประดิษฐ์": นำ AI ฝังลงในอุปกรณ์โดยตรง ให้ประมวลผลได้ทันที',
      ],
    },
    hints: ['อ่านหน้าต่างแนะนำให้ครบ แล้วกด "เริ่มเลย"', 'ลากบนฉากเพื่อหมุนกล้อง'],
  },
  {
    id: 1,
    title: 'รู้จักโคมไฟที่ฟังเสียงได้',
    short: 'รู้จักอุปกรณ์',
    minutes: 3,
    intro: 'แตะชิ้นส่วนที่ลูกศรชี้ แล้วอ่านการ์ด จะรู้ว่าเสียงเดินทางจากปากเราไปถึงไฟได้อย่างไร',
    objectives: [
      { id: 'find', th: `แตะดูชิ้นส่วนอย่างน้อย ${VOICE_FIND_TARGET} อย่าง`, check: (c) => c.found.length >= VOICE_FIND_TARGET },
      { id: 'quiz', th: 'ตอบ Mini quiz ถูกครบ 3 ข้อ', check: (c) => c.miniQuizCorrect >= 3 },
    ],
    theory: {
      title: 'AI มองเสียงเป็นภาพ',
      body: [
        'ไมโครโฟนแปลงเสียงเป็นตัวเลข แล้วระบบวาดเป็น "ภาพของเสียง" (สเปกโตรแกรม): แนวนอนคือเวลา แนวตั้งคือเสียงสูง-ต่ำ สีสว่างคือเสียงดัง',
        'AI จำรูปแบบของภาพคำว่า "เฮ้ไบต์ เปิดไฟ" แบบเดียวกับที่ AI จำหน้าคนจากรูปถ่าย',
      ],
    },
    hints: ['แตะชิ้นส่วนที่มีลูกศรสีเหลือง', 'คำตอบ Mini quiz อยู่ในการ์ดของแต่ละชิ้น'],
  },
  {
    id: 2,
    title: 'อัดเสียงตัวอย่างให้ AI เรียน',
    short: 'เก็บเสียง',
    minutes: 3,
    intro: `AI เรียนจากตัวอย่าง อัดเสียงคำสั่งจากคนในบ้าน และอัดเสียงที่ "ไม่ใช่คำสั่ง" ให้มันรู้จัก อย่างน้อยกลุ่มละ ${CLIPS_GOOD} คลิป`,
    objectives: [
      { id: 'kid', th: `อัดเสียงน้องพูดคำสั่ง ${CLIPS_GOOD} คลิป`, check: (c) => c.cfg.rec.kid >= CLIPS_GOOD },
      { id: 'adult', th: `อัดเสียงพ่อแม่พูดคำสั่ง ${CLIPS_GOOD} คลิป`, check: (c) => c.cfg.rec.adult >= CLIPS_GOOD },
      { id: 'tv', th: `อัดเสียงทีวี ${CLIPS_GOOD} คลิป (ไม่ใช่คำสั่ง)`, check: (c) => c.cfg.bg.tv >= CLIPS_GOOD },
      { id: 'chat', th: `อัดเสียงคนคุยกันทั่วไป ${CLIPS_GOOD} คลิป (ไม่ใช่คำสั่ง)`, check: (c) => c.cfg.bg.chat >= CLIPS_GOOD },
    ],
    theory: {
      title: 'ข้อมูลดี AI ก็ดี',
      body: ['AI ไม่ได้ฉลาดเอง มันเรียนจากตัวอย่างที่เราให้', 'ต้องมีทั้งตัวอย่าง "ใช่" (คำสั่ง) และ "ไม่ใช่" (เสียงอื่นในบ้าน) ไม่อย่างนั้นมันจะคิดว่าทุกเสียงคือคำสั่ง', 'เสียงคนต่างวัยต่างกันมาก เสียงเด็กสูงกว่าเสียงผู้ใหญ่'],
    },
    hints: ['แตะไมโครโฟน อัดเสียงน้องและพ่อแม่ แล้วแตะทีวี อัดเสียงทีวีและเสียงคุย', `แต่ละกลุ่มกด "＋" จนครบ ${CLIPS_GOOD} คลิป`],
  },
  {
    id: 3,
    title: 'ฝึก AI ให้ฟังเป็น',
    short: 'ฝึก AI',
    minutes: 3,
    intro: `เลือกขนาดโมเดลให้ใส่ในบอร์ดได้ (ไม่เกิน ${BOARD_KB} KB) ตั้งจำนวนรอบฝึก แล้วกดฝึก ให้ความแม่นยำในชุดทดสอบถึง 90%`,
    objectives: [
      { id: 'fits', th: `โมเดลใส่ในบอร์ดได้ (ไม่เกิน ${BOARD_KB} KB)`, check: (c) => !!c.trained && MODELS[c.trained.model].kb <= BOARD_KB },
      { id: 'acc', th: 'ความแม่นยำในชุดทดสอบ 90% ขึ้นไป', check: (c) => fresh(c) && (ctxMetrics(c)?.testAcc ?? 0) >= 0.9 },
    ],
    theory: {
      title: 'ฝึกพอดี ไม่น้อยไป ไม่มากไป',
      body: [
        'โมเดลใหญ่เก่งกว่า แต่กินหน่วยความจำและช้ากว่า ชิปในโคมไฟมีที่จำกัด',
        'ฝึกน้อยรอบไป AI ยังไม่เข้าใจ (Underfitting)',
        'ฝึกนานไปกับข้อมูลน้อย AI จะ "ท่องจำ" เสียงที่ฝึก ได้ 99% แต่เจอเสียงใหม่แล้วพลาด (Overfitting) เหมือนท่องข้อสอบเก่าแต่ทำข้อสอบจริงไม่ได้',
        'จึงแบ่งเสียงส่วนหนึ่งไว้ "สอบ" แยกจากเสียงที่ใช้ฝึก',
      ],
    },
    hints: ['แตะโน้ตบุ๊ก เลือกโมเดล "เล็ก" ตั้ง 25 รอบ แล้วกด "ฝึก AI"', 'โมเดลใหญ่ไม่พอดีบอร์ด โมเดลจิ๋วไม่แม่นพอ ฝึก 60 รอบจะท่องจำ'],
  },
  {
    id: 4,
    title: 'ห้ามตื่นเพราะทีวี',
    short: 'ความมั่นใจ',
    minutes: 3,
    intro: 'ตอนเปิดทีวีหรือเพลง ไฟเปิดเองบ่อยจนน่ารำคาญ สอน AI ให้รู้จักเสียงเพลง แล้วตั้ง "ความมั่นใจ" ให้พอดี ไฟต้องไม่เปิดเองเกิน 1 ครั้งต่อชั่วโมง แต่ยังได้ยินคำสั่งจริง',
    objectives: [
      { id: 'quiet', th: 'ทีวีและเพลงทำให้ไฟเปิดเองไม่เกิน 1 ครั้ง/ชั่วโมง', check: (c) => fresh(c) && (() => { const m = ctxMetrics(c)!; return Math.max(m.falsePerHour.tv, m.falsePerHour.music) <= 1 })() },
      { id: 'hear', th: 'ยังได้ยินคำสั่งของน้องและพ่อแม่ 90% ขึ้นไป', check: (c) => fresh(c) && (() => { const m = ctxMetrics(c)!; return Math.min(m.recall.kid, m.recall.adult) >= 0.9 })() },
    ],
    theory: {
      title: 'ความมั่นใจ (Threshold)',
      formula: 'AI มั่นใจ ≥ ค่าที่ตั้ง → เปิดไฟ',
      body: ['AI ไม่ได้ตอบว่าใช่หรือไม่ใช่ แต่ตอบเป็นความมั่นใจ เช่น "มั่นใจ 85% ว่าเป็นคำสั่ง"', 'ตั้งต่ำ: ได้ยินทุกคำสั่ง แต่ทีวีพูดคำคล้าย ๆ ก็เปิดไฟ', 'ตั้งสูง: ไม่เปิดเองมั่ว แต่เราต้องพูดซ้ำหลายรอบ ต้องหาจุดที่พอดี (ราว 0.8)'],
    },
    hints: ['อัดเสียงเพลง 20 คลิปที่ทีวี ฝึก AI ใหม่ แล้วแตะบอร์ด AI ตั้งความมั่นใจ 0.8', 'ทุกครั้งที่เพิ่มข้อมูล ต้องกดฝึก AI ใหม่'],
  },
  {
    id: 5,
    title: 'ภารกิจท้าทาย: หนึ่งวันในห้องนอน',
    short: 'หนึ่งวัน',
    minutes: 4,
    intro: 'ใส่ AI ลงในโคมไฟแล้วจำลองหนึ่งวัน: เช้าน้องกับแม่สั่งเปิดไฟ เที่ยงคุณยายมาเยี่ยม เย็นเปิดทีวี ค่ำมีปาร์ตี้วันเกิด และเน็ตล่มตอนสองทุ่ม ต้องผ่านครบ 5 ข้อ',
    objectives: [{ id: 'day', th: 'ผ่านการจำลองหนึ่งวันครบ 5 ข้อ', check: (c) => !!c.testScore && c.testScore.score >= c.testScore.total }],
    theory: {
      title: 'AI ในโลกจริงต้องเจออะไรบ้าง',
      body: [
        'ผู้ใช้หลากหลาย: ถ้าไม่เคยได้ยินเสียงผู้สูงอายุ AI ก็ฟังคุณยายไม่ออก (ข้อมูลต้องครอบคลุมทุกคนที่จะใช้)',
        'ผสมเสียงรบกวนลงในข้อมูลฝึก (Data augmentation) ทำให้ AI ฟังออกแม้ห้องเสียงดัง',
        'AI บนบอร์ด (Edge) ตอบในเสี้ยววินาที ไม่ต้องใช้เน็ต และเสียงในห้องนอนไม่ออกไปนอกบ้าน',
      ],
    },
    hints: ['อัดเสียงคุณยาย 20 คลิป เปิดผสมเสียงรบกวน ฝึกใหม่ ใส่ AI ลงบอร์ด แล้วจำลองหนึ่งวัน', 'ถ้าข้อ "เน็ตล่ม" ไม่ผ่าน ให้ใช้ AI บนบอร์ดแทนคลาวด์'],
  },
  {
    id: 6,
    title: 'ภารกิจสุดท้าย: แบบทดสอบ',
    short: 'แบบทดสอบ',
    minutes: 3,
    intro: 'ทบทวน 6 ข้อ แล้วรับใบประกาศนักวิศวกร Edge AI ฝึกหัด',
    objectives: [{ id: 'quiz', th: 'ทำแบบทดสอบครบ 6 ข้อ', check: (c) => c.finalDone }],
    theory: { title: 'เส้นทางของวิศวกร AIoT', body: ['ด้านที่ 1 ฮาร์ดแวร์และเซนเซอร์: ด่านแรกของแล็บนี้', 'ด้านที่ 2 ฝังปัญญาประดิษฐ์ (Edge AI): สิ่งที่ทำวันนี้', 'ด้านที่ 3 ระบบควบคุมและคลาวด์: ควบคุมอุปกรณ์ทั้งบ้านจากระยะไกล'] },
    hints: ['อ่านคำอธิบายหลังตอบแต่ละข้อ', 'ทบทวนได้จากปุ่ม "ทฤษฎี"'],
  },
]

export function voiceObjectives(m: VoiceMission, c: VoiceCtx): Record<string, boolean> {
  return Object.fromEntries(m.objectives.map((o) => [o.id, o.check(c)]))
}

export const VOICE_MINI_QUIZ: QuizQuestion[] = [
  { id: 'vo-m-edge', topic: 'Edge AI', q: 'Edge AI คืออะไร?', choices: ['AI ที่อยู่บนเว็บไซต์', 'AI ที่ประมวลผลบนตัวอุปกรณ์เอง ไม่ต้องส่งข้อมูลขึ้นคลาวด์', 'สาย Wi-Fi แบบใหม่', 'หุ่นยนต์ที่เดินได้'], answer: 1, explain: 'AI ฝังอยู่ในชิปของโคมไฟ ฟังและตัดสินใจได้เองในเครื่อง' },
  { id: 'vo-m-spec', topic: 'ภาพของเสียง', q: 'ภาพสีของเสียง (สเปกโตรแกรม) บนจอบอกอะไร?', choices: ['เสียงแต่ละช่วงเวลามีเสียงสูงต่ำและดังแค่ไหน', 'สีของไฟในห้อง', 'ความเร็วเน็ต', 'อุณหภูมิห้อง'], answer: 0, explain: 'แนวนอนคือเวลา แนวตั้งคือความถี่ สีสว่างคือเสียงดัง AI มองเสียงเป็นภาพแบบนี้' },
  { id: 'vo-m-data', topic: 'ข้อมูล', q: 'ทำไมต้องอัดเสียง "ที่ไม่ใช่คำสั่ง" ด้วย?', choices: ['ให้ไฟสว่างขึ้น', 'เพื่อความสนุก', 'ประหยัดแบตเตอรี่', 'ให้ AI รู้ว่าเสียงแบบไหนห้ามเปิดไฟ'], answer: 3, explain: 'ถ้าเคยเห็นแต่คำสั่ง AI จะคิดว่าทุกเสียงคือคำสั่ง' },
]

export const VOICE_FINAL_QUIZ: QuizQuestion[] = [
  { id: 'vo-q-over', topic: 'Overfitting', q: 'AI ทำคะแนนเสียงที่ใช้ฝึกได้ 99% แต่เจอเสียงใหม่แล้วพลาดบ่อย เกิดจากอะไร?', choices: ['ไมโครโฟนเสีย', 'ไฟดับ', 'ฝึกนานเกินไปกับข้อมูลน้อย AI ท่องจำแทนที่จะเข้าใจ (Overfitting)', 'โมเดลเล็กเกินไป'], answer: 2, explain: 'เหมือนท่องข้อสอบเก่าได้ทุกข้อ แต่เจอโจทย์ใหม่แล้วทำไม่ได้ ต้องเพิ่มข้อมูลหรือลดรอบฝึก' },
  { id: 'vo-q-grandma', topic: 'ข้อมูลครอบคลุม', q: 'ชุดทดสอบได้ 92% แต่คุณยายสั่งแล้วไฟไม่เปิด เพราะอะไร?', choices: ['ไม่เคยอัดเสียงผู้สูงอายุให้ AI เรียนเลย', 'คุณยายพูดเบาเกินไปเสมอ', 'โคมไฟไม่ชอบคุณยาย', 'ต้องเปลี่ยนหลอดไฟ'], answer: 0, explain: 'ชุดทดสอบแบ่งมาจากเสียงที่อัดไว้ จึงไม่มีเสียงคุณยายให้ทดสอบ ข้อมูลต้องครอบคลุมทุกคนที่จะใช้จริง' },
  { id: 'vo-q-thr', topic: 'ความมั่นใจ', q: 'ไฟเปิดเองตอนดูละคร ควรปรับอะไรก่อน?', choices: ['ลดความมั่นใจลง', 'สอน AI ด้วยเสียงทีวี แล้วตั้งความมั่นใจสูงขึ้นพอดี ๆ', 'ปิดไมโครโฟน', 'ใช้โมเดลจิ๋ว'], answer: 1, explain: 'ให้ AI รู้จักเสียงทีวี และต้องมั่นใจมากพอก่อนเปิดไฟ แต่ไม่สูงจนไม่ยอมเปิด' },
  { id: 'vo-q-edge', topic: 'Edge AI', q: 'ข้อดีของ AI บนบอร์ดในโคมไฟ เทียบกับ AI บนคลาวด์ คือข้อใด?', choices: ['ฉลาดกว่าทุกกรณี', 'ไม่ต้องฝึกเลย', 'โมเดลใหญ่ได้ไม่จำกัด', 'ตอบเร็ว ใช้ได้แม้เน็ตล่ม และเสียงไม่ออกนอกบ้าน'], answer: 3, explain: 'ข้อแลกคือบอร์ดมีหน่วยความจำจำกัด ต้องเลือกโมเดลที่เล็กพอ' },
  { id: 'vo-q-size', topic: 'ขนาดโมเดล', q: `บอร์ดมีหน่วยความจำ ${BOARD_KB} KB โมเดลไหนใส่ได้และแม่นพอ?`, choices: [`โมเดลจิ๋ว ${MODELS.tiny.kb} KB แต่แม่นไม่พอ`, `โมเดลเล็ก ${MODELS.small.kb} KB`, `โมเดลใหญ่ ${MODELS.large.kb.toLocaleString()} KB`, 'ไม่ต้องใช้โมเดล'], answer: 1, explain: 'โมเดลใหญ่แม่นสุดแต่ใส่ไม่ลง โมเดลเล็กพอดีทั้งขนาดและความแม่นยำ' },
  { id: 'vo-q-aug', topic: 'Data augmentation', q: 'ทำไมต้องผสมเสียงรบกวนลงในเสียงที่ใช้ฝึก?', choices: ['ให้ AI ฟังออกแม้ห้องเสียงดัง เช่น งานปาร์ตี้', 'ให้ไฟล์ใหญ่ขึ้น', 'ให้เสียงเพราะขึ้น', 'ไม่มีประโยชน์'], answer: 0, explain: 'การสร้างตัวอย่างเพิ่มจากของเดิม (Data augmentation) ช่วยให้ AI ทนต่อสภาพจริงที่หลากหลาย' },
]

/* ---------------- guided steps ---------------- */
export type VoiceCamera = 'overview' | 'desk' | 'tv' | 'screen'
export interface VoiceGuideStep {
  id: string
  kind: 'info' | 'select' | 'rec' | 'bg' | 'model' | 'epochs' | 'train' | 'noise' | 'threshold' | 'deploy' | 'test' | 'observe'
  title: string
  why: string
  device?: DeviceId
  speaker?: Speaker
  background?: Background
  model?: ModelSize
  value?: number
  panel?: 'mission' | 'data' | 'train' | 'day'
  observe?: 'miniQuiz' | 'quiz'
  camera?: VoiceCamera
  check: (c: VoiceCtx) => boolean
}

const DEVICE_CAM: Record<DeviceId, VoiceCamera> = { mic: 'desk', board: 'desk', lamp: 'desk', laptop: 'desk', tv: 'tv', router: 'overview', screen: 'screen' }

export function voiceGuideSteps(mission: number): VoiceGuideStep[] {
  return rawSteps(mission).map((s) => (s.device && !s.camera ? { ...s, camera: DEVICE_CAM[s.device] } : s))
}

const rec = (who: Speaker, title: string, why: string): VoiceGuideStep => ({ id: `rec-${who}`, kind: 'rec', device: 'mic', speaker: who, value: CLIPS_GOOD, title, why, check: (c) => c.cfg.rec[who] >= CLIPS_GOOD })
const bg = (b: Background, title: string, why: string): VoiceGuideStep => ({ id: `bg-${b}`, kind: 'bg', device: 'tv', background: b, value: CLIPS_GOOD, title, why, check: (c) => c.cfg.bg[b] >= CLIPS_GOOD })
const train = (id: string): VoiceGuideStep => ({ id, kind: 'train', device: 'laptop', title: 'กด "🧠 ฝึก AI"', why: 'ข้อมูลเปลี่ยนแล้ว ต้องฝึกใหม่ให้ AI ได้เรียนเสียงชุดล่าสุด', check: (c) => fresh(c) })

function rawSteps(mission: number): VoiceGuideStep[] {
  switch (mission) {
    case 0:
      return [{ id: 'm0', kind: 'info', title: 'อ่านแนะนำแล็บแล้วกด "เริ่มเลย"', why: 'จากนั้นโหมดพาทำจะชี้จุดที่ต้องแตะทีละขั้น', check: (c) => !!c.tutorial.seenIntro }]
    case 1:
      return [
        ...(['mic', 'board', 'lamp', 'laptop', 'screen'] as DeviceId[]).map<VoiceGuideStep>((d) => ({ id: `m1-${d}`, kind: 'select', device: d, title: `แตะ "${DEVICE_INFO[d].nameTh}" ที่ลูกศรชี้`, why: DEVICE_INFO[d].func, check: (c) => c.found.includes(d) || c.found.length >= VOICE_FIND_TARGET })),
        { id: 'm1-quiz', kind: 'observe', observe: 'miniQuiz', title: 'ตอบ Mini quiz 3 ข้อในแผงภารกิจ', why: 'ทบทวนสิ่งที่อ่านในการ์ด', panel: 'mission', check: (c) => c.miniQuizCorrect >= 3 },
      ]
    case 2:
      return [
        rec('kid', `อัดเสียงน้องพูด "เฮ้ไบต์ เปิดไฟ" ${CLIPS_GOOD} คลิป`, 'เสียงเด็กสูงกว่าเสียงผู้ใหญ่ AI ต้องได้ยินทั้งสองแบบ'),
        rec('adult', `อัดเสียงพ่อแม่ ${CLIPS_GOOD} คลิป`, 'ยิ่งเสียงหลากหลาย AI ยิ่งฟังเก่ง'),
        bg('tv', `อัดเสียงทีวี ${CLIPS_GOOD} คลิป`, 'ตัวอย่างเสียงที่ "ไม่ใช่คำสั่ง" ห้ามเปิดไฟ'),
        bg('chat', `อัดเสียงคนคุยกันทั่วไป ${CLIPS_GOOD} คลิป`, 'คนในบ้านคุยกันทั้งวัน ไฟต้องไม่เปิดเอง'),
      ]
    case 3:
      return [
        { id: 'model', kind: 'model', device: 'laptop', model: 'small', title: 'เลือกโมเดล "เล็ก" (180 KB)', why: `ใส่ในบอร์ด ${BOARD_KB} KB ได้ และแม่นพอ (โมเดลใหญ่ 2,400 KB ใส่ไม่ลง)`, check: (c) => c.cfg.model === 'small' },
        { id: 'epochs', kind: 'epochs', device: 'laptop', value: 25, title: 'ตั้งฝึก 25 รอบ', why: 'น้อยไป AI ยังไม่เข้าใจ มากไป AI ท่องจำ', check: (c) => c.cfg.epochs >= 15 && c.cfg.epochs <= 40 },
        { ...train('train'), title: 'กด "🧠 ฝึก AI"', why: 'AI จะเรียนจากเสียง 80% แล้วสอบกับอีก 20% ที่แยกไว้' },
      ]
    case 4:
      return [
        bg('music', `อัดเสียงเพลง ${CLIPS_GOOD} คลิป`, 'AI ยังไม่เคยได้ยินเพลง จึงเปิดไฟมั่วตอนเปิดเพลง'),
        train('train4'),
        { id: 'thr', kind: 'threshold', device: 'board', value: 0.8, title: 'ตั้งความมั่นใจเป็น 0.8', why: 'AI ต้องมั่นใจ 80% ขึ้นไปจึงเปิดไฟ ตัดเสียงทีวีที่คล้าย ๆ ทิ้ง', check: (c) => c.cfg.threshold >= 0.7 && c.cfg.threshold <= 0.85 },
      ]
    case 5:
      return [
        rec('elder', `อัดเสียงคุณยาย ${CLIPS_GOOD} คลิป`, 'ผู้สูงอายุพูดช้าและเสียงต่างไป AI ต้องเคยได้ยิน'),
        { id: 'noise', kind: 'noise', device: 'laptop', title: 'เปิด "ผสมเสียงรบกวน" ในข้อมูลฝึก', why: 'สร้างตัวอย่างเสียงในห้องเสียงดังเพิ่ม ให้ AI ฟังออกแม้มีปาร์ตี้', check: (c) => c.cfg.noiseAug },
        train('train5'),
        { id: 'deploy', kind: 'deploy', device: 'board', title: 'ใส่ AI ลงบอร์ดในโคมไฟ (Edge)', why: 'ตอบเร็ว ใช้ได้แม้เน็ตล่ม และเสียงไม่ออกนอกบ้าน', check: (c) => c.cfg.deploy === 'edge' },
        { id: 'test', kind: 'test', device: 'screen', title: 'กด "▶ จำลองหนึ่งวัน"', why: 'ดูว่าโคมไฟผ่านทุกเหตุการณ์หรือไม่', panel: 'day', check: (c) => !!c.testScore && c.testScore.score >= c.testScore.total },
      ]
    case 6:
      return [{ id: 'quiz', kind: 'observe', observe: 'quiz', title: 'ทำแบบทดสอบ 6 ข้อในแผงภารกิจ', why: 'ทุกข้อมีคำอธิบายหลังตอบ', panel: 'mission', check: (c) => c.finalDone }]
    default:
      return []
  }
}

export function voiceGuide(mission: number, c: VoiceCtx) {
  const steps = voiceGuideSteps(mission).map((step) => ({ step, done: step.check(c) }))
  const index = steps.findIndex((s) => !s.done)
  const current = index >= 0 ? steps[index].step : null
  let note: string | null = null
  const m = ctxMetrics(c)
  if (c.trained && staleModel(c.cfg, c.trained) && mission >= 3) note = 'ข้อมูลหรือการตั้งค่าเปลี่ยนหลังฝึก กด "ฝึก AI" ใหม่ก่อน'
  else if (mission === 3 && m && m.fit === 'over') note = `ฝึกนานเกินไป: ข้อมูลฝึกได้ ${Math.round(m.trainAcc * 100)}% แต่ชุดทดสอบแค่ ${Math.round(m.testAcc * 100)}% AI กำลังท่องจำ (Overfitting)`
  else if (mission === 3 && c.trained && MODELS[c.trained.model].kb > BOARD_KB) note = `โมเดลใหญ่ ${MODELS.large.kb.toLocaleString()} KB ใส่ในบอร์ด ${BOARD_KB} KB ไม่ได้`
  else if (mission === 4 && m && c.cfg.threshold > 0.85) note = 'ตั้งความมั่นใจสูงไป AI ไม่ค่อยกล้าเปิดไฟแม้เราสั่งจริง'
  return { steps, index: index >= 0 ? index : steps.length, total: steps.length, current, note }
}
