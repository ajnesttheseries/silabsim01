/** AIoT Stage 3 — Control & Cloud: the smart greenhouse (real ESP32 or the virtual board). */
import type { QuizQuestion } from '../../../engine/quiz'
import { useDevice } from '../../link/device'
import { progressStore } from '../../framework/progress'
import { S3LabPage } from '../../framework/S3LabPage'
import { S3Summary } from '../../framework/S3Summary'
import type { S3Ctx, S3LabDef, S3Mission } from '../../framework/types'
import { Aiot3Extras } from './Extras'
import { DashboardPanel, RulesPanel, SafetyPanel } from './panels'
import { useAiot3, useAiot3Runtime, type Aiot3State } from './state'

type C = S3Ctx<Aiot3State>
const dev = () => useDevice.getState()
const lab = () => useAiot3.getState()
const st = () => progressStore('aiot3', QUIZ.length).getState()
const openTab = (t: string) => () => {
  st().setTab(t)
  if (st().sheet === 'hidden' || st().sheet === 'peek') st().setSheet('half')
}
const hasRule = (c: C, sensor: string, action: string) => c.lab.rules.some((r) => r.sensor === sensor && r.action === action)
const ruleFired = (c: C, sensor: string, action: string) => c.lab.rules.some((r) => r.sensor === sensor && r.action === action && c.lab.fired.includes(r.id))

export const QUIZ: QuizQuestion[] = [
  {
    id: 'a3-ack',
    topic: 'สั่งงานจากระยะไกล',
    q: 'กดเปิดพัดลมจากแอปแล้ว ทำไมระบบที่ดีต้องรอให้บอร์ด "ตอบกลับ" ก่อนจะขึ้นว่าเปิดแล้ว?',
    choices: ['เพื่อให้แอปดูช้าลง', 'เพราะคำสั่งอาจหายระหว่างทาง ต้องยืนยันจากของจริงว่าพัดลมเปิดแล้วจริง ๆ', 'เพราะบอร์ดต้องการรหัสผ่าน', 'ไม่จำเป็น แค่กดก็พอ'],
    answer: 1,
    explain: 'แอปควรแสดงสถานะที่บอร์ดรายงานกลับมา ไม่ใช่สิ่งที่กด เพราะเน็ตอาจหลุดหรือคำสั่งหาย',
  },
  {
    id: 'a3-mqtt',
    topic: 'MQTT',
    q: 'ใน MQTT บอร์ดส่งค่าไปที่หัวข้อ silab/ROOM/up และฟังคำสั่งที่ silab/ROOM/down ใครเป็นคนส่งต่อข้อความ?',
    choices: ['Broker (ตัวกลาง)', 'เราเตอร์ Wi-Fi', 'มือถือ', 'บอร์ดส่งตรงถึงมือถือ'],
    answer: 0,
    explain: 'บอร์ดและแอปไม่ต้องรู้จักกันโดยตรง ต่างคนต่างคุยกับ Broker ตามหัวข้อ (publish / subscribe)',
  },
  {
    id: 'a3-rate',
    topic: 'ความถี่ในการส่งข้อมูล',
    q: 'เรือนเพาะชำใช้แบตเตอรี่ ควรให้บอร์ดส่งข้อมูลอุณหภูมิถี่แค่ไหน?',
    choices: ['ทุก 0.1 วินาที', 'ทุก 2–10 วินาที เพราะอุณหภูมิเปลี่ยนช้า', 'ปีละครั้ง', 'ส่งต่อเนื่องไม่หยุด'],
    answer: 1,
    explain: 'ส่งถี่เกินความจำเป็นเปลืองแบตและเน็ต อุณหภูมิในเรือนเปลี่ยนเป็นนาที ทุกไม่กี่วินาทีก็พอ',
  },
  {
    id: 'a3-edge',
    topic: 'กฎบนคลาวด์ vs บนบอร์ด',
    q: 'ถ้าเน็ตล่ม กฎ "ร้อนเกิน → เปิดพัดลม" ที่อยู่บนคลาวด์จะเป็นอย่างไร?',
    choices: ['ทำงานปกติ', 'หยุดทำงาน จึงควรมีกฎสำรองบนตัวบอร์ดด้วย', 'ทำงานเร็วขึ้น', 'บอร์ดจะรีเซ็ตตัวเอง'],
    answer: 1,
    explain: 'คลาวด์สั่งงานไม่ได้เมื่อเน็ตหลุด งานสำคัญด้านความปลอดภัยของพืชจึงต้องมีกฎสำรองบนบอร์ด (Edge)',
  },
  {
    id: 'a3-lwt',
    topic: 'Last Will',
    q: 'Last Will ใน MQTT มีไว้ทำอะไร?',
    choices: ['ลบข้อมูลเก่า', 'ให้ Broker ประกาศว่าบอร์ดออฟไลน์เมื่อบอร์ดหายไปโดยไม่บอกลา', 'เพิ่มความเร็วเน็ต', 'เข้ารหัสข้อมูล'],
    answer: 1,
    explain: 'บอร์ดฝาก "คำสั่งเสีย" ไว้ตอนต่อ ถ้าหลุดไปเฉย ๆ Broker จะส่งข้อความนั้นแทน แอปจึงรู้ทันทีว่าบอร์ดดับ',
  },
]

const MISSIONS: S3Mission<Aiot3State>[] = [
  {
    id: 0,
    title: 'เปิดเรือนเพาะชำอัจฉริยะ',
    short: 'แนะนำ',
    minutes: 1,
    intro: 'เรือนเพาะชำต้องการคนดูแลตลอดวัน วันนี้น้องจะต่อบอร์ด ESP32 ขึ้นคลาวด์ ให้ดูและสั่งงานได้จากทุกที่ และให้ระบบดูแลต้นไม้เองได้',
    steps: [{ id: 'intro', title: 'อ่านแนะนำแล้วกด "เริ่มเลย"', why: 'จากนั้นกล่องคำแนะนำจะบอกทีละขั้น', check: (c) => c.seenIntro }],
    theory: ['ด่านที่ 3 "ระบบควบคุมและคลาวด์": เชื่อมอุปกรณ์เข้ากับคลาวด์ ควบคุมและส่งข้อมูลระยะไกล'],
  },
  {
    id: 1,
    title: 'ต่อบอร์ดขึ้นระบบ',
    short: 'เชื่อมต่อ',
    minutes: 3,
    intro: 'ก่อนดูแลจากระยะไกล บอร์ดต้องส่งข้อมูลจากเซนเซอร์ขึ้นมาให้ได้ก่อน',
    steps: [
      { id: 'live', title: 'ให้บอร์ดออนไลน์', why: 'ไฟสถานะมุมขวาบนเป็นสีเขียวเมื่อบอร์ดส่งข้อมูลมา', real: 'เลือก "ESP32 ผ่าน USB" หรือ "คลาวด์" ในแท็บ 🔌', action: { label: 'ใช้บอร์ดจำลอง', run: () => void dev().connect('virtual') }, check: (c) => c.live, part: 'esp32' },
      { id: 'dht', title: 'แตะเซนเซอร์ DHT22 ในฉาก', why: 'ดูว่ามันวัดอะไร และค่าตอนนี้เท่าไร', action: { label: 'แตะ DHT22 ให้ดู', run: () => st().select('dht') }, check: (c) => c.seen.includes('dht'), part: 'dht' },
      { id: 'flow', title: 'รอให้บอร์ดส่งข้อมูลอย่างน้อย 10 ครั้ง', why: 'ทุกครั้งที่บอร์ดรายงาน กราฟและค่าในแท็บ 🔌 จะขยับ', action: { label: 'เปิดแท็บ 🔌 ดูค่า', run: openTab('kit') }, check: (c) => c.history.length >= 10, panel: 'kit' },
    ],
    theory: ['บอร์ดอ่านเซนเซอร์แล้วส่งเป็นข้อความ JSON เช่น {"temp":28.4,"light":2310}', 'ส่งผ่านสาย USB (Serial) หรือผ่าน Wi-Fi ไปที่คลาวด์ด้วยโปรโตคอล MQTT'],
  },
  {
    id: 2,
    title: 'สั่งงานจากระยะไกล',
    short: 'สั่งงาน',
    minutes: 3,
    intro: 'กดจากเว็บแล้วของจริงต้องทำตาม และระบบต้องรู้ว่าทำแล้วจริง ๆ (บอร์ดตอบกลับ)',
    steps: [
      { id: 'led', title: 'เปิดไฟปลูก (LED) จากเว็บ', why: 'ค่าบนเว็บเปลี่ยนเมื่อบอร์ดรายงานว่าเปิดแล้ว ไม่ใช่แค่ตอนกด', real: 'ดูไฟ LED บนบอร์ดจริงติด', action: { label: '💡 เปิดไฟปลูก', run: () => void dev().send({ t: 'c', led: 1 }) }, check: (c) => c.kit.led === 1 && c.acked > 0, part: 'led' },
      { id: 'fan', title: 'เปิดพัดลม', why: 'บอร์ดสั่งรีเลย์ซึ่งเป็นสวิตช์ไฟฟ้า ใช้เปิดพัดลมหรือปั๊มน้ำได้', real: 'ฟังเสียงรีเลย์ "แกร๊ก" และดูพัดลมหมุน', action: { label: '🌀 เปิดพัดลม', run: () => void dev().send({ t: 'c', relay: 1 }) }, check: (c) => c.kit.relay === 1, part: 'relay' },
      { id: 'vent', title: 'เปิดช่องลมหลังคา 150°', why: 'เซอร์โวหมุนช้า ๆ ระบบรอจนบอร์ดรายงานว่าหมุนถึงแล้ว', action: { label: '🪟 เปิดช่องลม', run: () => void dev().send({ t: 'c', servo: 150 }) }, check: (c) => c.kit.servo >= 140, part: 'servo' },
      { id: 'lat', title: 'ดูเวลาตอบกลับในแท็บ 🔌', why: 'เวลาตั้งแต่กดจนบอร์ดยืนยัน USB เร็วมาก คลาวด์ช้ากว่าเพราะต้องผ่านอินเทอร์เน็ต', action: { label: 'เปิดแท็บ 🔌', run: openTab('kit') }, check: (c) => c.latency !== null, panel: 'kit' },
    ],
    theory: ['คำสั่งจากเว็บ {"t":"c","relay":1} ไปถึงบอร์ด บอร์ดตอบ {"t":"ack","ok":true} แล้วรายงานสถานะใหม่', 'แอปที่ดีแสดง "สถานะจริง" จากบอร์ด จึงรู้ทันทีถ้าคำสั่งไปไม่ถึง'],
  },
  {
    id: 3,
    title: 'แดชบอร์ดบนคลาวด์',
    short: 'แดชบอร์ด',
    minutes: 3,
    intro: 'ทำหน้าจอดูแลเรือนเพาะชำที่เปิดจากมือถือได้ และเลือกความถี่ส่งข้อมูลให้เหมาะ',
    steps: [
      { id: 'w-temp', title: 'เพิ่มเกจอุณหภูมิ', why: 'ดูได้ในพริบตาว่าร้อนไปไหม', action: { label: '➕ เกจอุณหภูมิ', run: () => lab().addWidget('temp') }, check: (c) => c.lab.widgets.includes('temp'), panel: 'dash' },
      { id: 'w-light', title: 'เพิ่มกราฟแสง', why: 'กราฟบอกแนวโน้ม เช่น แดดกำลังลดลงตอนเย็น', action: { label: '➕ กราฟแสง', run: () => lab().addWidget('light') }, check: (c) => c.lab.widgets.includes('light'), panel: 'dash' },
      { id: 'w-fan', title: 'เพิ่มสวิตช์พัดลม', why: 'สั่งงานจากแดชบอร์ดได้เลย', action: { label: '➕ สวิตช์พัดลม', run: () => lab().addWidget('fan') }, check: (c) => c.lab.widgets.includes('fan'), panel: 'dash' },
      { id: 'every', title: 'ตั้งให้บอร์ดส่งข้อมูลทุก 2 วินาที', why: 'อุณหภูมิเปลี่ยนช้า ส่งถี่ไปเปลืองแบตเตอรี่และเน็ต', action: { label: 'ตั้งทุก 2 วินาที', run: () => lab().setEvery(2000) }, check: (c) => c.lab.every === 2000, panel: 'dash' },
    ],
    theory: ['แดชบอร์ด IoT จริง เช่น Node-RED Dashboard, Grafana, ThingsBoard ใช้วิดเจ็ตแบบเดียวกัน', 'ความถี่ส่งข้อมูลเป็นการแลกกันระหว่างความละเอียดกับพลังงาน'],
  },
  {
    id: 4,
    title: 'กฎอัตโนมัติและการแจ้งเตือน',
    short: 'กฎอัตโนมัติ',
    minutes: 4,
    intro: 'ให้คลาวด์ดูแลเรือนเพาะชำเองตามกฎ และแจ้งเตือนเข้ามือถือเมื่อมีเหตุ',
    steps: [
      {
        id: 'r-hot',
        title: 'สร้างกฎ "อุณหภูมิสูงกว่าตอนนี้เล็กน้อย → เปิดพัดลม"',
        why: 'ตั้งเกณฑ์ให้ใกล้ค่าปัจจุบัน จะได้ทดสอบได้เร็ว',
        action: {
          label: 'สร้างกฎให้',
          run: () => {
            dev().send({ t: 'c', relay: 0 })
            lab().addRule({ sensor: 'temp', op: '>', value: Math.round(((dev().state.temp ?? 30) + 0.5) * 10) / 10, action: 'fan', alert: true })
          },
        },
        check: (c) => hasRule(c, 'temp', 'fan'),
        panel: 'rules',
      },
      {
        id: 'r-hot-fire',
        title: 'ทำให้อุ่นขึ้นจนกฎเปิดพัดลมเอง',
        why: 'คลาวด์เห็นค่าใหม่ทุกครั้งที่บอร์ดรายงาน แล้วสั่งพัดลมเอง',
        real: 'กุมเซนเซอร์ DHT22 ไว้ในมือ 10–20 วินาที',
        action: { label: '🔥 ทำให้อากาศร้อนขึ้น (จำลอง)', run: () => dev().setEnv({ heat: 9 }) },
        check: (c) => ruleFired(c, 'temp', 'fan'),
        part: 'dht',
      },
      {
        id: 'r-dark',
        title: 'สร้างกฎ "แสงน้อยกว่า 1500 → เปิดไฟปลูก"',
        why: 'ต้นไม้ต้องการแสง เมื่อมืดลงไฟปลูกจะติดเอง',
        action: {
          label: 'สร้างกฎให้',
          run: () => {
            dev().send({ t: 'c', led: 0 })
            lab().addRule({ sensor: 'light', op: '<', value: 1500, action: 'led', alert: true })
          },
        },
        check: (c) => hasRule(c, 'light', 'led'),
        panel: 'rules',
      },
      { id: 'r-dark-fire', title: 'ทำให้มืดลงจนไฟปลูกติดเอง', why: 'แสงลดต่ำกว่าเกณฑ์ กฎจะสั่ง LED', real: 'เอามือบังเซนเซอร์แสง LDR', action: { label: '🌙 ทำให้มืดลง (จำลอง)', run: () => dev().setEnv({ sun: 0.05 }) }, check: (c) => ruleFired(c, 'light', 'led'), part: 'ldr' },
      { id: 'alert', title: 'ดูการแจ้งเตือนเข้ามือถือ', why: 'คนดูแลรู้ทันทีแม้ไม่ได้อยู่ที่เรือนเพาะชำ', action: { label: 'เปิดแท็บกฎ', run: openTab('rules') }, check: (c) => c.lab.alerts.length >= 1, panel: 'rules' },
    ],
    theory: ['กฎแบบ "ถ้า… แล้ว…" ทำงานเมื่อเงื่อนไขเพิ่งเป็นจริง (edge) จึงไม่สั่งซ้ำทุกวินาที', 'แพลตฟอร์มจริงเรียกว่า Rule engine เช่นใน AWS IoT, Azure IoT, ThingsBoard'],
  },
  {
    id: 5,
    title: 'ระบบต้องไม่ล่ม',
    short: 'กันล่ม',
    minutes: 4,
    intro: 'เน็ตหลุดเป็นเรื่องปกติ วิศวกรต้องออกแบบให้ต้นไม้ไม่ตายเพราะเน็ตล่ม',
    steps: [
      { id: 'qos', title: 'เปิดการส่งคำสั่งแบบ QoS 1', why: 'คำสั่งจะถูกส่งซ้ำจนบอร์ดตอบรับ', action: { label: 'เปิด QoS 1', run: () => lab().setQos(true) }, check: (c) => c.lab.qos1, panel: 'safe' },
      { id: 'lwt', title: 'เปิดแจ้งเตือนเมื่อบอร์ดหลุด (Last Will)', why: 'รู้ทันทีถ้าบอร์ดดับหรือเน็ตเรือนเพาะชำล่ม', action: { label: 'เปิด Last Will', run: () => lab().setLwt(true) }, check: (c) => c.lab.lwt, panel: 'safe' },
      { id: 'fb', title: 'เปิดกฎสำรองบนตัวบอร์ด', why: 'บอร์ดเปิดพัดลมเองเมื่อร้อน แม้ไม่มีคลาวด์ (ส่งค่าเกณฑ์ไปเก็บในบอร์ดจริง)', action: { label: 'เปิดกฎสำรอง', run: () => lab().setFb(Math.round(((dev().state.temp ?? 30) - 0.5) * 10) / 10) }, check: (c) => c.lab.fb > 0, panel: 'safe' },
      { id: 'test', title: 'ทดสอบคลาวด์ล่ม 20 วินาที', why: 'คลาวด์หยุดสั่งงาน พัดลมต้องยังเปิดได้ด้วยบอร์ดเอง', action: { label: '▶ เริ่มทดสอบ', run: () => lab().startOutage() }, check: (c) => c.lab.outage === 'pass', panel: 'safe' },
    ],
    theory: ['QoS 0 = ส่งครั้งเดียว อาจหาย · QoS 1 = ส่งจนได้รับอย่างน้อยหนึ่งครั้ง', 'Edge + Cloud: งานที่ต้องทำทันทีหรือสำคัญมากให้อยู่บนบอร์ด งานวิเคราะห์ภาพรวมให้อยู่บนคลาวด์'],
  },
  {
    id: 6,
    title: 'แบบทดสอบ',
    short: 'แบบทดสอบ',
    minutes: 3,
    intro: 'ทบทวนสิ่งที่วิศวกร AIoT ทำเพื่อให้ระบบควบคุมผ่านคลาวด์ทำงานได้จริง',
    steps: [{ id: 'quiz', title: 'ทำแบบทดสอบ 5 ข้อในแผงภารกิจ', why: 'ทุกข้อมีคำอธิบายหลังตอบ', action: { label: 'เปิดแบบทดสอบ', run: openTab('mission') }, check: (c) => c.quizDone, panel: 'mission' }],
    theory: [],
  },
]

export const AIOT3: S3LabDef<Aiot3State> = {
  id: 'aiot3',
  career: 'aiot',
  route: 'aiot3',
  summaryRoute: 'aiot3summary',
  name: 'AIoT Lab · Control & Cloud',
  place: 'เรือนเพาะชำอัจฉริยะ',
  accent: 'cyan',
  accentHex: '#22d3ee',
  hello: 'เรือนเพาะชำต้องการคนเฝ้าทั้งวัน วันนี้น้องจะเป็นวิศวกร AIoT ที่ต่อบอร์ด ESP32 ขึ้นคลาวด์ ทำแดชบอร์ดบนมือถือ ตั้งกฎให้ระบบดูแลต้นไม้เอง และออกแบบให้ทำงานต่อได้แม้เน็ตล่ม',
  kitUse: 'เซนเซอร์ DHT22 และ LDR บนบอร์ดจริงคือเซนเซอร์ของเรือนเพาะชำ รีเลย์คือพัดลม เซอร์โวคือช่องลมหลังคา และ LED คือไฟปลูก กดในเว็บแล้วของจริงทำตาม เอามือกุมเซนเซอร์แล้วค่าในเว็บเปลี่ยนตาม',
  missions: MISSIONS,
  quiz: QUIZ,
  useLabState: () => useAiot3(),
  resetLabState: () => lab().reset(),
  tabs: [
    { id: 'dash', th: 'แดชบอร์ด', icon: '📊', Panel: DashboardPanel },
    { id: 'rules', th: 'กฎ', icon: '🧠', Panel: RulesPanel },
    { id: 'safe', th: 'กันล่ม', icon: '🛡️', Panel: SafetyPanel },
  ],
  cameras: {
    overview: { pos: [0.05, 1.42, 1.22], target: [0, 0.86, -0.05], th: 'ภาพรวม' },
    kit: { pos: [0, 1.25, 0.62], target: [0, 0.78, 0], th: 'บอร์ด ESP32' },
    greenhouse: { pos: [-0.55, 1.15, 0.6], target: [-0.82, 0.9, -0.05], th: 'เรือนเพาะชำ' },
    phone: { pos: [0.6, 1.15, 0.65], target: [0.9, 1.05, 0.05], th: 'มือถือ' },
  },
  Extras: Aiot3Extras,
  parts: {
    greenhouse: { name: 'เรือนเพาะชำจำลอง', func: 'หลังคาเปิดตามเซอร์โว ไฟปลูกคือ LED พัดลมคือรีเลย์', pos: [-0.82, 1.1, -0.05] },
    cloud: { name: 'คลาวด์ (MQTT Broker)', func: 'ตัวกลางรับส่งข้อความระหว่างบอร์ดกับแอป ตามหัวข้อ silab/ห้อง/up และ /down', pos: [0, 1.62, -0.7] },
    phone: { name: 'แดชบอร์ดบนมือถือ', func: 'แสดงค่าจริงจากบอร์ด และสั่งงานได้จากทุกที่', pos: [0.92, 1.05, 0.05] },
  },
  useRuntime: useAiot3Runtime,
  cert: {
    topLine: 'Virtual AIoT Lab · ด่านที่ 3 ระบบควบคุมและคลาวด์',
    title: 'ใบประกาศนักวิศวกร AIoT ฝึกหัด (ควบคุมผ่านคลาวด์)',
    lines: ['ได้เชื่อมบอร์ด ESP32 ขึ้นคลาวด์ด้วย MQTT สั่งงานจากระยะไกล ทำแดชบอร์ด', 'ตั้งกฎอัตโนมัติ และออกแบบระบบให้ทำงานต่อได้แม้คลาวด์ล่ม'],
    careerLine: 'สาย AIoT & Embedded Control Systems Engineer',
  },
}

export default function Aiot3Page() {
  return <S3LabPage def={AIOT3} />
}
export function Aiot3Summary() {
  return <S3Summary def={AIOT3} />
}
