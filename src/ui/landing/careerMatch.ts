/**
 * "Which career suits you?" — 5 light questions, each answer points to one of the 5 careers.
 * Bilingual inline like the rest of the home page (no dictionary needed).
 */
import type { RoomId } from './RoomArt'

export type Bi = { th: string; en: string }
export interface QuizChoice {
  career: RoomId
  icon: string
  text: Bi
}
export interface CareerQuestion {
  q: Bi
  choices: QuizChoice[]
}

export const CAREER_IDS: RoomId[] = ['aiot', 'av', 'twin', 'integrator', 'platform']

// choice order is mixed per question so the same career is never always "first"
export const CAREER_QUESTIONS: CareerQuestion[] = [
  {
    q: { th: 'วันหยุดว่าง ๆ น้องอยากทำอะไรที่สุด?', en: 'On a free day, what would you most like to do?' },
    choices: [
      { career: 'aiot', icon: '🔧', text: { th: 'แกะของเล่นหรืออุปกรณ์ ดูว่าข้างในทำงานยังไง', en: 'Take a gadget apart to see how it works inside' } },
      { career: 'av', icon: '🎬', text: { th: 'ไปคอนเสิร์ต หรือถ่ายคลิปแล้วตัดต่อใส่แสงสี', en: 'Go to a concert, or shoot and edit a video' } },
      { career: 'platform', icon: '📱', text: { th: 'ลองทำเว็บหรือแอป ดูสถิติในเกมหรือโซเชียล', en: 'Try making a website or app, or dig into game and social stats' } },
      { career: 'twin', icon: '🧊', text: { th: 'สร้างโลก 3 มิติในเกม หรือปั้นโมเดล', en: 'Build 3D worlds in a game, or make models' } },
      { career: 'integrator', icon: '🤖', text: { th: 'ประกอบคอมหรือหุ่นยนต์ จากชิ้นส่วนหลายแบบ', en: 'Assemble a PC or robot from all kinds of parts' } },
    ],
  },
  {
    q: { th: 'ถ้าได้สร้างอะไรสักอย่างให้โรงเรียน น้องจะสร้างอะไร?', en: 'If you could build one thing for your school, what would it be?' },
    choices: [
      { career: 'integrator', icon: '👋', text: { th: 'หุ่นยนต์ต้อนรับที่รวมกล้อง ไมค์ และ AI ไว้ในตัวเดียว', en: 'A greeter robot that combines a camera, mic and AI' } },
      { career: 'aiot', icon: '🌡️', text: { th: 'ห้องเรียนที่เปิดพัดลมเองเมื่ออากาศร้อน', en: 'A classroom that turns on its fan by itself when it gets hot' } },
      { career: 'twin', icon: '🏫', text: { th: 'โมเดล 3 มิติของโรงเรียน ที่เห็นข้อมูลจริงของทุกห้อง', en: 'A 3D model of the school showing live data from every room' } },
      { career: 'platform', icon: '🍱', text: { th: 'แอปสั่งอาหารที่ทั้งโรงเรียนใช้พร้อมกันได้ไม่ล่ม', en: 'A food-order app the whole school can use at once without crashing' } },
      { career: 'av', icon: '🎤', text: { th: 'ระบบไฟและเสียงบนเวทีงานกีฬาสี', en: 'The stage lights and sound for sports day' } },
    ],
  },
  {
    q: { th: 'เวลาทำงานกลุ่ม น้องมักรับหน้าที่ไหน?', en: 'In a group project, which role do you usually take?' },
    choices: [
      { career: 'av', icon: '✨', text: { th: 'ทำให้การนำเสนอดูปัง ทั้งภาพและเสียง', en: 'Making the presentation look and sound amazing' } },
      { career: 'platform', icon: '📊', text: { th: 'จัดข้อมูล ทำตาราง แล้วสรุปให้ทุกคนเข้าใจ', en: 'Organising the data and summing it up for everyone' } },
      { career: 'aiot', icon: '🛠️', text: { th: 'ลงมือประดิษฐ์ชิ้นงานจริง', en: 'Actually building the thing' } },
      { career: 'integrator', icon: '🧩', text: { th: 'ประสานให้งานทุกส่วนมาต่อกันได้', en: 'Making everyone’s parts fit together' } },
      { career: 'twin', icon: '✏️', text: { th: 'วาดภาพหรือทำโมเดล ให้ทุกคนเห็นภาพเดียวกัน', en: 'Sketching or modelling it so everyone sees the same picture' } },
    ],
  },
  {
    q: { th: 'ช่วงเวลาไหนทำให้น้องตื่นเต้นที่สุด?', en: 'Which moment would excite you most?' },
    choices: [
      { career: 'twin', icon: '🔄', text: { th: 'เห็นของจริงกลายเป็นโมเดล 3 มิติบนจอ', en: 'Seeing a real object turn into a 3D model on screen' } },
      { career: 'integrator', icon: '⚙️', text: { th: 'เครื่องที่ประกอบจากหลายชิ้นทำงานได้ครั้งแรก', en: 'A machine built from many parts running for the first time' } },
      { career: 'av', icon: '🙌', text: { th: 'คนดูทั้งฮอลล์ร้องว้าวพร้อมกัน', en: 'A whole hall of people going “wow” together' } },
      { career: 'aiot', icon: '💡', text: { th: 'ไฟ LED ติดเพราะเราต่อวงจรเอง', en: 'An LED lighting up because you wired it yourself' } },
      { career: 'platform', icon: '🚀', text: { th: 'แอปที่เราทำมีคนใช้เป็นพันคน', en: 'Thousands of people using an app you made' } },
    ],
  },
  {
    q: { th: 'เรื่องไหนน่าสนใจที่สุดสำหรับน้อง?', en: 'Which topic interests you most?' },
    choices: [
      { career: 'platform', icon: '🌐', text: { th: 'ข้อมูล โค้ด และอินเทอร์เน็ต', en: 'Data, code and the internet' } },
      { career: 'twin', icon: '📐', text: { th: 'สามมิติ การจำลอง และฟิสิกส์', en: '3D, simulation and physics' } },
      { career: 'aiot', icon: '🔌', text: { th: 'ไฟฟ้า วงจร และเซนเซอร์', en: 'Electricity, circuits and sensors' } },
      { career: 'av', icon: '🎨', text: { th: 'แสง เสียง และศิลปะ', en: 'Light, sound and art' } },
      { career: 'integrator', icon: '🦾', text: { th: 'หุ่นยนต์ ระบบ และ AI', en: 'Robots, systems and AI' } },
    ],
  },
]

/** answers[i] = index of the chosen choice in question i (null = skipped) */
export function scoreCareers(answers: Array<number | null>): Record<RoomId, number> {
  const s = Object.fromEntries(CAREER_IDS.map((c) => [c, 0])) as Record<RoomId, number>
  answers.forEach((a, i) => {
    const ch = a === null ? undefined : CAREER_QUESTIONS[i]?.choices[a]
    if (ch) s[ch.career] += 1
  })
  return s
}

/** Careers best match first. A tie goes to the career picked most recently (the later answers are the more personal ones). */
export function rankCareers(answers: Array<number | null>): RoomId[] {
  const s = scoreCareers(answers)
  const last = Object.fromEntries(CAREER_IDS.map((c) => [c, -1])) as Record<RoomId, number>
  answers.forEach((a, i) => {
    const ch = a === null ? undefined : CAREER_QUESTIONS[i]?.choices[a]
    if (ch) last[ch.career] = i
  })
  return [...CAREER_IDS].sort((x, y) => s[y] - s[x] || last[y] - last[x] || CAREER_IDS.indexOf(x) - CAREER_IDS.indexOf(y))
}
