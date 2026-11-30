/** Digital Platform stage 2 (Platform AI & Analytics): NOVA Clips — missions, guided steps and quizzes (Thai). */
import type { QuizQuestion } from '../../engine/quiz'
import { evaluate, GOOD_MINUTES, type ClipsCfg } from './clips'

export type DeviceId = 'users' | 'data' | 'dashboard' | 'ai' | 'moderation' | 'reviewer' | 'feed'

export interface ClipsCtx {
  tutorial: { seenIntro?: boolean }
  found: string[]
  miniQuizCorrect: number
  cfg: ClipsCfg
  testScore: { score: number; total: number } | null
  finalDone: boolean
}

export interface ClipsMission {
  id: number
  title: string
  short: string
  minutes: number
  intro: string
  objectives: Array<{ id: string; th: string; check: (c: ClipsCtx) => boolean }>
  theory: { title: string; body: string[]; formula?: string }
  hints: [string, string]
}

export const DEVICE_INFO: Record<DeviceId, { nameTh: string; func: string; caution: string }> = {
  users: { nameTh: 'ผู้ใช้แอป (มือถือทั่วประเทศ)', func: 'เลื่อนดูคลิป กดถูกใจ ดูจบ หรือเลื่อนผ่าน ทุกการกระทำบอกได้ว่าชอบอะไร', caution: 'คนแต่ละคนชอบไม่เหมือนกัน ฟีดเดียวกันทุกคนไม่สนุก' },
  data: { nameTh: 'ที่เก็บข้อมูลการใช้งาน (Analytics)', func: 'บันทึกว่าคลิปไหนถูกดูจบ ถูกเลื่อนผ่าน หรือถูกกดถูกใจ', caution: 'ข้อมูลการใช้งานต้องไม่มีชื่อหรือเบอร์โทรติดมา' },
  dashboard: { nameTh: 'แดชบอร์ดวิเคราะห์ข้อมูล', func: 'เปลี่ยนข้อมูลล้านแถวเป็นกราฟที่ทีมอ่านเข้าใจในไม่กี่วินาที', caution: 'มีข้อมูลแต่ไม่มีใครอ่านออก ก็ไม่มีประโยชน์' },
  ai: { nameTh: 'AI แนะนำคลิป (Recommender)', func: 'เรียนจากสิ่งที่แต่ละคนดู แล้วเลือกคลิปถัดไปให้ตรงใจ', caution: 'แนะนำแต่แนวเดิม ๆ คนจะติดอยู่ในฟองสบู่ข้อมูล' },
  moderation: { nameTh: 'AI ตรวจคลิปก่อนเผยแพร่', func: 'ตรวจทุกคลิปที่อัปโหลด กันคลิปอันตรายหรือไม่เหมาะสม', caution: 'AI พลาดได้ทั้งปล่อยคลิปแย่ และลบคลิปดีผิด' },
  reviewer: { nameTh: 'ทีมตรวจสอบ (คน)', func: 'ตัดสินคลิปที่ AI ไม่แน่ใจ', caution: 'คนตรวจทุกคลิปไม่ไหว ต้องให้ AI กรองก่อน' },
  feed: { nameTh: 'จอโฮโลแกรม "ฟีดของผู้ใช้"', func: 'แสดงฟีดที่ผู้ใช้แต่ละคนเห็นจริง', caution: 'ใช้จำลองสัปดาห์สอบในภารกิจที่ 5' },
}

export const CLIPS_FIND_LIST: DeviceId[] = ['users', 'data', 'dashboard', 'ai', 'moderation', 'reviewer', 'feed']
export const CLIPS_FIND_TARGET = 5

export const CLIPS_MISSIONS: ClipsMission[] = [
  {
    id: 0,
    title: 'เปิดห้องควบคุม NOVA Clips',
    short: 'แนะนำแล็บ',
    minutes: 1,
    intro: 'NOVA Clips คือแอปคลิปสั้นที่วัยรุ่นทั้งประเทศใช้ แต่ตอนนี้ฟีดเหมือนกันทุกคน ไม่มีใครรู้ว่าคนชอบอะไร และมีคลิปอันตรายหลุดมา น้องคือวิศวกรแพลตฟอร์มที่ต้องใช้ข้อมูลและ AI ทำให้แอปสนุกและปลอดภัย',
    objectives: [{ id: 'intro', th: 'อ่านแนะนำแล็บแล้วกด "เริ่มเลย"', check: (c) => !!c.tutorial.seenIntro }],
    theory: {
      title: 'AI บนแพลตฟอร์มทำอะไรบ้าง',
      body: ['แอปที่เราใช้ทุกวัน (คลิปสั้น เพลง ช้อปปิ้ง) ใช้ AI วิเคราะห์ว่าเราชอบอะไร แล้วเลือกสิ่งที่จะแสดงให้แต่ละคน', 'AI ยังช่วยตรวจเนื้อหาไม่เหมาะสม และช่วยทีมเข้าใจพฤติกรรมผู้ใช้', 'ด่านที่ 2 "ปัญญาประดิษฐ์แพลตฟอร์ม": ดึง AI เข้ามาช่วยวิเคราะห์ข้อมูลบนแพลตฟอร์ม เพื่อเข้าใจพฤติกรรมผู้ใช้'],
    },
    hints: ['อ่านหน้าต่างแนะนำให้ครบ แล้วกด "เริ่มเลย"', 'ลากบนฉากเพื่อหมุนกล้อง'],
  },
  {
    id: 1,
    title: 'รู้จักเบื้องหลังแอป',
    short: 'รู้จักระบบ',
    minutes: 3,
    intro: 'แตะชิ้นส่วนที่ลูกศรชี้ แล้วอ่านการ์ด จะรู้ว่าทุกครั้งที่เราเลื่อนคลิป เกิดอะไรขึ้นเบื้องหลัง',
    objectives: [
      { id: 'find', th: `แตะดูชิ้นส่วนอย่างน้อย ${CLIPS_FIND_TARGET} อย่าง`, check: (c) => c.found.length >= CLIPS_FIND_TARGET },
      { id: 'quiz', th: 'ตอบ Mini quiz ถูกครบ 3 ข้อ', check: (c) => c.miniQuizCorrect >= 3 },
    ],
    theory: { title: 'วงจรข้อมูลของแอปคลิป', body: ['ผู้ใช้ดูคลิป → บันทึกการดู → AI เรียนรู้ → เลือกคลิปถัดไป → ผู้ใช้ดูอีก วนไปเรื่อย ๆ', 'คลิปใหม่ทุกคลิปต้องผ่านการตรวจก่อนขึ้นฟีด'] },
    hints: ['แตะชิ้นส่วนที่มีลูกศรสีเหลือง', 'คำตอบ Mini quiz อยู่ในการ์ดของแต่ละชิ้น'],
  },
  {
    id: 2,
    title: 'เก็บข้อมูลอย่างรับผิดชอบ',
    short: 'เก็บข้อมูล',
    minutes: 2,
    intro: 'ทีมไม่รู้เลยว่าคนชอบคลิปแบบไหน เริ่มเก็บข้อมูลการใช้งาน ตัดชื่อและเบอร์โทรออก แล้วแสดงเป็นแดชบอร์ดให้ทีมอ่าน',
    objectives: [
      { id: 'events', th: 'เก็บข้อมูลการดู: ดูจบ เลื่อนผ่าน กดถูกใจ', check: (c) => c.cfg.events },
      { id: 'anon', th: 'ตัดชื่อและเบอร์โทรออกจากข้อมูล', check: (c) => c.cfg.events && c.cfg.anonymize },
      { id: 'dash', th: 'เปิดแดชบอร์ดให้ทีมอ่าน', check: (c) => c.cfg.dashboard },
    ],
    theory: {
      title: 'ข้อมูลพฤติกรรม (Analytics)',
      body: ['"ดูจบ" แปลว่าน่าจะชอบ "เลื่อนผ่านใน 2 วินาที" แปลว่าไม่สนใจ ข้อมูลแบบนี้บอกได้มากกว่าการถาม', 'ทีมต้องการรู้ภาพรวม เช่น "คลิปแมวถูกดูจบ 80%" ไม่จำเป็นต้องรู้ว่าใครดู', 'การตัดข้อมูลระบุตัวตนออก (Anonymize) ปกป้องผู้ใช้ และเป็นไปตาม PDPA'],
    },
    hints: ['แตะที่เก็บข้อมูล เปิด "เก็บข้อมูลการดู" และ "ตัดชื่อและเบอร์ออก" แล้วแตะแดชบอร์ด', 'ลองดูกราฟบนแดชบอร์ด จะเห็นว่าคลิปแนวไหนคนดูจบมากที่สุด'],
  },
  {
    id: 3,
    title: 'AI แนะนำคลิป',
    short: 'AI แนะนำ',
    minutes: 3,
    intro: `ฟีด "คลิปใหม่ล่าสุด" เหมือนกันทุกคน ดูกันแค่วันละ 8 นาที ให้ AI แนะนำคลิปเฉพาะคน แต่ต้องผสมเรื่องใหม่ ๆ ให้ลองด้วย ไม่ให้ใครเห็นแต่แนวเดียว`,
    objectives: [
      { id: 'personal', th: `ใช้ AI แนะนำเฉพาะคน ดูเพลิน ${GOOD_MINUTES} นาทีขึ้นไปต่อวัน`, check: (c) => evaluate(c.cfg).minutes >= GOOD_MINUTES },
      { id: 'diverse', th: 'ผสมเรื่องใหม่ ๆ ไม่ให้ติดฟองสบู่ข้อมูล', check: (c) => c.cfg.recommender === 'personal' && !evaluate(c.cfg).bubble },
    ],
    theory: {
      title: 'ระบบแนะนำ (Recommender) และฟองสบู่ข้อมูล',
      body: [
        'AI หาว่าคนที่ดูเหมือนเรา ชอบคลิปอะไรอีก แล้วแนะนำให้เรา',
        'ถ้า AI เลือกแต่สิ่งที่เราชอบอยู่แล้ว เราจะเห็นแต่เรื่องเดิม ไม่ได้รู้เรื่องใหม่ (Filter bubble)',
        'ระบบที่ดีจึงแทรกเรื่องใหม่ให้ลองบ้าง ยอมให้ดูน้อยลงนิดหน่อย แต่ผู้ใช้ได้เปิดโลก',
        'วิศวกรต้องคิดถึงผลต่อผู้ใช้ ไม่ใช่แค่ตัวเลขเวลาดู',
      ],
    },
    hints: ['แตะ AI แนะนำคลิป เลือก "AI แนะนำเฉพาะคน" แล้วเปิด "ผสมเรื่องใหม่"', 'AI แนะนำต้องมีข้อมูลการดู ถ้ายังไม่เปิดเก็บข้อมูล AI จะไม่รู้อะไรเลย'],
  },
  {
    id: 4,
    title: 'กรองคลิปอันตราย',
    short: 'ตรวจคลิป',
    minutes: 2,
    intro: 'มีคนอัปโหลดคลิปท้าทำอันตรายวันละหลายร้อยคลิป คนตรวจเองทุกคลิปไม่ไหว ให้ AI กรองก่อน แล้วส่งคลิปที่ AI ไม่แน่ใจให้คนตัดสิน',
    objectives: [
      { id: 'mod', th: 'เปิด AI ตรวจคลิปก่อนเผยแพร่', check: (c) => c.cfg.moderation },
      { id: 'human', th: 'ส่งคลิปที่ AI ไม่แน่ใจให้ทีมคนตรวจ', check: (c) => c.cfg.moderation && c.cfg.humanReview },
    ],
    theory: {
      title: 'AI + คน ทำงานด้วยกัน (Human-in-the-loop)',
      body: ['AI ตรวจคลิปได้เป็นล้านคลิปต่อวัน แต่ยังพลาดได้ทั้งสองทาง: ปล่อยคลิปแย่ และลบคลิปดีผิด', 'ให้ AI ตัดสินเฉพาะคลิปที่มั่นใจมาก ส่วนที่ไม่แน่ใจส่งให้คนตรวจ ได้ทั้งความเร็วและความถูกต้อง'],
    },
    hints: ['แตะ AI ตรวจคลิป เปิด แล้วแตะทีมตรวจสอบ เปิด "ส่งคลิปที่ไม่แน่ใจให้คนตรวจ"', 'AI อย่างเดียวยังลบคลิปดีผิดวันละหลายสิบคลิป'],
  },
  {
    id: 5,
    title: 'ภารกิจท้าทาย: สัปดาห์สอบ',
    short: 'สัปดาห์สอบ',
    minutes: 4,
    intro: 'สัปดาห์สอบมีผู้ใช้ใหม่โหลดแอปเยอะมาก แต่ AI ยังไม่รู้จักพวกเขา ตั้งให้ผู้ใช้ใหม่เริ่มจากคลิปยอดนิยม แล้วจำลองผู้ใช้ 5 แบบให้ผ่านครบ 5 ข้อ',
    objectives: [{ id: 'week', th: 'ผ่านการจำลองสัปดาห์สอบครบ 5 ข้อ', check: (c) => !!c.testScore && c.testScore.score >= c.testScore.total }],
    theory: {
      title: 'ผู้ใช้ใหม่ (Cold start)',
      body: ['AI แนะนำได้ดีเมื่อรู้จักเรา แต่ผู้ใช้ใหม่ยังไม่มีประวัติเลย', 'วิธีที่ใช้จริง: เริ่มจากคลิปยอดนิยม แล้วค่อย ๆ เรียนรู้จากสิ่งที่เขาดูในนาทีแรก ๆ'],
    },
    hints: ['แตะ AI แนะนำคลิป เปิด "ผู้ใช้ใหม่เริ่มจากคลิปยอดนิยม" แล้วกดจำลองสัปดาห์สอบที่จอฟีด', 'ถ้าข้ออื่นไม่ผ่าน กลับไปดูภารกิจ 2–4'],
  },
  {
    id: 6,
    title: 'ภารกิจสุดท้าย: แบบทดสอบ',
    short: 'แบบทดสอบ',
    minutes: 3,
    intro: 'ทบทวน 6 ข้อ แล้วรับใบประกาศนักวิศวกร AI แพลตฟอร์มฝึกหัด',
    objectives: [{ id: 'quiz', th: 'ทำแบบทดสอบครบ 6 ข้อ', check: (c) => c.finalDone }],
    theory: { title: 'เส้นทางของวิศวกรแพลตฟอร์มดิจิทัล', body: ['ด้านที่ 1 โครงสร้างพื้นฐานคลาวด์: ด่านแรกของแล็บนี้', 'ด้านที่ 2 ปัญญาประดิษฐ์แพลตฟอร์ม: สิ่งที่ทำวันนี้', 'ด้านที่ 3 ความปลอดภัยและการเข้าถึง: ปกป้องข้อมูลและบัญชีผู้ใช้'] },
    hints: ['อ่านคำอธิบายหลังตอบแต่ละข้อ', 'ทบทวนได้จากปุ่ม "ทฤษฎี"'],
  },
]

export function clipsObjectives(m: ClipsMission, c: ClipsCtx): Record<string, boolean> {
  return Object.fromEntries(m.objectives.map((o) => [o.id, o.check(c)]))
}

export const CLIPS_MINI_QUIZ: QuizQuestion[] = [
  { id: 'cl-m-event', topic: 'Analytics', q: 'การ "เลื่อนผ่านคลิปภายใน 2 วินาที" บอกอะไรได้?', choices: ['ผู้ใช้น่าจะไม่สนใจคลิปนั้น', 'ผู้ใช้ชอบมาก', 'เน็ตเร็ว', 'ไม่บอกอะไร'], answer: 0, explain: 'พฤติกรรมการดูบอกความชอบได้แม่นกว่าการถามตรง ๆ' },
  { id: 'cl-m-rec', topic: 'Recommender', q: 'AI แนะนำคลิปต้องใช้อะไรเป็นวัตถุดิบ?', choices: ['รูปโปรไฟล์', 'ข้อมูลว่าแต่ละคนดูและชอบอะไร', 'เบอร์โทร', 'ไม่ต้องใช้อะไร'], answer: 1, explain: 'ไม่มีข้อมูลการดู AI ก็แนะนำเฉพาะคนไม่ได้' },
  { id: 'cl-m-mod', topic: 'Moderation', q: 'ทำไมไม่ให้คนตรวจทุกคลิปเอง?', choices: ['คนตรวจไม่เป็น', 'กฎหมายห้าม', 'คลิปเยอะเป็นแสนต่อวัน คนตรวจไม่ไหว จึงให้ AI กรองก่อน', 'AI ถูกกว่าเสมอ'], answer: 2, explain: 'AI กรองปริมาณมาก คนตัดสินกรณียาก' },
]

export const CLIPS_FINAL_QUIZ: QuizQuestion[] = [
  { id: 'cl-q-data', topic: 'ข้อมูล', q: 'ตั้งให้ AI แนะนำเฉพาะคนแล้ว แต่ฟีดยังเหมือนเดิม เพราะอะไร?', choices: ['AI เสีย', 'ยังไม่ได้เก็บข้อมูลการดู AI จึงไม่รู้ว่าใครชอบอะไร', 'ผู้ใช้น้อยไป', 'จอเล็กไป'], answer: 1, explain: 'AI ต้องมีข้อมูลก่อนเสมอ ข้อมูลคือวัตถุดิบ' },
  { id: 'cl-q-bubble', topic: 'Filter bubble', q: 'ฟ้าเห็นแต่คลิปเกมทั้งสัปดาห์ เรียกปัญหานี้ว่าอะไร และแก้อย่างไร?', choices: ['เน็ตช้า แก้ด้วย CDN', 'คลิปน้อย แก้ด้วยการอัปโหลดเพิ่ม', 'ไม่ใช่ปัญหา', 'ฟองสบู่ข้อมูล แก้ด้วยการผสมเรื่องใหม่ ๆ ให้ลอง'], answer: 3, explain: 'ระบบแนะนำที่ดีต้องช่วยให้ผู้ใช้เปิดโลก ไม่ใช่ขังไว้กับเรื่องเดิม' },
  { id: 'cl-q-cold', topic: 'Cold start', q: 'ผู้ใช้ใหม่ยังไม่มีประวัติเลย ควรแนะนำอะไรก่อน?', choices: ['คลิปยอดนิยม แล้วค่อยเรียนรู้จากสิ่งที่เขาดู', 'คลิปสุ่ม', 'ไม่แสดงอะไรจนกว่าจะกรอกข้อมูล', 'คลิปเก่าที่สุด'], answer: 0, explain: 'คลิปยอดนิยมมีโอกาสถูกใจคนส่วนใหญ่ ใช้เป็นจุดเริ่มระหว่างที่ AI เรียนรู้' },
  { id: 'cl-q-human', topic: 'Human-in-the-loop', q: 'ข้อดีของการให้คนตรวจคลิปที่ AI ไม่แน่ใจคืออะไร?', choices: ['ประหยัดเงินที่สุด', 'ไม่ต้องใช้ AI', 'ลดคลิปอันตรายที่หลุด และลดการลบคลิปดีผิด', 'ทำให้แอปช้าลง'], answer: 2, explain: 'AI จัดการคลิปส่วนใหญ่ คนช่วยตัดสินเฉพาะกรณียาก' },
  { id: 'cl-q-anon', topic: 'ความเป็นส่วนตัว', q: 'ทีมวิเคราะห์ข้อมูลควรเห็นข้อมูลแบบใด?', choices: ['ชื่อและเบอร์โทรของทุกคน', 'ภาพรวมพฤติกรรมที่ตัดข้อมูลระบุตัวตนออกแล้ว', 'แชตส่วนตัว', 'รหัสผ่าน'], answer: 1, explain: 'เก็บและใช้ข้อมูลเท่าที่จำเป็น ตามหลัก PDPA' },
  { id: 'cl-q-dash', topic: 'แดชบอร์ด', q: 'แดชบอร์ดช่วยทีมอย่างไร?', choices: ['เปลี่ยนข้อมูลล้านแถวเป็นกราฟที่เข้าใจได้ทันที', 'ทำให้แอปเร็วขึ้น', 'ลบข้อมูลเก่า', 'แนะนำคลิปแทน AI'], answer: 0, explain: 'ข้อมูลมีค่าเมื่อคนอ่านแล้วตัดสินใจได้' },
]

/* ---------------- guided steps ---------------- */
export type ClipsCamera = 'overview' | 'data' | 'ai' | 'feed'
export interface ClipsGuideStep {
  id: string
  kind: 'info' | 'select' | 'events' | 'anonymize' | 'dashboard' | 'personal' | 'diversity' | 'moderation' | 'humanReview' | 'coldStart' | 'test' | 'observe'
  title: string
  why: string
  device?: DeviceId
  panel?: 'mission' | 'data' | 'ai' | 'week'
  observe?: 'miniQuiz' | 'quiz'
  camera?: ClipsCamera
  check: (c: ClipsCtx) => boolean
}

const DEVICE_CAM: Record<DeviceId, ClipsCamera> = { users: 'overview', data: 'data', dashboard: 'data', ai: 'ai', moderation: 'ai', reviewer: 'ai', feed: 'feed' }

export function clipsGuideSteps(mission: number): ClipsGuideStep[] {
  return rawSteps(mission).map((s) => (s.device && !s.camera ? { ...s, camera: DEVICE_CAM[s.device] } : s))
}

function rawSteps(mission: number): ClipsGuideStep[] {
  switch (mission) {
    case 0:
      return [{ id: 'm0', kind: 'info', title: 'อ่านแนะนำแล็บแล้วกด "เริ่มเลย"', why: 'จากนั้นโหมดพาทำจะชี้จุดที่ต้องแตะทีละขั้น', check: (c) => !!c.tutorial.seenIntro }]
    case 1:
      return [
        ...(['users', 'data', 'dashboard', 'ai', 'moderation'] as DeviceId[]).map<ClipsGuideStep>((d) => ({ id: `m1-${d}`, kind: 'select', device: d, title: `แตะ "${DEVICE_INFO[d].nameTh}" ที่ลูกศรชี้`, why: DEVICE_INFO[d].func, check: (c) => c.found.includes(d) || c.found.length >= CLIPS_FIND_TARGET })),
        { id: 'm1-quiz', kind: 'observe', observe: 'miniQuiz', title: 'ตอบ Mini quiz 3 ข้อในแผงภารกิจ', why: 'ทบทวนสิ่งที่อ่านในการ์ด', panel: 'mission', check: (c) => c.miniQuizCorrect >= 3 },
      ]
    case 2:
      return [
        { id: 'events', kind: 'events', device: 'data', title: 'เปิดเก็บข้อมูลการดู', why: 'ดูจบ เลื่อนผ่าน กดถูกใจ คือสัญญาณว่าคนชอบอะไร', check: (c) => c.cfg.events },
        { id: 'anonymize', kind: 'anonymize', device: 'data', title: 'ตัดชื่อและเบอร์โทรออกจากข้อมูล', why: 'ทีมต้องการภาพรวม ไม่จำเป็นต้องรู้ว่าใครดูอะไร', check: (c) => c.cfg.anonymize },
        { id: 'dashboard', kind: 'dashboard', device: 'dashboard', title: 'เปิดแดชบอร์ด', why: 'เปลี่ยนข้อมูลล้านแถวเป็นกราฟที่อ่านเข้าใจทันที', check: (c) => c.cfg.dashboard },
      ]
    case 3:
      return [
        { id: 'personal', kind: 'personal', device: 'ai', title: 'ใช้ AI แนะนำเฉพาะคน', why: 'AI เรียนจากสิ่งที่แต่ละคนดูจบและกดถูกใจ', check: (c) => c.cfg.recommender === 'personal' },
        { id: 'diversity', kind: 'diversity', device: 'ai', title: 'เปิด "ผสมเรื่องใหม่"', why: 'แทรกคลิปเรื่องอื่นให้ลอง ไม่ให้ใครติดฟองสบู่ข้อมูล', check: (c) => c.cfg.diversity },
      ]
    case 4:
      return [
        { id: 'moderation', kind: 'moderation', device: 'moderation', title: 'เปิด AI ตรวจคลิปก่อนเผยแพร่', why: 'AI กรองคลิปเป็นแสนคลิปต่อวันได้ทัน', check: (c) => c.cfg.moderation },
        { id: 'humanReview', kind: 'humanReview', device: 'reviewer', title: 'ส่งคลิปที่ AI ไม่แน่ใจให้คนตรวจ', why: 'คนตัดสินกรณียาก ลดทั้งคลิปแย่ที่หลุดและคลิปดีที่โดนลบผิด', check: (c) => c.cfg.humanReview },
      ]
    case 5:
      return [
        { id: 'coldStart', kind: 'coldStart', device: 'ai', title: 'ให้ผู้ใช้ใหม่เริ่มจากคลิปยอดนิยม', why: 'AI ยังไม่รู้จักผู้ใช้ใหม่ เริ่มจากสิ่งที่คนส่วนใหญ่ชอบก่อน', check: (c) => c.cfg.coldStart },
        { id: 'test', kind: 'test', device: 'feed', title: 'กด "▶ จำลองสัปดาห์สอบ"', why: 'ดูว่าแอปผ่านผู้ใช้ทั้ง 5 แบบหรือไม่', panel: 'week', check: (c) => !!c.testScore && c.testScore.score >= c.testScore.total },
      ]
    case 6:
      return [{ id: 'quiz', kind: 'observe', observe: 'quiz', title: 'ทำแบบทดสอบ 6 ข้อในแผงภารกิจ', why: 'ทุกข้อมีคำอธิบายหลังตอบ', panel: 'mission', check: (c) => c.finalDone }]
    default:
      return []
  }
}

export function clipsGuide(mission: number, c: ClipsCtx) {
  const steps = clipsGuideSteps(mission).map((step) => ({ step, done: step.check(c) }))
  const index = steps.findIndex((s) => !s.done)
  const current = index >= 0 ? steps[index].step : null
  const r = evaluate(c.cfg)
  let note: string | null = null
  if (mission === 3 && c.cfg.recommender === 'personal' && !r.aiHasData) note = 'AI ยังไม่มีข้อมูลการดู จึงแนะนำเฉพาะคนไม่ได้ เปิดเก็บข้อมูลก่อน (ภารกิจ 2)'
  else if (mission === 3 && r.bubble) note = `ฟีดเป็นแนวเดียว ${Math.round(r.sameTopic * 100)}% ผู้ใช้กำลังติดฟองสบู่ข้อมูล`
  if (mission === 4 && c.cfg.moderation && !c.cfg.humanReview) note = `AI อย่างเดียวลบคลิปดีผิดวันละ ${r.wrongRemovals} คลิป`
  return { steps, index: index >= 0 ? index : steps.length, total: steps.length, current, note }
}
