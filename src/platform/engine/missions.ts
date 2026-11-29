/** Digital Platform lab (stage 1: Cloud Infrastructure) — missions, guided steps and quizzes (Thai). */
import type { QuizQuestion } from '../../engine/quiz'
import { BUDGET, PEAK_RPS, SAFE_LOAD, SERVER_RPS, type CloudCfg, type LoadState } from './cloud'

export type DeviceId = 'users' | 'dns' | 'shield' | 'lb' | 'servers' | 'db' | 'cache' | 'cdn' | 'backup' | 'monitor'

export interface PlatCtx {
  tutorial: { seenIntro?: boolean }
  found: string[]
  miniQuizCorrect: number
  cfg: CloudCfg
  normal: LoadState
  peak: LoadState
  /** the peak with a bot attack on top */
  attack: LoadState
  testCheckpoints: boolean[]
  testScore: { score: number; total: number } | null
  finalDone: boolean
}

export interface PlatMission {
  id: number
  title: string
  short: string
  minutes: number
  intro: string
  objectives: Array<{ id: string; th: string; check: (c: PlatCtx) => boolean }>
  theory: { title: string; body: string[]; formula?: string }
  hints: [string, string]
}

export const DEVICE_INFO: Record<DeviceId, { nameTh: string; func: string; caution: string }> = {
  users: { nameTh: 'ผู้ใช้แอป (เด็ก ๆ และผู้ปกครอง)', func: 'เปิดแอป NOVA Friends เพื่อจองรอบดูหุ่นยนต์เต้น และดูคลิปวิดีโอ', caution: 'วันเด็กมีคนเข้าพร้อมกันมากกว่าวันปกติ 15 เท่า' },
  dns: { nameTh: 'ชื่อเว็บ (DNS) nova-friends.app', func: 'แปลงชื่อเว็บที่คนพิมพ์ เป็นที่อยู่ของเครื่องที่ให้บริการ', caution: 'ถ้ายังไม่ผูก คนจะหาแอปไม่เจอเลย' },
  shield: { nameTh: 'ด่านความปลอดภัย (HTTPS และ WAF)', func: 'เข้ารหัสข้อมูลระหว่างมือถือกับแอป และกรองคำขอจากบอทหรือผู้โจมตีออกก่อนถึงเซิร์ฟเวอร์', caution: 'ไม่มี WAF บอทยิงคำขอปลอมได้ไม่จำกัด จนแอปล่มและรอบถูกจองเต็มด้วยชื่อปลอม' },
  lb: { nameTh: 'ตัวกระจายงาน (Load Balancer)', func: 'แบ่งคำขอจากผู้ใช้ไปยังเซิร์ฟเวอร์หลายเครื่องเท่า ๆ กัน', caution: 'ถ้าไม่มี มีเซิร์ฟเวอร์กี่เครื่องก็ได้งานแค่เครื่องเดียว' },
  servers: { nameTh: 'เซิร์ฟเวอร์แอป', func: `เครื่องที่รันแอป แต่ละเครื่องรับได้ ${SERVER_RPS} คำขอต่อวินาที`, caution: 'ทำงานเกิน 75% จะเริ่มช้า เกิน 100% คำขอจะล้มเหลว (เว็บล่ม)' },
  db: { nameTh: 'ฐานข้อมูล', func: 'เก็บข้อมูลการจองรอบและบัญชีผู้ใช้', caution: 'รับได้ 1,200 คำถามต่อวินาที เพิ่มเซิร์ฟเวอร์อย่างเดียวช่วยฐานข้อมูลไม่ได้' },
  cache: { nameTh: 'แคช (Cache)', func: 'จำคำตอบที่ถูกถามบ่อย เช่น ตารางรอบโชว์ ตอบได้ทันทีโดยไม่ต้องถามฐานข้อมูล', caution: 'ช่วยลดงานฐานข้อมูลได้ราว 80%' },
  cdn: { nameTh: 'CDN และที่เก็บไฟล์', func: 'ส่งรูปและคลิปหุ่นยนต์เต้นจากเครื่องที่อยู่ใกล้ผู้ใช้ทั่วประเทศ', caution: 'ราว 40% ของคำขอคือรูปและคลิป ถ้าไม่มี CDN เซิร์ฟเวอร์แอปต้องส่งเองทั้งหมด' },
  backup: { nameTh: 'ข้อมูลสำรอง (Backup)', func: 'สำรองฐานข้อมูลทุกคืน กู้คืนได้เมื่อข้อมูลหายหรือถูกลบผิด', caution: 'ไม่มีข้อมูลสำรอง = ข้อมูลที่หายไปแล้วกู้ไม่ได้' },
  monitor: { nameTh: 'จอเฝ้าระบบ', func: 'แสดงจำนวนคนที่เข้า ภาระของแต่ละเครื่อง ความเร็ว และค่าใช้จ่าย', caution: 'ใช้จำลองวันเด็กทั้งวันในภารกิจที่ 6' },
}

export const PLAT_FIND_LIST: DeviceId[] = ['users', 'dns', 'shield', 'lb', 'servers', 'db', 'cache', 'cdn', 'backup']
export const PLAT_FIND_TARGET = 5

const safe = (l: number) => l <= SAFE_LOAD

export const PLAT_MISSIONS: PlatMission[] = [
  {
    id: 0,
    title: 'เปิดห้องควบคุมคลาวด์',
    short: 'แนะนำแล็บ',
    minutes: 1,
    intro: 'วันเด็กปีนี้ เด็ก ๆ ทั่วประเทศจะเปิดแอป NOVA Friends เพื่อจองรอบดูหุ่นยนต์ NOVA-1 เต้น น้องคือวิศวกรแพลตฟอร์มที่ต้องทำให้แอปไม่ล่ม',
    objectives: [{ id: 'intro', th: 'อ่านแนะนำแล็บแล้วกด "เริ่มเลย"', check: (c) => !!c.tutorial.seenIntro }],
    theory: {
      title: 'วิศวกรแพลตฟอร์มดิจิทัลทำอะไร',
      body: [
        'ทุกแอปที่เราใช้ทำงานอยู่บนคอมพิวเตอร์หลายเครื่องในศูนย์ข้อมูล (คลาวด์)',
        'วิศวกรแพลตฟอร์มออกแบบให้แอปรองรับคนจำนวนมาก ไม่ล่ม ไม่ช้า ข้อมูลไม่หาย และไม่เปลืองเงินเกินจำเป็น',
        'ด่านที่ 1 "โครงสร้างพื้นฐานคลาวด์": วางระบบให้รองรับผู้ใช้งานจำนวนมากได้อย่างเสถียร',
      ],
    },
    hints: ['อ่านหน้าต่างแนะนำให้ครบ แล้วกด "เริ่มเลย"', 'ลากบนฉากเพื่อหมุนกล้อง'],
  },
  {
    id: 1,
    title: 'รู้จักชิ้นส่วนของคลาวด์',
    short: 'รู้จักคลาวด์',
    minutes: 3,
    intro: 'แตะชิ้นส่วนที่ลูกศรชี้ แล้วอ่านการ์ด จะรู้ว่าแต่ละชิ้นทำหน้าที่อะไร',
    objectives: [
      { id: 'find', th: `แตะดูชิ้นส่วนอย่างน้อย ${PLAT_FIND_TARGET} อย่าง`, check: (c) => c.found.length >= PLAT_FIND_TARGET },
      { id: 'quiz', th: 'ตอบ Mini quiz ถูกครบ 3 ข้อ', check: (c) => c.miniQuizCorrect >= 3 },
    ],
    theory: {
      title: 'เส้นทางของคำขอ 1 ครั้ง',
      body: ['ผู้ใช้กดจองรอบ → ชื่อเว็บ (DNS) บอกว่าต้องไปที่ไหน → ตัวกระจายงาน → เซิร์ฟเวอร์แอป → ฐานข้อมูล', 'รูปและคลิปไปอีกทาง: ผู้ใช้ → CDN ที่อยู่ใกล้ที่สุด'],
    },
    hints: ['แตะชิ้นส่วนที่มีลูกศรสีเหลือง', 'คำตอบ Mini quiz อยู่ในการ์ดของแต่ละชิ้น'],
  },
  {
    id: 2,
    title: 'เปิดแอปวันปกติ',
    short: 'เปิดแอป',
    minutes: 2,
    intro: 'วันปกติมีคนเข้า 200 ครั้งต่อวินาที เซิร์ฟเวอร์เครื่องเดียวรับไหว แต่ต้องผูกชื่อเว็บและต่อฐานข้อมูลก่อน แอปจึงจะใช้ได้',
    objectives: [
      { id: 'dns', th: 'ผูกชื่อเว็บ nova-friends.app', check: (c) => c.cfg.dns },
      { id: 'db', th: 'ต่อแอปกับฐานข้อมูล', check: (c) => c.cfg.dbLinked },
      { id: 'online', th: 'แอปออนไลน์ ใช้งานได้ไม่ติดขัด', check: (c) => c.normal.online && c.normal.errors === 0 },
    ],
    theory: { title: 'ระบบพื้นฐาน 3 ชิ้น', body: ['ชื่อเว็บ (DNS) ให้คนหาแอปเจอ', 'เซิร์ฟเวอร์รันแอป', 'ฐานข้อมูลเก็บข้อมูลที่ต้องจำ เช่น ใครจองรอบไหน'] },
    hints: ['แตะป้ายชื่อเว็บ และฐานข้อมูล', 'กดปุ่ม "ผูกชื่อเว็บ" และ "ต่อฐานข้อมูล"'],
  },
  {
    id: 3,
    title: 'วันเด็กมาแล้ว! รับคนเยอะ',
    short: 'รับคนเยอะ',
    minutes: 3,
    intro: `ช่วงพีควันเด็กมีคนเข้า ${PEAK_RPS.toLocaleString()} ครั้งต่อวินาที เซิร์ฟเวอร์เครื่องเดียวรับไม่ไหว ต้องเพิ่มเครื่อง (Scale out) และมีตัวกระจายงาน`,
    objectives: [
      { id: 'lb', th: 'เปิดตัวกระจายงาน (Load Balancer)', check: (c) => c.cfg.lb },
      { id: 'load', th: `ช่วงพีค เซิร์ฟเวอร์ทุกเครื่องทำงานไม่เกิน ${Math.round(SAFE_LOAD * 100)}%`, check: (c) => c.cfg.lb && safe(c.peak.serverLoad) },
    ],
    theory: {
      title: 'ขยายระบบแบบเพิ่มเครื่อง (Scale out)',
      formula: 'จำนวนเครื่อง = คำขอต่อวินาที ÷ (500 × 0.75)',
      body: ['เครื่องใหญ่แค่ไหนก็มีขีดจำกัด วิธีที่ใช้กันทั่วไปคือเพิ่มจำนวนเครื่อง', 'ตัวกระจายงานแบ่งคำขอให้ทุกเครื่องเท่า ๆ กัน และหยุดส่งงานให้เครื่องที่เสีย', '3,000 ÷ 375 = 8 เครื่อง'],
    },
    hints: ['เปิด Load Balancer ก่อน ไม่เช่นนั้นเครื่องที่เพิ่มจะไม่ได้งาน', 'ตั้งเซิร์ฟเวอร์ 8 เครื่อง'],
  },
  {
    id: 4,
    title: 'ฉลาดกว่า ไม่ใช่แค่ใหญ่กว่า',
    short: 'Cache & CDN',
    minutes: 3,
    intro: 'ฐานข้อมูลรับไม่ไหวแล้ว และ 8 เครื่องก็แพง ใช้แคชลดงานฐานข้อมูล และใช้ CDN ส่งรูปกับคลิปแทน แล้วลดเซิร์ฟเวอร์ให้เหลือไม่เกิน 5 เครื่อง',
    objectives: [
      { id: 'cache', th: 'เปิดแคช ฐานข้อมูลทำงานไม่เกิน 75% ช่วงพีค', check: (c) => c.cfg.cache && safe(c.peak.dbLoad) },
      { id: 'cdn', th: 'ใช้ CDN ส่งรูปและคลิป', check: (c) => c.cfg.cdn },
      { id: 'lean', th: 'ใช้เซิร์ฟเวอร์ไม่เกิน 5 เครื่อง แต่ยังรับพีคได้สบาย', check: (c) => c.cfg.servers <= 5 && c.cfg.lb && safe(c.peak.serverLoad) },
    ],
    theory: {
      title: 'แคชและ CDN',
      body: ['แคชจำคำตอบที่ถามบ่อย (เช่น ตารางรอบโชว์) ฐานข้อมูลจึงทำงานน้อยลงราว 80%', 'CDN เก็บรูปและคลิปไว้ใกล้ผู้ใช้ทั่วประเทศ เซิร์ฟเวอร์แอปไม่ต้องส่งเอง งานลดลง 40%', 'ระบบที่ดีไม่ใช่ระบบที่ใหญ่ที่สุด แต่คือระบบที่ทำงานได้ด้วยทรัพยากรพอดี'],
    },
    hints: ['เปิดแคชที่ฐานข้อมูล และเปิด CDN', 'หลังเปิด CDN ลดเซิร์ฟเวอร์เหลือ 5 เครื่อง'],
  },
  {
    id: 5,
    title: 'ป้องกันภัยไซเบอร์',
    short: 'Cyber Security',
    minutes: 3,
    intro: 'แอปดังจนมิจฉาชีพตามมา มีบอทยิงคำขอจองปลอม 4,000 ครั้งต่อวินาทีจนแอปล่ม และมีคนพยายามเข้าฐานข้อมูลที่เก็บชื่อและเบอร์โทรผู้ปกครอง ตั้งด่านความปลอดภัย 3 ชั้น',
    objectives: [
      { id: 'https', th: 'เปิด HTTPS เข้ารหัสข้อมูลระหว่างมือถือกับแอป', check: (c) => c.cfg.https },
      { id: 'dbPrivate', th: 'ตั้งไฟร์วอลล์: ฐานข้อมูลรับเฉพาะเซิร์ฟเวอร์แอป ไม่เปิดสู่อินเทอร์เน็ต', check: (c) => c.cfg.dbPrivate },
      { id: 'waf', th: 'เปิด WAF กรองบอทออก แอปไม่ล่มแม้ถูกโจมตี', check: (c) => c.cfg.waf && c.attack.online && c.attack.errors === 0 },
    ],
    theory: {
      title: 'ความปลอดภัยหลายชั้น (Defense in depth)',
      body: [
        'HTTPS เข้ารหัสข้อมูล คนที่ดักฟังใน Wi-Fi สาธารณะจะอ่านรหัสผ่านไม่ออก (สังเกตรูปกุญแจหน้าชื่อเว็บ)',
        'ไฟร์วอลล์กำหนดว่าใครคุยกับใครได้ ฐานข้อมูลควรคุยกับเซิร์ฟเวอร์แอปเท่านั้น ไม่เปิดให้ทั้งอินเทอร์เน็ตเข้าถึง',
        'WAF (Web Application Firewall) ดูพฤติกรรมของคำขอ เช่น เครื่องเดียวกดจองพันครั้งต่อวินาที ก็บล็อกทิ้งก่อนถึงเซิร์ฟเวอร์',
        'ไม่มีชั้นไหนกันได้ทุกอย่าง จึงต้องใช้หลายชั้นซ้อนกัน แบบเดียวกับบ้านที่มีทั้งรั้ว ประตู และตู้เซฟ',
      ],
    },
    hints: ['แตะด่านความปลอดภัย (โล่สีม่วงหน้าประตู) เปิด HTTPS และ WAF แล้วแตะฐานข้อมูลเพื่อตั้งไฟร์วอลล์', 'เพิ่มเซิร์ฟเวอร์ไม่ช่วย บอทยิงได้เรื่อย ๆ ต้องกรองบอททิ้งด้วย WAF'],
  },  {
    id: 6,
    title: 'ภารกิจท้าทาย: วันเด็กทั้งวัน',
    short: 'วันเด็กทั้งวัน',
    minutes: 4,
    intro: `จำลองวันเด็ก 09:00–21:00: ข่าวทีวีตอนเที่ยงทำให้คนแห่เข้าแอป ศูนย์ข้อมูลโซน A ดับตอนบ่าย บอทและแฮกเกอร์บุกตอนเย็น และมีคนลบข้อมูลผิดตอนค่ำ ต้องผ่านทุกเหตุการณ์ ในงบ ${BUDGET.toLocaleString()} บาท`,
    objectives: [{ id: 'test', th: 'ผ่านการจำลองวันเด็กครบ 5 ข้อ', check: (c) => !!c.testScore && c.testScore.score >= c.testScore.total }],
    theory: {
      title: 'Autoscaling, หลายโซน และข้อมูลสำรอง',
      body: [
        'Autoscaling เพิ่มเครื่องเองเมื่อคนเยอะ ลดเครื่องเมื่อคนน้อย จ่ายเงินเท่าที่ใช้ แต่เครื่องใหม่ใช้เวลาเปิด 10 นาที จึงต้องเผื่อไว้ (เป้าหมายราว 70%)',
        'กระจายเครื่องไว้ 2 โซน (ศูนย์ข้อมูลคนละแห่ง) ถ้าโซนหนึ่งดับ อีกโซนยังทำงานต่อได้',
        'สำรองข้อมูลทุกคืน เผื่อข้อมูลหายหรือถูกลบผิด',
      ],
    },
    hints: ['เปิด Autoscaling (ขั้นต่ำ 2 · สูงสุด 8 · เป้าหมาย 70%), ใช้ 2 โซน และเปิดข้อมูลสำรอง', 'ถ้าข้อ "ไม่ล่ม" ไม่ผ่าน ให้ลดเป้าหมายลงเพื่อเผื่อเวลาเปิดเครื่อง ถ้าเกินงบให้ลดจำนวนเครื่องสูงสุด'],
  },
  {
    id: 7,
    title: 'ภารกิจสุดท้าย: แบบทดสอบ',
    short: 'แบบทดสอบ',
    minutes: 3,
    intro: 'ทบทวน 6 ข้อ แล้วรับใบประกาศนักวิศวกรแพลตฟอร์มดิจิทัลฝึกหัด',
    objectives: [{ id: 'quiz', th: 'ทำแบบทดสอบครบ 6 ข้อ', check: (c) => c.finalDone }],
    theory: { title: 'เส้นทางของวิศวกรแพลตฟอร์มดิจิทัล', body: ['ด้านที่ 1 โครงสร้างพื้นฐานคลาวด์: สิ่งที่ทำวันนี้', 'ด้านที่ 2 ปัญญาประดิษฐ์แพลตฟอร์ม: ใช้ AI วิเคราะห์ข้อมูลผู้ใช้', 'ด้านที่ 3 ความปลอดภัยและการเข้าถึง: ป้องกันข้อมูลรั่วไหล ต่อยอดจาก HTTPS ไฟร์วอลล์ และ WAF ที่ทำวันนี้'] },
    hints: ['อ่านคำอธิบายหลังตอบแต่ละข้อ', 'ทบทวนได้จากปุ่ม "ทฤษฎี"'],
  },
]

export function platObjectives(m: PlatMission, c: PlatCtx): Record<string, boolean> {
  return Object.fromEntries(m.objectives.map((o) => [o.id, o.check(c)]))
}

export const PLAT_MINI_QUIZ: QuizQuestion[] = [
  { id: 'pl-m-lb', topic: 'Load Balancer', q: 'ตัวกระจายงาน (Load Balancer) ทำหน้าที่อะไร?', choices: ['เก็บข้อมูลการจอง', 'แบ่งคำขอไปยังเซิร์ฟเวอร์หลายเครื่องเท่า ๆ กัน', 'ส่งคลิปวิดีโอ', 'ลบข้อมูลเก่า'], answer: 1, explain: 'ทำให้ทุกเครื่องช่วยกันทำงาน และหยุดส่งงานให้เครื่องที่เสีย' },
  { id: 'pl-m-dns', topic: 'DNS', q: 'ถ้ายังไม่ได้ผูกชื่อเว็บ (DNS) จะเกิดอะไรขึ้น?', choices: ['คนหาแอปไม่เจอ', 'แอปเร็วขึ้น', 'ประหยัดเงิน', 'ไม่มีผล'], answer: 0, explain: 'DNS แปลงชื่อเว็บเป็นที่อยู่ของเครื่อง เหมือนสมุดโทรศัพท์ของอินเทอร์เน็ต' },
  { id: 'pl-m-db', topic: 'ฐานข้อมูล', q: 'ฐานข้อมูลเก็บอะไรในแอปนี้?', choices: ['คลิปหุ่นยนต์เต้น', 'ภาพพื้นหลัง', 'ข้อมูลการจองรอบและบัญชีผู้ใช้', 'ไม่ได้เก็บอะไร'], answer: 2, explain: 'ข้อมูลที่ต้องจำและห้ามหาย อยู่ในฐานข้อมูล ส่วนรูปและคลิปเก็บในที่เก็บไฟล์และส่งผ่าน CDN' },
]

export const PLAT_FINAL_QUIZ: QuizQuestion[] = [
  { id: 'pl-q-scale', topic: 'Scale out', q: 'มีคนเข้า 3,000 ครั้ง/วินาที เครื่องละ 500 ใช้ไม่เกิน 75% ต้องใช้กี่เครื่อง?', choices: ['4', '6', '8', '12'], answer: 2, explain: '500 × 0.75 = 375 ต่อเครื่อง → 3,000 ÷ 375 = 8 เครื่อง' },
  { id: 'pl-q-cache', topic: 'แคช', q: 'เพิ่มเซิร์ฟเวอร์แล้วแต่ยังล่มเพราะฐานข้อมูลรับไม่ไหว ควรทำอะไร?', choices: ['ใช้แคชจำคำตอบที่ถูกถามบ่อย', 'เพิ่มเซิร์ฟเวอร์อีก', 'ปิดแอป', 'ลบข้อมูล'], answer: 0, explain: 'ทุกเซิร์ฟเวอร์ยังถามฐานข้อมูลตัวเดิม แคชช่วยลดคำถามที่ไปถึงฐานข้อมูล' },
  { id: 'pl-q-cdn', topic: 'CDN', q: 'ทำไมใช้ CDN แล้วต้องใช้เซิร์ฟเวอร์น้อยลง?', choices: ['CDN ฟรี', 'CDN ทำให้คนเข้าน้อยลง', 'ไม่จริง', 'รูปและคลิปถูกส่งจาก CDN เซิร์ฟเวอร์แอปจึงเหลืองานน้อยลง'], answer: 3, explain: 'ราว 40% ของคำขอคือรูปและคลิป ซึ่งย้ายไปให้ CDN ส่งแทน' },
  { id: 'pl-q-auto', topic: 'Autoscaling', q: 'Autoscaling ช่วยประหยัดเงินได้อย่างไร?', choices: ['ทำให้เครื่องถูกลง', 'ลดจำนวนเครื่องเองตอนคนน้อย จ่ายเท่าที่ใช้', 'ปิดแอปตอนกลางคืน', 'ไม่ช่วย'], answer: 1, explain: 'เปิดเครื่องไว้เท่าช่วงพีคตลอดวันคือจ่ายเงินให้เครื่องที่ไม่ได้ใช้งาน' },
  { id: 'pl-q-zone', topic: 'ความเสถียร', q: 'ทำไมต้องกระจายเครื่องไว้ 2 โซน?', choices: ['ถ้าศูนย์ข้อมูลแห่งหนึ่งดับ อีกแห่งยังให้บริการต่อได้', 'ให้ดูเยอะ', 'ประหยัดไฟ', 'บังคับตามกฎหมาย'], answer: 0, explain: 'ไม่ฝากทุกอย่างไว้ที่เดียว (ไม่เอาไข่ทั้งหมดใส่ตะกร้าใบเดียว)' },
  { id: 'pl-q-sec', topic: 'ความปลอดภัย', q: 'บอทยิงคำขอจองปลอมจนแอปล่ม วิธีไหนแก้ได้ตรงจุดที่สุด?', choices: ['เพิ่มเซิร์ฟเวอร์ให้พอรับบอท', 'ปิด HTTPS ให้เร็วขึ้น', 'เปิด WAF กรองคำขอจากบอทออก', 'ลบข้อมูลสำรอง'], answer: 2, explain: 'บอทยิงเพิ่มได้เรื่อย ๆ เพิ่มเครื่องเท่าไรก็ไม่พอและเปลืองเงิน ต้องกรองบอทออกตั้งแต่ทางเข้า' },
]

/* ---------------- guided steps ---------------- */
export interface PlatGuideStep {
  id: string
  kind: 'info' | 'select' | 'dns' | 'db' | 'lb' | 'servers' | 'cache' | 'cdn' | 'https' | 'dbPrivate' | 'waf' | 'autoscale' | 'zones' | 'backup' | 'test' | 'observe'
  title: string
  why: string
  device?: DeviceId
  value?: number
  panel?: 'mission' | 'build' | 'data' | 'day'
  observe?: 'miniQuiz' | 'quiz'
  camera?: 'overview' | 'entry' | 'servers' | 'data' | 'screen'
  check: (c: PlatCtx) => boolean
}

/** camera view that shows each part best */
const DEVICE_CAM: Record<DeviceId, NonNullable<PlatGuideStep['camera']>> = { users: 'entry', dns: 'entry', shield: 'entry', lb: 'entry', servers: 'servers', db: 'data', cache: 'data', cdn: 'entry', backup: 'data', monitor: 'screen' }

export function platGuideSteps(mission: number): PlatGuideStep[] {
  return rawSteps(mission).map((s) => (s.device && !s.camera ? { ...s, camera: DEVICE_CAM[s.device] } : s))
}

function rawSteps(mission: number): PlatGuideStep[] {
  switch (mission) {
    case 0:
      return [{ id: 'm0', kind: 'info', title: 'อ่านแนะนำแล็บแล้วกด "เริ่มเลย"', why: 'จากนั้นโหมดพาทำจะชี้จุดที่ต้องแตะทีละขั้น', check: (c) => !!c.tutorial.seenIntro }]
    case 1:
      return [
        ...(['dns', 'lb', 'servers', 'db', 'cdn'] as DeviceId[]).map<PlatGuideStep>((d) => ({ id: `m1-${d}`, kind: 'select', device: d, title: `แตะ "${DEVICE_INFO[d].nameTh}" ที่ลูกศรชี้`, why: DEVICE_INFO[d].func, check: (c) => c.found.includes(d) || c.found.length >= PLAT_FIND_TARGET })),
        { id: 'm1-quiz', kind: 'observe', observe: 'miniQuiz', title: 'ตอบ Mini quiz 3 ข้อในแผงภารกิจ', why: 'ทบทวนสิ่งที่อ่านในการ์ด', panel: 'mission', check: (c) => c.miniQuizCorrect >= 3 },
      ]
    case 2:
      return [
        { id: 'dns', kind: 'dns', device: 'dns', title: 'ผูกชื่อเว็บ nova-friends.app', why: 'ให้คนพิมพ์ชื่อเว็บแล้วเจอแอป', check: (c) => c.cfg.dns },
        { id: 'db', kind: 'db', device: 'db', title: 'ต่อแอปกับฐานข้อมูล', why: 'แอปต้องจำได้ว่าใครจองรอบไหน', check: (c) => c.cfg.dbLinked },
      ]
    case 3:
      return [
        { id: 'lb', kind: 'lb', device: 'lb', title: 'เปิดตัวกระจายงาน (Load Balancer)', why: 'ไม่มีตัวกระจายงาน เพิ่มเครื่องไปก็ได้งานแค่เครื่องเดียว', check: (c) => c.cfg.lb },
        { id: 'servers8', kind: 'servers', value: 8, device: 'servers', title: 'เพิ่มเซิร์ฟเวอร์เป็น 8 เครื่อง', why: '3,000 ÷ (500 × 75%) = 8 เครื่อง', check: (c) => c.cfg.lb && c.peak.serverLoad <= SAFE_LOAD },
      ]
    case 4:
      return [
        { id: 'cache', kind: 'cache', device: 'cache', title: 'เปิดแคชให้ฐานข้อมูล', why: 'ฐานข้อมูลได้คำถาม 3,000 ครั้ง/วินาที เกินที่รับได้ 1,200 แคชตอบแทนได้ 80%', check: (c) => c.cfg.cache },
        { id: 'cdn', kind: 'cdn', device: 'cdn', title: 'เปิด CDN ส่งรูปและคลิป', why: 'เซิร์ฟเวอร์แอปจะเหลืองานแค่ 60%', check: (c) => c.cfg.cdn },
        { id: 'servers5', kind: 'servers', value: 5, device: 'servers', title: 'ลดเซิร์ฟเวอร์เหลือ 5 เครื่อง', why: '1,800 ÷ 375 = 4.8 → 5 เครื่องก็พอ ประหยัดไป 3 เครื่อง', check: (c) => c.cfg.servers <= 5 && c.peak.serverLoad <= SAFE_LOAD },
      ]
    case 5:
      return [
        { id: 'waf', kind: 'waf', device: 'shield', title: 'เปิด WAF กรองบอท', why: 'บอทยิงจองปลอม 4,000 ครั้ง/วินาที เพิ่มเครื่องไม่ทัน ต้องกรองทิ้งตั้งแต่ทางเข้า', check: (c) => c.cfg.waf },
        { id: 'https', kind: 'https', device: 'shield', title: 'เปิด HTTPS เข้ารหัสข้อมูล', why: 'รหัสผ่านและเบอร์โทรที่ส่งผ่าน Wi-Fi สาธารณะจะไม่ถูกดักอ่าน', check: (c) => c.cfg.https },
        { id: 'dbPrivate', kind: 'dbPrivate', device: 'db', title: 'ตั้งไฟร์วอลล์ให้ฐานข้อมูล', why: 'ให้เฉพาะเซิร์ฟเวอร์แอปคุยกับฐานข้อมูลได้ คนจากอินเทอร์เน็ตเข้าไม่ได้', check: (c) => c.cfg.dbPrivate },
      ]
    case 6:
      return [
        { id: 'autoscale', kind: 'autoscale', device: 'servers', title: 'เปิด Autoscaling: ขั้นต่ำ 2 · สูงสุด 8 · เป้าหมาย 70%', why: 'เพิ่มเครื่องเองตอนคนเยอะ ลดตอนคนน้อย เป้าหมาย 70% เผื่อเวลาเปิดเครื่องใหม่ 10 นาที', check: (c) => c.cfg.autoscale && c.cfg.asTarget <= 0.8 && c.cfg.asMax >= 5 },
        { id: 'zones', kind: 'zones', device: 'servers', title: 'กระจายเครื่องไว้ 2 โซน', why: 'ถ้าศูนย์ข้อมูลโซนหนึ่งดับ อีกโซนยังทำงานต่อ', check: (c) => c.cfg.zones === 2 },
        { id: 'backup', kind: 'backup', device: 'backup', title: 'เปิดสำรองข้อมูลทุกคืน', why: 'กู้คืนได้ถ้ามีคนลบข้อมูลผิด', check: (c) => c.cfg.backup },
        { id: 'test', kind: 'test', device: 'monitor', title: 'กด "▶ จำลองวันเด็กทั้งวัน"', why: 'ดูว่าแอปผ่านทุกเหตุการณ์ในงบหรือไม่', panel: 'day', check: (c) => !!c.testScore && c.testScore.score >= c.testScore.total },
      ]
    case 7:
      return [{ id: 'quiz', kind: 'observe', observe: 'quiz', title: 'ทำแบบทดสอบ 6 ข้อในแผงภารกิจ', why: 'ทุกข้อมีคำอธิบายหลังตอบ', panel: 'mission', check: (c) => c.finalDone }]
    default:
      return []
  }
}

export function platGuide(mission: number, c: PlatCtx) {
  const steps = platGuideSteps(mission).map((step) => ({ step, done: step.check(c) }))
  const index = steps.findIndex((s) => !s.done)
  const current = index >= 0 ? steps[index].step : null
  let note: string | null = null
  if (mission === 3 && c.cfg.lb && c.peak.dbLoad > 1) note = `ฐานข้อมูลก็รับไม่ไหวเหมือนกัน (${Math.round(c.peak.dbLoad * 100)}%) เดี๋ยวแก้ในภารกิจถัดไป`
  if (mission === 5 && !c.cfg.waf) note = `ตอนนี้บอทกำลังโจมตี คำขอล้มเหลว ${Math.round(c.attack.errors * 100)}% เพิ่มเครื่องไม่ช่วย ต้องเปิด WAF`
  if (mission === 3 && !c.cfg.lb && c.cfg.servers > 1) note = 'มีหลายเครื่องแต่ยังไม่มีตัวกระจายงาน คนทั้งหมดยังวิ่งไปเครื่องแรกเครื่องเดียว'
  return { steps, index: index >= 0 ? index : steps.length, total: steps.length, current, note }
}
