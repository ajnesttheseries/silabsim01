/** Platform Stage 3 missions and quiz (no UI imports, so tests can load it in node). */
import type { QuizQuestion } from '../../../engine/quiz'
import { progressStore } from '../../framework/progress'
import type { S3Ctx, S3Mission } from '../../framework/types'
import { useDevice } from '../../link/device'
import { adminSet, runAttack, runPentest, usePlat3, type Plat3State } from './state'

type C = S3Ctx<Plat3State>
const dev = () => useDevice.getState()
const lab = () => usePlat3.getState()
const st = () => progressStore('plat3', QUIZ.length).getState()
const openTab = (t: string) => () => {
  st().setTab(t)
  if (st().sheet === 'hidden' || st().sheet === 'peek') st().setSheet('half')
}
const done = (c: C, m: string) => c.lab.done.includes(m)

export const QUIZ: QuizQuestion[] = [
  {
    id: 'p3-authn',
    topic: 'ยืนยันตัวตน vs กำหนดสิทธิ์',
    q: 'ข้อใดเป็น "การยืนยันตัวตน" (Authentication) ไม่ใช่ "การกำหนดสิทธิ์" (Authorization)?',
    choices: ['ตรวจลายเซ็นว่าข้อความมาจากบอร์ดที่ลงทะเบียนไว้จริง', 'กำหนดว่าครูสั่งเปิดพัดลมได้', 'กำหนดว่านักเรียนดูข้อมูลได้อย่างเดียว', 'กำหนดว่าผู้ดูแลเปลี่ยนการตั้งค่าได้'],
    answer: 0,
    explain: 'Authentication ตอบว่า "เป็นใคร เป็นของจริงไหม" ส่วน Authorization ตอบว่า "ทำอะไรได้บ้าง" ระบบที่ปลอดภัยต้องมีทั้งสองอย่าง',
  },
  {
    id: 'p3-hmac',
    topic: 'ลายเซ็น HMAC',
    q: 'ข้อความจากบอร์ดมีลายเซ็น HMAC ที่ตรวจแล้วถูกต้อง สิ่งนี้พิสูจน์อะไร?',
    choices: ['ข้อความถูกเข้ารหัส คนอื่นอ่านไม่ออก', 'ข้อความมาจากผู้ที่มีกุญแจลับ และไม่ถูกแก้ระหว่างทาง', 'ข้อความเพิ่งส่งมาใหม่ ไม่ใช่ของเก่า', 'บอร์ดมีแบตเตอรี่เหลือมาก'],
    answer: 1,
    explain: 'HMAC พิสูจน์ที่มาและความครบถ้วนของข้อความ แต่ไม่ได้ซ่อนเนื้อหา (ต้องเข้ารหัสเพิ่ม เช่น TLS) และไม่ได้บอกว่าเป็นข้อความใหม่',
  },
  {
    id: 'p3-replay',
    topic: 'การโจมตีแบบส่งซ้ำ',
    q: 'ผู้โจมตีดักข้อความจริงที่มีลายเซ็นถูกต้องไว้ แล้วส่งซ้ำภายหลัง วิธีใดกันได้?',
    choices: ['ตรวจลายเซ็นให้ละเอียดขึ้น', 'ใช้เลขลำดับ (seq) ที่ต้องเพิ่มขึ้นเสมอ เลขซ้ำหรือเก่าถูกทิ้ง', 'เปลี่ยนสีแดชบอร์ด', 'ให้บอร์ดส่งข้อมูลช้าลง'],
    answer: 1,
    explain: 'ข้อความที่ถูกส่งซ้ำมีลายเซ็นถูกต้องเพราะเป็นของจริง จึงต้องตรวจความใหม่ด้วยเลขลำดับ เวลา หรือ nonce',
  },
  {
    id: 'p3-rate',
    topic: 'จำกัดอัตราและ DoS',
    q: 'ทำไมการจำกัดอัตรา (Rate limit) จึงควรเป็นด่านแรก ก่อนตรวจลายเซ็น?',
    choices: ['เพราะนับจำนวนข้อความได้เร็วมาก ตัดข้อความท่วมได้ก่อนระบบเสียแรงคำนวณลายเซ็น', 'เพราะลายเซ็นไม่สำคัญ', 'เพราะทำให้บอร์ดส่งข้อมูลเร็วขึ้น', 'เพราะใช้แทนรหัสผ่านได้'],
    answer: 0,
    explain: 'การโจมตีแบบ DoS พยายามส่งจนระบบล้นและบริการผู้ใช้จริงไม่ได้ การนับข้อความใช้แรงน้อย จึงควรตัดตั้งแต่ต้นทาง',
  },
  {
    id: 'p3-least',
    topic: 'สิทธิ์น้อยที่สุด',
    q: 'หลัก "สิทธิ์น้อยที่สุด" (Least Privilege) หมายถึงข้อใด?',
    choices: ['ให้ทุกคนเป็นผู้ดูแลระบบ จะได้ไม่ต้องขอสิทธิ์', 'ให้แต่ละคนมีสิทธิ์เท่าที่งานของตนต้องใช้เท่านั้น', 'ไม่ให้ใครเข้าระบบเลย', 'ให้สิทธิ์ตามอายุของผู้ใช้'],
    answer: 1,
    explain: 'ถ้าบัญชีนักเรียนถูกขโมย ผู้ร้ายก็ทำได้แค่ดูข้อมูล ความเสียหายจึงจำกัด',
  },
]

export const MISSIONS: S3Mission<Plat3State>[] = [
  {
    id: 0,
    title: 'เปิดศูนย์ควบคุมแพลตฟอร์ม IoT',
    short: 'แนะนำแล็บ',
    minutes: 1,
    intro: 'แพลตฟอร์ม IoT ต้องเชื่อเฉพาะอุปกรณ์ของจริงและคนที่มีสิทธิ์ วันนี้น้องจะเป็นวิศวกรแพลตฟอร์มที่สร้างด่านตรวจและลองโจมตีระบบของตัวเอง',
    steps: [{ id: 'intro', title: 'อ่านแนะนำแล้วกด "เริ่มเลย"', why: 'จากนั้นกล่องคำแนะนำจะบอกทีละขั้น', check: (c) => c.seenIntro }],
    theory: ['ด่านที่ 3 "ความปลอดภัยและการเข้าถึง": ยืนยันตัวตนของอุปกรณ์ กำหนดสิทธิ์ของผู้ใช้ และป้องกันการโจมตี', 'การโจมตีทั้งหมดในแล็บนี้เป็นการจำลองภายในหน้านี้กับบอร์ดของเราเองเท่านั้น'],
  },
  {
    id: 1,
    title: 'ลงทะเบียนอุปกรณ์',
    short: 'ลงทะเบียน',
    minutes: 3,
    intro: 'แพลตฟอร์มต้องรู้ว่าข้อความมาจากบอร์ดของเราจริง จึงมอบกุญแจลับให้บอร์ดไว้เซ็นทุกข้อความ',
    steps: [
      { id: 'live', title: 'ให้บอร์ดออนไลน์', why: 'ต้องมีบอร์ดส่งข้อมูลมาก่อนจึงลงทะเบียนได้', real: 'เลือก "ESP32 ผ่าน USB" ในแท็บ 🔌', action: { label: 'ใช้บอร์ดจำลอง', run: () => void dev().connect('virtual') }, check: (c) => c.live, part: 'esp32' },
      {
        id: 'register',
        title: 'สร้างกุญแจลับแล้วส่งเข้าบอร์ด',
        why: 'บอร์ดกับแพลตฟอร์มรู้กุญแจเดียวกัน คนอื่นไม่รู้',
        real: 'ต่อบอร์ดจริงทาง USB เพราะบอร์ดรับกุญแจทาง USB เท่านั้น ไม่รับจากคลาวด์',
        action: {
          label: '🔑 ลงทะเบียนบอร์ด',
          run: () => {
            lab().actAs('admin')
            lab().register()
          },
        },
        check: (c) => done(c, 'keySent'),
        panel: 'devices',
      },
      { id: 'verified', title: 'รอข้อความที่มีลายเซ็นถูกต้อง 3 ข้อความ', why: 'บอร์ดเซ็นทุกข้อความด้วยกุญแจ แพลตฟอร์มจึงตรวจได้ว่าเป็นของจริง', action: { label: 'ดูตัวนับในแท็บ 📟', run: openTab('devices') }, check: (c) => done(c, 'verified3'), panel: 'devices', part: 'server' },
    ],
    theory: ['ลายเซ็น = HMAC-SHA256(กุญแจลับ, ข้อความ) ใครไม่มีกุญแจจะสร้างลายเซ็นที่ถูกต้องไม่ได้', 'กุญแจลับต้องส่งทางช่องทางที่ปลอดภัย (สาย USB) ไม่ส่งผ่านอินเทอร์เน็ตแบบเปิด'],
  },
  {
    id: 2,
    title: 'ข้อมูลปลอมต้องไม่ผ่าน',
    short: 'กันข้อมูลปลอม',
    minutes: 3,
    intro: 'ผู้โจมตีส่งค่าอุณหภูมิปลอมเข้ามาได้ไหม? ลองดูก่อนว่าระบบที่ไม่ตรวจอะไรเลยเป็นอย่างไร แล้วสร้างด่านตรวจ',
    steps: [
      {
        id: 'fake-in',
        title: 'ลองส่งค่าปลอม 99 °C ตอนยังไม่มีเกราะ',
        why: 'ดูว่าระบบที่ไม่ตรวจอะไรเลยถูกหลอกง่ายแค่ไหน',
        action: {
          label: '🕵️ ส่งค่าปลอม',
          run: () => {
            if (lab().requireSig) adminSet('requireSig', false)
            void runAttack('fake')
          },
        },
        check: (c) => done(c, 'fakeIn'),
        panel: 'attack',
        part: 'attacker',
      },
      { id: 'sig-on', title: 'เปิด "ต้องมีลายเซ็นถูกต้อง"', why: 'ข้อมูลที่ไม่ได้เซ็นด้วยกุญแจของเราจะถูกทิ้ง', action: { label: '🔒 เปิดตรวจลายเซ็น', run: () => adminSet('requireSig', true) }, check: (c) => c.lab.requireSig || done(c, 'fakeBlocked'), panel: 'attack', part: 'server' },
      { id: 'fake-blocked', title: 'ส่งค่าปลอมอีกครั้ง', why: 'คราวนี้ด่านตรวจต้องบล็อกได้', action: { label: '🕵️ ส่งค่าปลอมอีกครั้ง', run: () => void runAttack('fake') }, check: (c) => done(c, 'fakeBlocked'), panel: 'attack' },
    ],
    theory: ['ข้อมูลปลอมอันตรายมาก เช่น หลอกว่าร้อนจัดให้ระบบเปิดพัดลมหรือส่งสัญญาณเตือนภัยปลอม', 'ด่านตรวจทิ้งข้อความก่อนจะถึงแดชบอร์ด ข้อมูลปลอมจึงไม่เคยถูกแสดงหรือใช้งาน'],
  },
  {
    id: 3,
    title: 'สิทธิ์การเข้าถึง',
    short: 'สิทธิ์',
    minutes: 4,
    intro: 'รู้ว่าใครเป็นใครแล้ว ต่อไปต้องกำหนดว่าแต่ละคนทำอะไรได้บ้าง ให้สิทธิ์เท่าที่จำเป็นเท่านั้น',
    steps: [
      {
        id: 'roles',
        title: 'ตั้งสิทธิ์ให้แต่ละคนเท่าที่จำเป็น',
        why: 'ตอนนี้ทุกคนเป็นผู้ดูแลระบบ ซึ่งอันตรายมาก',
        action: {
          label: '👥 ตั้งสิทธิ์ให้',
          run: () => {
            lab().leastPrivilege()
            lab().command({ t: 'c', relay: 0 }, 'admin')
          },
        },
        check: (c) => done(c, 'roles'),
        panel: 'access',
      },
      {
        id: 'deny',
        title: 'สวมบทนักเรียน แล้วสั่งเปิดพัดลม',
        why: 'นักเรียนดูได้อย่างเดียว ระบบต้องปฏิเสธและจดบันทึก',
        action: {
          label: '🧑‍🎓 ลองเป็นนักเรียน',
          run: () => {
            lab().actAs('student')
            lab().command({ t: 'c', relay: 1 })
          },
        },
        check: (c) => done(c, 'viewerDenied'),
        panel: 'access',
      },
      {
        id: 'allow',
        title: 'สวมบทครู แล้วสั่งเปิดพัดลม',
        why: 'ครูมีสิทธิ์สั่งงาน พัดลมจริงต้องหมุนตาม',
        real: 'ดูพัดลมบนบอร์ดจริงหมุน',
        action: {
          label: '👩‍🏫 ลองเป็นครู',
          run: () => {
            lab().actAs('teacher')
            lab().command({ t: 'c', relay: 1 })
          },
        },
        check: (c) => done(c, 'operatorFan'),
        panel: 'access',
        part: 'relay',
      },
    ],
    theory: ['ผู้ชม = ดูอย่างเดียว · ผู้ควบคุม = สั่งงานได้ · ผู้ดูแลระบบ = ตั้งค่าได้ (Role-based access control)', 'ทุกคำสั่งที่ถูกปฏิเสธถูกจดลงบันทึก ใช้ตรวจสอบย้อนหลังได้ว่าใครพยายามทำอะไร'],
  },
  {
    id: 4,
    title: 'กันส่งซ้ำและกันถล่ม',
    short: 'ส่งซ้ำ/ถล่ม',
    minutes: 4,
    intro: 'ลายเซ็นกันข้อมูลปลอมได้ แต่ถ้าผู้โจมตีดักข้อความจริงมาส่งซ้ำ หรือส่งรัว ๆ จนระบบล้นล่ะ?',
    steps: [
      {
        id: 'replay-in',
        title: 'ลองดักข้อความจริงแล้วส่งซ้ำ',
        why: 'ลายเซ็นยังถูกต้อง เพราะเป็นข้อความจริงที่ถูกดักมา',
        action: {
          label: '🔁 ส่งซ้ำ',
          run: () => {
            if (lab().replay) adminSet('replay', false)
            void runAttack('replay')
          },
        },
        check: (c) => done(c, 'replayIn'),
        panel: 'attack',
        part: 'attacker',
      },
      { id: 'replay-on', title: 'เปิด "กันส่งซ้ำ"', why: 'ทุกข้อความมีเลขลำดับ (seq) เลขเก่าหรือเลขซ้ำจะถูกทิ้ง', action: { label: '🔢 เปิดกันส่งซ้ำ', run: () => adminSet('replay', true) }, check: (c) => c.lab.replay || done(c, 'replayBlocked'), panel: 'attack' },
      { id: 'replay-blocked', title: 'ส่งซ้ำอีกครั้ง', why: 'เลขลำดับเก่าไปแล้ว ต้องถูกบล็อก', action: { label: '🔁 ส่งซ้ำอีกครั้ง', run: () => void runAttack('replay') }, check: (c) => done(c, 'replayBlocked'), panel: 'attack' },
      { id: 'rate-on', title: 'เปิด "จำกัดอัตรา"', why: 'ผู้ส่งที่ส่งเกิน 10 ข้อความต่อวินาทีจะถูกตัด', action: { label: '🚦 เปิดจำกัดอัตรา', run: () => adminSet('rateLimit', true) }, check: (c) => c.lab.rateLimit || done(c, 'floodBlocked'), panel: 'attack' },
      { id: 'flood', title: 'ลองถล่มด้วย 50 ข้อความ', why: 'ข้อความส่วนเกินถูกตัดทันที บอร์ดจริงยังส่งได้ตามปกติ', action: { label: '🌊 ถล่มเลย', run: () => void runAttack('flood') }, check: (c) => done(c, 'floodBlocked'), panel: 'attack', part: 'attacker' },
    ],
    theory: ['บอร์ดนับเลขลำดับ (seq) เพิ่มขึ้นทุกข้อความ ข้อความที่เลขไม่ใหม่กว่าเดิมคือของเก่าที่ถูกส่งซ้ำ', 'จำกัดอัตราแยกตามผู้ส่ง ผู้โจมตีถูกตัด แต่บอร์ดของจริงยังส่งข้อมูลได้'],
  },
  {
    id: 5,
    title: 'ทดสอบเจาะระบบ',
    short: 'ทดสอบเจาะระบบ',
    minutes: 4,
    intro: 'ภารกิจท้าทาย: ปล่อยการโจมตีทั้ง 5 แบบพร้อมกัน ระบบต้องกันได้หมดโดยที่บอร์ดจริงยังทำงานต่อได้',
    steps: [
      {
        id: 'all-on',
        title: 'เปิดเกราะครบทั้ง 3 ชั้น',
        why: 'จำกัดอัตรา → ตรวจลายเซ็น → กันส่งซ้ำ ทำงานต่อกันเป็นลำดับ',
        action: {
          label: '🛡️ เปิดเกราะทั้งหมด',
          run: () => {
            adminSet('rateLimit', true)
            adminSet('requireSig', true)
            adminSet('replay', true)
          },
        },
        check: (c) => (c.lab.rateLimit && c.lab.requireSig && c.lab.replay) || done(c, 'penPass'),
        panel: 'attack',
      },
      { id: 'pentest', title: 'รันทดสอบเจาะระบบ 5 แบบ', why: 'ผ่านเมื่อกันได้ทั้งหมด และข้อความที่เซ็นถูกต้องจากบอร์ดจริงยังเข้ามาได้', real: 'ให้บอร์ดจริงต่ออยู่ตลอดการทดสอบ', action: { label: '🧪 เริ่มทดสอบ', run: () => void runPentest() }, check: (c) => done(c, 'penPass'), panel: 'attack', part: 'server' },
      { id: 'audit', title: 'เปิดบันทึกดูหลักฐาน', why: 'ทุกการโจมตีและการปฏิเสธถูกจดไว้ ใช้ตรวจสอบย้อนหลังได้', action: { label: '📜 เปิดบันทึก', run: openTab('audit') }, check: (c) => done(c, 'auditAfterPen'), panel: 'audit' },
    ],
    theory: ['การทดสอบเจาะระบบ (Penetration test) คือการลองโจมตีระบบของตัวเองอย่างได้รับอนุญาต เพื่อหาช่องโหว่ก่อนผู้ร้าย', 'ระบบที่ดีต้องปลอดภัยและยังใช้งานได้ ถ้ากันผู้ร้ายจนบอร์ดจริงใช้ไม่ได้ก็ถือว่าล้มเหลว'],
  },
  {
    id: 6,
    title: 'แบบทดสอบ',
    short: 'แบบทดสอบ',
    minutes: 3,
    intro: 'ทบทวนสิ่งที่วิศวกรแพลตฟอร์มทำเพื่อให้ระบบ IoT เชื่อถือได้',
    steps: [{ id: 'quiz', title: 'ทำแบบทดสอบ 5 ข้อในแผงภารกิจ', why: 'ทุกข้อมีคำอธิบายหลังตอบ', action: { label: 'เปิดแบบทดสอบ', run: openTab('mission') }, check: (c) => c.quizDone, panel: 'mission' }],
    theory: [],
  },
]
