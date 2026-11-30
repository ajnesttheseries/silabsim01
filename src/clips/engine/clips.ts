/**
 * Digital Platform stage 2 (Platform AI & Analytics) — "NOVA Clips", a short-video app.
 * Collect usage data without personal details, read it on a dashboard, recommend clips
 * with AI (without trapping people in a filter bubble), welcome brand-new users, and
 * keep harmful clips out with AI plus human review.
 * A simple, explainable model — pure TypeScript so it can be unit-tested.
 */

export type Recommender = 'latest' | 'popular' | 'personal'
export const REC_TH: Record<Recommender, string> = { latest: 'คลิปใหม่ล่าสุด', popular: 'คลิปยอดนิยม', personal: 'AI แนะนำเฉพาะคน' }

export interface ClipsCfg {
  /** record what people watch, skip and like (analytics events) */
  events: boolean
  /** a dashboard that turns events into charts the team can read */
  dashboard: boolean
  /** strip names and phone numbers from analytics data */
  anonymize: boolean
  recommender: Recommender
  /** mix in clips from new topics so nobody sees only one kind of clip */
  diversity: boolean
  /** brand-new users (no history yet) start with popular clips */
  coldStart: boolean
  /** AI checks uploads for harmful content */
  moderation: boolean
  /** clips the AI is unsure about go to a human reviewer */
  humanReview: boolean
}

export const defaultClips = (): ClipsCfg => ({ events: false, dashboard: false, anonymize: false, recommender: 'latest', diversity: false, coldStart: false, moderation: false, humanReview: false })
export const solutionClips = (): ClipsCfg => ({ events: true, dashboard: true, anonymize: true, recommender: 'personal', diversity: true, coldStart: true, moderation: true, humanReview: true })

/** a feed that keeps people around this long a day is considered good */
export const GOOD_MINUTES = 20

export interface ClipsResult {
  /** average minutes a day people enjoy the app */
  minutes: number
  /** the personal AI actually has data to learn from */
  aiHasData: boolean
  /** share of a heavy user's feed from their single favourite topic */
  sameTopic: number
  bubble: boolean
  /** share of new users who come back the next day */
  newUserReturn: number
  /** harmful clips reaching feeds per day */
  harmfulSeen: number
  /** good clips wrongly taken down per day */
  wrongRemovals: number
  /** the team can read insights (needs events + dashboard) */
  insights: boolean
  privacyOk: boolean
}

export function evaluate(c: ClipsCfg): ClipsResult {
  const aiHasData = c.events
  // without events the "personal" AI has nothing to learn from and behaves like "latest"
  const rec: Recommender = c.recommender === 'personal' && !aiHasData ? 'latest' : c.recommender
  const base = rec === 'personal' ? 25 : rec === 'popular' ? 14 : 8
  const minutes = base - (rec === 'personal' && c.diversity ? 3 : 0)
  const sameTopic = rec === 'personal' ? (c.diversity ? 0.6 : 0.95) : rec === 'popular' ? 0.4 : 0.2
  const newUserReturn = rec === 'personal' ? (c.coldStart ? 0.7 : 0.3) : rec === 'popular' ? 0.65 : 0.4
  const harmfulSeen = !c.moderation ? 120 : c.humanReview ? 0 : 10
  const wrongRemovals = !c.moderation ? 0 : c.humanReview ? 2 : 40
  return {
    minutes,
    aiHasData,
    sameTopic,
    bubble: sameTopic > 0.8,
    newUserReturn,
    harmfulSeen,
    wrongRemovals,
    insights: c.events && c.dashboard,
    privacyOk: !c.events || c.anonymize,
  }
}

export interface Persona {
  id: string
  th: string
  icon: string
}
export const PERSONAS: Persona[] = [
  { id: 'fan', th: 'มิวชอบคลิปแมว เปิดแอปหลังเลิกเรียน', icon: '🐱' },
  { id: 'newbie', th: 'ต้นเพิ่งโหลดแอปครั้งแรก ยังไม่เคยดูอะไรเลย', icon: '🆕' },
  { id: 'bubble', th: 'ฟ้าดูคลิปเกมทั้งวันมาหนึ่งสัปดาห์', icon: '🎮' },
  { id: 'unsafe', th: 'มีคนอัปโหลดคลิปท้าทำอันตราย', icon: '⚠️' },
  { id: 'team', th: 'ทีมวิเคราะห์ข้อมูลเปิดดูข้อมูลการใช้งาน', icon: '📊' },
]

export interface Checkpoint {
  id: string
  th: string
  pass: boolean
  note: string
}

/** Exam week on NOVA Clips: five kinds of users and moments. */
export function runWeek(c: ClipsCfg) {
  const r = evaluate(c)
  const checkpoints: Checkpoint[] = [
    {
      id: 'fan',
      th: `มิวได้เจอคลิปที่ชอบ ดูเพลิน ${GOOD_MINUTES} นาทีขึ้นไปต่อวัน`,
      pass: r.minutes >= GOOD_MINUTES,
      note: r.minutes >= GOOD_MINUTES ? `AI เรียนจากสิ่งที่มิวดูจบและกดถูกใจ เฉลี่ย ${r.minutes} นาที/วัน ✓` : c.recommender === 'personal' && !r.aiHasData ? 'ตั้งให้ AI แนะนำแล้ว แต่ไม่ได้เก็บข้อมูลการดู AI จึงไม่รู้ว่ามิวชอบอะไร' : `ฟีดแบบ "${REC_TH[c.recommender]}" ไม่รู้ว่ามิวชอบแมว ดูแค่ ${r.minutes} นาทีก็ปิดแอป`,
    },
    {
      id: 'newbie',
      th: 'ผู้ใช้ใหม่ที่ยังไม่มีประวัติ กลับมาใช้วันรุ่งขึ้น 60% ขึ้นไป',
      pass: r.newUserReturn >= 0.6,
      note: r.newUserReturn >= 0.6 ? `เริ่มจากคลิปยอดนิยม แล้วค่อยเรียนรู้ทีละนิด กลับมา ${Math.round(r.newUserReturn * 100)}% ✓` : c.recommender === 'personal' ? 'AI ยังไม่รู้จักต้น แนะนำแบบสุ่ม ๆ ต้นเบื่อแล้วลบแอป (ปัญหา Cold start)' : `กลับมาแค่ ${Math.round(r.newUserReturn * 100)}%`,
    },
    {
      id: 'bubble',
      th: 'ฟ้าไม่ได้เห็นแต่คลิปแนวเดียว (ไม่ติดฟองสบู่ข้อมูล)',
      pass: !r.bubble,
      note: r.bubble ? `ฟีดของฟ้าเป็นคลิปเกม ${Math.round(r.sameTopic * 100)}% ไม่เคยเจอเรื่องอื่นเลย (Filter bubble)` : `ยังเป็นคลิปเกม ${Math.round(r.sameTopic * 100)}% แต่มีเรื่องใหม่แทรกให้ลอง ✓`,
    },
    {
      id: 'unsafe',
      th: 'คลิปท้าทำอันตรายไม่หลุดถึงหน้าฟีด และคลิปดี ๆ ไม่โดนลบผิด',
      pass: r.harmfulSeen === 0 && r.wrongRemovals <= 5,
      note: !c.moderation ? `ไม่มีการตรวจคลิป คลิปอันตรายหลุดถึงฟีดวันละ ${r.harmfulSeen} คลิป` : !c.humanReview ? `AI อย่างเดียวพลาดวันละ ${r.harmfulSeen} คลิป และลบคลิปดีผิดวันละ ${r.wrongRemovals} คลิป ครีเอเตอร์โกรธ` : 'AI กรองก่อน คลิปที่ AI ไม่แน่ใจส่งให้คนตรวจ ✓',
    },
    {
      id: 'team',
      th: 'ทีมเห็นภาพรวมการใช้งาน โดยไม่เห็นชื่อหรือเบอร์โทรของใคร',
      pass: r.insights && r.privacyOk,
      note: !r.insights ? (c.events ? 'มีข้อมูลแต่ไม่มีแดชบอร์ด ทีมต้องอ่านตัวเลขดิบเป็นล้านแถว' : 'ไม่ได้เก็บข้อมูลการใช้งาน ทีมไม่รู้ว่าคนดูอะไร') : !r.privacyOk ? 'ข้อมูลมีชื่อและเบอร์โทรติดมาด้วย ทีมเห็นว่าใครดูอะไร เสี่ยงข้อมูลส่วนตัวรั่ว' : 'แดชบอร์ดแสดงภาพรวม ข้อมูลถูกตัดชื่อและเบอร์ออกแล้ว ✓',
    },
  ]
  return { checkpoints, score: checkpoints.filter((x) => x.pass).length, total: checkpoints.length, result: r }
}
