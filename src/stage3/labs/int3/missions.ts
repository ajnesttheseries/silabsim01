/** Integrator Stage 3 missions and quiz (no UI imports, so tests can load it in node). */
import type { QuizQuestion } from '../../../engine/quiz'
import { progressStore } from '../../framework/progress'
import type { S3Mission } from '../../framework/types'
import { useDevice } from '../../link/device'
import { findFlow } from './flow'
import { pressButton, useInt3, type Int3State } from './state'

const dev = () => useDevice.getState()
const lab = () => useInt3.getState()
const st = () => progressStore('int3', QUIZ.length).getState()
const openTab = (t: string) => () => {
  st().setTab(t)
  if (st().sheet === 'hidden' || st().sheet === 'peek') st().setSheet('half')
}
const round1 = (v: number) => Math.round(v * 10) / 10
const pressTimes = (n: number) => {
  for (let i = 0; i < n; i++) setTimeout(pressButton, i * 800)
}

export const QUIZ: QuizQuestion[] = [
  {
    id: 'i3-si',
    topic: 'การบูรณาการระบบ',
    q: 'งานของ System Integrator ด้านซอฟต์แวร์คืออะไร?',
    choices: ['เขียนเกมใหม่ทั้งหมดเอง', 'ทำให้อุปกรณ์และซอฟต์แวร์ต่างยี่ห้อส่งข้อมูลถึงกันและทำงานร่วมกันเป็นระบบเดียว', 'ซ่อมคอมพิวเตอร์ที่เสีย', 'ออกแบบโลโก้ให้โรงพยาบาล'],
    answer: 1,
    explain: 'ผู้บูรณาการระบบเชื่อมอุปกรณ์ แอป และบริการต่าง ๆ ให้ทำงานต่อกัน เช่น ปุ่มเรียก → แชทพยาบาล → ฐานข้อมูล',
  },
  {
    id: 'i3-topic',
    topic: 'ข้อความระหว่างระบบ',
    q: 'บอร์ดส่ง {"topic":"ward/bed1/call","payload":1} ส่วน topic มีไว้ทำอะไร?',
    choices: ['บอกว่าข้อความเป็นเรื่องอะไร มาจากไหน ผู้รับเลือกฟังเฉพาะเรื่องที่สนใจได้', 'เป็นรหัสผ่านของบอร์ด', 'บอกความเร็วอินเทอร์เน็ต', 'ไม่มีประโยชน์ ใส่ไว้เฉย ๆ'],
    answer: 0,
    explain: 'ใน MQTT และ Node-RED ผู้รับ subscribe ตาม topic ส่วน payload คือข้อมูลจริง เช่น 1 = กดเรียก',
  },
  {
    id: 'i3-map',
    topic: 'การแปลงข้อมูล',
    q: 'เซนเซอร์แสงส่งค่า 0–4095 แต่ระบบปลายทางต้องการเป็น % ควรใส่โหนดอะไรใน Flow?',
    choices: ['switch (เงื่อนไข)', 'map (แปลงข้อมูล)', 'retry (ลองใหม่)', 'debug'],
    answer: 1,
    explain: 'แต่ละระบบใช้หน่วยต่างกัน งานสำคัญของการบูรณาการคือแปลงข้อมูลให้ตรงกับที่ปลายทางต้องการ เช่น 2048 → 50 %',
  },
  {
    id: 'i3-retry',
    topic: 'การจัดการ error',
    q: 'API แชทล่ม 1 นาที ระหว่างนั้นผู้ป่วยกดเรียกพยาบาล Flow ที่ดีควรทำอย่างไร?',
    choices: ['ทิ้งข้อความไป', 'ปิดระบบทั้งหมด', 'บันทึก error เก็บข้อความเข้าคิว แล้วส่งใหม่เมื่อ API กลับมา', 'ส่งซ้ำรัว ๆ ทุกมิลลิวินาทีไม่หยุด'],
    answer: 2,
    explain: 'คิว + retry ทำให้ข้อความสำคัญไม่หาย ส่วนการส่งรัวไม่หยุดอาจทำให้ระบบที่เพิ่งฟื้นล่มซ้ำ',
  },
  {
    id: 'i3-db',
    topic: 'การบันทึกข้อมูล',
    q: 'ทำไมระบบเรียกพยาบาลควรบันทึกทุกการกดลงฐานข้อมูล?',
    choices: ['เพื่อให้ระบบช้าลง', 'เพื่อย้อนดูได้ว่าใครเรียกเมื่อไร พยาบาลมาเร็วแค่ไหน และใช้ปรับปรุงบริการ', 'เพราะแชทแสดงข้อความไม่ได้', 'ไม่จำเป็นต้องบันทึก'],
    answer: 1,
    explain: 'ฐานข้อมูลเป็นหลักฐานและข้อมูลสำหรับวิเคราะห์ เช่น เวลาตอบสนองเฉลี่ย ช่วงเวลาที่เรียกบ่อย',
  },
]

export const MISSIONS: S3Mission<Int3State>[] = [
  {
    id: 0,
    title: 'เปิดระบบเรียกพยาบาลอัจฉริยะ',
    short: 'แนะนำแล็บ',
    minutes: 1,
    intro: 'ผู้ป่วยกดปุ่มเดียว แล้วไฟ เสียง แชทพยาบาล และฐานข้อมูลต้องรู้พร้อมกัน วันนี้น้องจะเป็นคนต่อระบบเหล่านี้เข้าด้วยกัน',
    steps: [{ id: 'intro', title: 'อ่านแนะนำแล้วกด "เริ่มเลย"', why: 'จากนั้นกล่องคำแนะนำจะบอกทีละขั้น', check: (c) => c.seenIntro }],
    theory: ['ด่านที่ 3 "บูรณาการซอฟต์แวร์": เชื่อมอุปกรณ์จริงเข้ากับบริการซอฟต์แวร์ด้วย Flow แบบ Node-RED'],
  },
  {
    id: 1,
    title: 'Flow แรกของฉัน',
    short: 'Flow แรก',
    minutes: 3,
    intro: 'Flow คือเส้นทางของข้อความ: เริ่มจากเหตุการณ์หนึ่ง แล้วไปสั่งงานปลายทาง ลองให้ปุ่มบนบอร์ดสั่งไฟ LED',
    steps: [
      { id: 'live', title: 'ให้บอร์ดออนไลน์', why: 'Flow ทำงานเมื่อบอร์ดส่งข้อความมา', real: 'เลือก "ESP32 ผ่าน USB" หรือ "คลาวด์" ในแท็บ 🔌', action: { label: 'ใช้บอร์ดจำลอง', run: () => void dev().connect('virtual') }, check: (c) => c.live, part: 'esp32' },
      { id: 'build', title: 'สร้าง Flow: ปุ่ม → ไฟ LED แล้ว Deploy', why: 'Deploy = ส่ง Flow ขึ้นไปทำงานจริง', action: { label: 'สร้างและ Deploy ให้', run: () => lab().upsert('btn', [], [{ type: 'led' }]) }, check: (c) => !!findFlow(c.lab.flows, 'btn', [], ['led']), panel: 'flow' },
      { id: 'press', title: 'กดปุ่มบนบอร์ด 1 ครั้ง', why: 'ปุ่ม → Flow → สั่ง LED แล้วบอร์ดยืนยันว่าไฟเปลี่ยนจริง', real: 'กดปุ่มบนบอร์ดจริง แล้วดู LED ติดหรือดับ', action: { label: '🔘 กดปุ่ม', run: pressButton }, check: (c) => c.lab.latch.led, part: 'btn' },
    ],
    theory: ['Node-RED เป็นเครื่องมือต่อระบบด้วยโหนด ใช้กันมากในโรงงานและงาน IoT', 'ข้อความใน Flow เรียกว่า msg มี topic (เรื่องอะไร) และ payload (ข้อมูล)'],
  },
  {
    id: 2,
    title: 'เงื่อนไขและการแปลงข้อมูล',
    short: 'เงื่อนไข',
    minutes: 3,
    intro: 'ไม่ใช่ทุกข้อความที่ต้องส่งต่อ และบางค่าต้องแปลงก่อนให้ระบบอื่นใช้',
    steps: [
      {
        id: 'temp-flow',
        title: 'สร้าง Flow: อุณหภูมิ → เงื่อนไข → เสียงเตือน',
        why: 'ตั้งเกณฑ์สูงกว่าตอนนี้ 0.5 °C ห้องร้อนเกินเมื่อไรจึงเตือน',
        action: { label: 'สร้างและ Deploy ให้', run: () => lab().upsert('temp', [{ type: 'switch', op: '>', value: round1((dev().state.temp ?? 30) + 0.5) }], [{ type: 'buzz' }]) },
        check: (c) => !!findFlow(c.lab.flows, 'temp', ['switch'], ['buzz']),
        panel: 'flow',
      },
      { id: 'heat', title: 'ทำให้ห้องร้อนขึ้นจนเสียงเตือนดัง', why: 'เงื่อนไขส่งต่อเมื่ออุณหภูมิเพิ่งเกินเกณฑ์ จึงไม่ดังซ้ำทุกครั้ง', real: 'กุมเซนเซอร์ DHT22 ไว้ในมือ 10–20 วินาที', action: { label: '🔥 ทำให้ร้อนขึ้น (จำลอง)', run: () => dev().setEnv({ heat: 9 }) }, check: (c) => c.lab.latch.buzz, part: 'dht' },
      { id: 'light-flow', title: 'สร้าง Flow: แสง → แปลงเป็น % → Debug', why: 'ค่า 0–4095 คนอ่านยาก แปลงเป็น % ก่อนส่งต่อ', action: { label: 'สร้างและ Deploy ให้', run: () => lab().upsert('light', [{ type: 'map' }], [{ type: 'debug' }]) }, check: (c) => !!findFlow(c.lab.flows, 'light', ['map'], ['debug']), panel: 'flow' },
      { id: 'see', title: 'ดูค่าแสงเป็น % ในแท็บ Debug', why: 'Debug บอกว่าข้อความหน้าตาเป็นอย่างไรในแต่ละจุด', real: 'เอามือบังเซนเซอร์แสง แล้วดูค่าเปลี่ยน', action: { label: 'เปิดแท็บ 🐞 Debug', run: openTab('debug') }, check: (c) => c.lab.latch.mapped, panel: 'debug' },
    ],
    theory: ['switch = ทางแยก ส่งต่อเฉพาะข้อความที่ตรงเงื่อนไข', 'map = แปลงหน่วย เช่น 2048 จาก 4095 → 50 %', 'เซนเซอร์ส่งทุกครึ่งวินาที Flow นี้จำกัดไว้ 1 ข้อความต่อ 2 วินาทีเพื่อไม่ให้ล้น'],
  },
  {
    id: 3,
    title: 'ต่อบริการภายนอก',
    short: 'บริการ',
    minutes: 4,
    intro: 'กดปุ่มแล้วต้องแจ้งพยาบาลทางแชท และบันทึกลงฐานข้อมูลของโรงพยาบาล',
    steps: [
      { id: 'svc-flow', title: 'สร้าง Flow: ปุ่ม → แจ้งพยาบาล + บันทึก DB', why: 'ข้อความเดียวแยกไปได้หลายปลายทางพร้อมกัน', action: { label: 'สร้างและ Deploy ให้', run: () => lab().upsert('btn', [], [{ type: 'notify' }, { type: 'db' }]) }, check: (c) => !!findFlow(c.lab.flows, 'btn', [], ['notify', 'db']), panel: 'flow' },
      { id: 'press3', title: 'กดปุ่มเรียก 3 ครั้ง', why: 'ทุกครั้งที่กด พยาบาลได้แชท และฐานข้อมูลได้แถวใหม่', real: 'กดปุ่มบนบอร์ดจริง 3 ครั้ง', action: { label: '🔘 กดปุ่ม 3 ครั้ง', run: () => pressTimes(3) }, check: (c) => c.lab.stats.db >= 3 && c.lab.stats.notify >= 1, part: 'btn', panel: 'services' },
      { id: 'station', title: 'แตะจอสถานีพยาบาลในฉาก', why: 'พยาบาลเห็นการเรียกล่าสุดบนจอทันที', action: { label: 'แตะจอให้ดู', run: () => st().select('station') }, check: (c) => c.seen.includes('station'), part: 'station', camera: 'station' },
    ],
    theory: ['ระบบจริงคุยกันผ่าน API (HTTP) หรือ MQTT โดยส่ง payload เป็น JSON', 'ฐานข้อมูลช่วยย้อนดูได้ว่าใครเรียก เมื่อไร และพยาบาลมาเร็วแค่ไหน'],
  },
  {
    id: 4,
    title: 'รับมือเมื่อบริการล่ม',
    short: 'จัดการ error',
    minutes: 4,
    intro: 'บริการภายนอกล่มได้เสมอ วิศวกรต้องออกแบบให้การเรียกพยาบาลไม่หายไปไหน',
    steps: [
      { id: 'down', title: 'ทำให้ API ล่ม', why: 'ทดสอบเหตุร้ายก่อนใช้จริง ดีกว่าเจอตอนผู้ป่วยรอ', action: { label: '⛔ ทำให้ API ล่ม', run: () => lab().setApiDown(true) }, check: (c) => c.lab.latch.down, panel: 'services' },
      {
        id: 'lost',
        title: 'กดปุ่มเรียกตอน API ล่ม',
        why: 'Flow ที่ไม่จัดการ error ทำข้อความหาย ดูบรรทัดสีแดงใน Debug',
        real: 'กดปุ่มบนบอร์ดจริง 1 ครั้ง',
        action: {
          label: '🔘 กดปุ่ม',
          run: () => {
            lab().setApiDown(true)
            pressButton()
          },
        },
        check: (c) => c.lab.latch.lost || c.lab.latch.queued,
        part: 'btn',
        panel: 'debug',
      },
      { id: 'retry', title: 'เพิ่มโหนด 🔁 ลองใหม่ ใน Flow แจ้งพยาบาล', why: 'ส่งไม่สำเร็จก็เก็บเข้าคิวไว้ก่อน ไม่ทิ้ง', action: { label: 'เพิ่มและ Deploy ให้', run: () => lab().upsert('btn', [{ type: 'retry' }], [{ type: 'notify' }, { type: 'db' }]) }, check: (c) => !!findFlow(c.lab.flows, 'btn', ['retry'], ['notify', 'db']), panel: 'flow' },
      {
        id: 'queue',
        title: 'กดปุ่มเรียกอีกครั้ง (API ยังล่ม)',
        why: 'คราวนี้ข้อความรอในคิว ไม่หาย',
        real: 'กดปุ่มบนบอร์ดจริง 1 ครั้ง',
        action: {
          label: '🔘 กดปุ่ม',
          run: () => {
            lab().setApiDown(true)
            pressButton()
          },
        },
        check: (c) => c.lab.latch.queued,
        part: 'btn',
        panel: 'services',
      },
      { id: 'back', title: 'ทำให้ API กลับมา', why: 'ข้อความในคิวถูกส่งให้พยาบาลเองโดยอัตโนมัติ', action: { label: '✅ API กลับมา', run: () => lab().setApiDown(false) }, check: (c) => c.lab.latch.recovered, panel: 'services' },
    ],
    theory: ['error handling = วางแผนไว้ก่อนว่าถ้าพังจะทำอย่างไร (catch)', 'retry + queue: เก็บข้อความไว้ แล้วลองส่งใหม่เมื่อปลายทางพร้อม ข้อความสำคัญจึงไม่หาย', 'บันทึก error ไว้ใน log เสมอ เพื่อให้ทีมรู้และแก้ได้'],
  },
  {
    id: 5,
    title: 'ภารกิจท้าทาย: ระบบเรียกพยาบาล',
    short: 'ท้าทาย',
    minutes: 4,
    intro: 'รวมทุกอย่างเป็นระบบเดียว แล้วพิสูจน์ด้วยการทดสอบอัตโนมัติว่าไม่มีการเรียกไหนหาย',
    steps: [
      {
        id: 'nurse',
        title: 'สร้าง Flow เรียกพยาบาล: ปุ่ม → ลองใหม่ → ไฟแดง + เสียง + แจ้งพยาบาล + บันทึก DB',
        why: 'ผู้ป่วยกดครั้งเดียว ทุกระบบต้องรู้พร้อมกัน',
        action: { label: 'สร้างและ Deploy ให้', run: () => lab().upsert('btn', [{ type: 'retry' }], [{ type: 'rgb', color: '#ff0000' }, { type: 'buzz' }, { type: 'notify' }, { type: 'db' }]) },
        check: (c) => !!findFlow(c.lab.flows, 'btn', ['retry'], ['rgb', 'buzz', 'notify', 'db']),
        panel: 'flow',
      },
      { id: 'test', title: 'รันทดสอบอัตโนมัติ 3 สถานการณ์', why: 'กดปกติ · กดตอน API ล่ม · API กลับมา ทุกข้อความต้องถึง', action: { label: '🧪 เริ่มทดสอบ', run: () => lab().runTest() }, check: (c) => c.lab.test === 'pass', panel: 'services' },
      { id: 'clear', title: 'พยาบาลรับเรื่องแล้ว: ดับไฟเรียก', why: 'ปิดงานให้ครบวงจร บอร์ดยืนยันว่าไฟดับจริง', real: 'ดูแถบไฟ RGB บนบอร์ดจริงดับ', action: { label: '✋ ดับไฟเรียก', run: () => void dev().send({ t: 'c', rgb: '#000000' }) }, check: (c) => c.lab.latch.cleared, part: 'rgb' },
    ],
    theory: ['การทดสอบอัตโนมัติช่วยให้มั่นใจว่าแก้ระบบแล้วไม่พังของเดิม', 'ระบบสำคัญต้องเตือนได้แม้บางส่วนล่ม เช่น ไฟและเสียงบนบอร์ดยังทำงานแม้แชทล่ม'],
  },
  {
    id: 6,
    title: 'แบบทดสอบ',
    short: 'แบบทดสอบ',
    minutes: 3,
    intro: 'ทบทวนสิ่งที่ผู้บูรณาการระบบทำเพื่อให้อุปกรณ์และซอฟต์แวร์ทำงานร่วมกันได้จริง',
    steps: [{ id: 'quiz', title: 'ทำแบบทดสอบ 5 ข้อในแผงภารกิจ', why: 'ทุกข้อมีคำอธิบายหลังตอบ', action: { label: 'เปิดแบบทดสอบ', run: openTab('mission') }, check: (c) => c.quizDone, panel: 'mission' }],
    theory: [],
  },
]
