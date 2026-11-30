/**
 * Tutorial content: how to use the website, and how to play each of the 15 stages.
 * Every text is a [Thai, English] pair and is shown as-is (the DOM translator skips it),
 * so this file is the only place to edit the tutorials.
 */
import type { Route } from '../store/lab'

export type T = readonly [th: string, en: string]
export type CareerId = 'aiot' | 'av' | 'twin' | 'integrator' | 'platform'
export type GuideId = 'aiot1' | 'aiot2' | 'aiot3' | 'av1' | 'av2' | 'av3' | 'twin1' | 'twin2' | 'twin3' | 'int1' | 'int2' | 'int3' | 'plat1' | 'plat2' | 'plat3'

export interface LabGuide {
  id: GuideId
  route: Route
  career: CareerId
  stage: 1 | 2 | 3
  icon: string
  title: T
  minutes: number
  /** the situation in one or two sentences */
  story: T
  /** one line per mission, in order (mission 0 = intro … last = quiz) */
  missions: T[]
  /** what each tab of the side panel is for */
  tabs: T[]
  tips: T[]
  /** Stage 3: works with the virtual board or a real ESP32 kit */
  kit?: boolean
}

export const CAREER_NAME: Record<CareerId, { icon: string; name: T }> = {
  aiot: { icon: '🤖', name: ['วิศวกรระบบ AIoT และสมองกลฝังตัว', 'AIoT & Embedded Control Systems Engineer'] },
  av: { icon: '🎛️', name: ['วิศวกรระบบภาพ เสียง และแสงอัจฉริยะ', 'Intelligent AV & Lighting Systems Engineer'] },
  twin: { icon: '🪞', name: ['วิศวกรดิจิทัลทวิน', 'Digital Twin Engineer'] },
  integrator: { icon: '🧩', name: ['วิศวกรบูรณาการระบบอัจฉริยะ', 'Intelligent Systems Integration Engineer'] },
  platform: { icon: '☁️', name: ['วิศวกรแพลตฟอร์มดิจิทัล', 'Digital Platform Engineer'] },
}
export const CAREER_ORDER: CareerId[] = ['aiot', 'av', 'twin', 'integrator', 'platform']

const INTRO: T = ['แนะนำแล็บ: อ่านเรื่องราวแล้วกด "เริ่มเลย"', 'Intro: read the story and press "Start"']
const QUIZ = (n: number): T => [`แบบทดสอบ ${n} ข้อ แล้วรับใบประกาศ`, `${n}-question quiz, then get your certificate`]
const KIT_TAB: T = ['🔌 อุปกรณ์: เลือกบอร์ดจำลอง / ESP32 ผ่าน USB / ผ่านคลาวด์ ดูค่าจากบอร์ด และตรวจสายไฟ', '🔌 Kit: choose the virtual board, ESP32 over USB or over the cloud, see live readings and check the wiring']
const MISSION_TAB: T = ['🎯 ภารกิจ: เป้าหมายของภารกิจตอนนี้ เช็กลิสต์ คำใบ้ และทฤษฎี', '🎯 Mission: the current goal, checklist, hints and theory']

export const GUIDES: LabGuide[] = [
  // ───────────── AIoT ─────────────
  {
    id: 'aiot1',
    route: 'lab',
    career: 'aiot',
    stage: 1,
    icon: '🔌',
    title: ['ด่าน 1 · ฮาร์ดแวร์และเซนเซอร์', 'Stage 1 · Hardware & Sensors'],
    minutes: 24,
    story: ['ห้องแล็บ AIoT มีชั้นวางอุปกรณ์ เบรดบอร์ด และบอร์ดคล้าย ESP32 น้องจะต่อวงจรจริงแบบ 3 มิติ อ่านค่าเซนเซอร์ และตั้งกฎให้ระบบทำงานเอง', 'An AIoT lab with a parts shelf, a breadboard and an ESP32-style board. Wire real circuits in 3D, read sensors and set rules so the system acts on its own.'],
    missions: [
      INTRO,
      ['รู้จักอุปกรณ์: แตะของบนชั้นวาง 6 ชิ้นเพื่ออ่านการ์ด แล้วตอบคำถามจับคู่ 3 ข้อ', 'Know the parts: tap 6 items on the shelf to read their cards, then answer 3 matching questions'],
      ['วงจร LED: เสียบสาย USB ต่อ GPIO → ตัวต้านทาน → LED → GND กด Power ON แล้วสั่งไฟติดและกระพริบ', 'LED circuit: plug in USB, wire GPIO → resistor → LED → GND, press Power ON, then switch the LED on and blink it'],
      ['เซนเซอร์อุณหภูมิ: ต่อ DHT22 (VCC → 3V3, GND, DATA → GPIO) แล้วปรับฮีตเตอร์หรือพัดลมจนค่าเปลี่ยน 2 °C', 'Temperature sensor: wire the DHT22 (VCC → 3V3, GND, DATA → GPIO), then use the heater or fan until the reading moves 2 °C'],
      ['วัดแสง LDR: ต่อ LDR + 10kΩ เป็นวงจรแบ่งแรงดันเข้าขา ADC แล้วหรี่ไฟจนค่าเปลี่ยน 800', 'Light with an LDR: build an LDR + 10kΩ voltage divider into an ADC pin, then dim the light until the value moves 800'],
      ['ภารกิจท้าทาย: เลือกโจทย์ (บ้านสัตว์เลี้ยง / ห้องเรียน / กระถาง) ต่อวงจรเพิ่ม ตั้งกฎ IF–THEN แล้วกด "ทดสอบอัตโนมัติ"', 'Challenge: pick a project (pet home, classroom or plant pot), add the circuit, set IF–THEN rules and press "Auto test"'],
      QUIZ(5),
    ],
    tabs: [
      MISSION_TAB,
      ['🧰 ชั้นวาง/วงจร: แตะอุปกรณ์แล้วกด "วางบนเบรดบอร์ด" จากนั้นเลือกสีสายแล้วแตะจุดเริ่มกับจุดปลาย', '🧰 Parts & circuit: tap a part, press "Place on breadboard", then pick a wire colour and tap the start and end points'],
      ['📟 จอ Serial และกราฟ: ดูค่าที่บอร์ดอ่านได้ทุกวินาที ดาวน์โหลดเป็น CSV ได้', '📟 Serial & charts: see what the board reads every second; download it as CSV'],
      ['🧠 กฎ: ตั้งเงื่อนไข "ถ้า… แล้ว…" และกด "ดูเป็นโค้ด" เพื่อดูโค้ด Arduino/MicroPython จริง', '🧠 Rules: set "IF … THEN …" conditions and press "View as code" to see real Arduino/MicroPython code'],
    ],
    tips: [
      ['กด "ตรวจวงจร" ทุกครั้งที่ต่อเสร็จ ระบบจะชี้จุดผิดเป็นสีแดงและบอกเหตุผล', 'Press "Check circuit" after wiring; mistakes are highlighted in red with a reason'],
      ['LED ขายาวคือ + (Anode) ต้องมีตัวต้านทาน 220Ω เสมอ ไม่งั้นกระแสเกิน', 'The long LED leg is + (anode); always add a 220Ω resistor or the current is too high'],
      ['ติดอยู่? กด 💡 คำใบ้ ระดับ 3 จะวางวงจรเฉลยให้อัตโนมัติ', 'Stuck? Press 💡 Hint; level 3 places the answer circuit for you'],
    ],
  },
  {
    id: 'aiot2',
    route: 'voice',
    career: 'aiot',
    stage: 2,
    icon: '🎙️',
    title: ['ด่าน 2 · ฝังปัญญาประดิษฐ์ (Edge AI)', 'Stage 2 · Edge AI'],
    minutes: 20,
    story: ['โคมไฟในห้องนอนเปิดได้ด้วยเสียง "เฮ้ไบต์ เปิดไฟ" แต่ AI ข้างในยังไม่เคยเรียน น้องต้องเก็บเสียง ฝึกโมเดล และฝังลงชิปให้ทำงานได้แม้เน็ตล่ม', 'A bedroom lamp that should turn on when you say "Hey Byte, lights on", but its AI has not learned anything yet. Collect sounds, train a model and put it on the chip so it works even offline.'],
    missions: [
      INTRO,
      ['รู้จักอุปกรณ์: แตะชิ้นส่วนของโคมไฟ 5 อย่าง แล้วตอบ Mini quiz 3 ข้อ', 'Know the lamp: tap 5 parts, then answer a 3-question mini quiz'],
      ['เก็บเสียง: อัดเสียงคำสั่ง (น้อง พ่อแม่) และเสียงที่ไม่ใช่คำสั่ง (ทีวี คนคุยกัน) กลุ่มละ 20 คลิป', 'Collect sounds: record commands (child, parents) and non-commands (TV, chatter), 20 clips each'],
      ['ฝึก AI: เลือกขนาดโมเดลไม่เกิน 512 KB ตั้งรอบฝึก แล้วฝึกจนแม่นยำ 90%', 'Train: choose a model of 512 KB or less, set the epochs and train to 90% accuracy'],
      ['ความมั่นใจ: สอนให้รู้จักเสียงเพลง แล้วตั้งเกณฑ์ไม่ให้ทีวีเปิดไฟเอง แต่ยังได้ยินคำสั่งจริง', 'Confidence: teach it music, then set the threshold so the TV no longer turns the light on but real commands still work'],
      ['ภารกิจท้าทาย: จำลองหนึ่งวันในห้องนอน (มีแขก ทีวี ปาร์ตี้ เน็ตล่ม) ให้ผ่านครบ 5 ข้อ', 'Challenge: simulate a whole day in the bedroom (a visitor, TV, a party, internet down) and pass all 5 checks'],
      QUIZ(6),
    ],
    tabs: [
      MISSION_TAB,
      ['🎙️ เสียง: กดอัดเสียงแต่ละกลุ่ม ดูภาพเสียง (Spectrogram)', '🎙️ Sound: record each group and see the sound as an image (spectrogram)'],
      ['🧠 ฝึก AI: ขนาดโมเดล จำนวนรอบ ความแม่นยำ และเกณฑ์ความมั่นใจ', '🧠 Train AI: model size, epochs, accuracy and confidence threshold'],
      ['💡 โคมไฟ: ลองพูดคำสั่งและจำลองหนึ่งวัน', '💡 Lamp: try commands and run the day simulation'],
    ],
    tips: [
      ['ข้อมูลหลากหลายสำคัญกว่าจำนวน เสียงคนหลายวัยช่วยให้ AI ไม่ลำเอียง', 'Variety matters more than quantity; voices of different ages keep the AI fair'],
      ['ฝึกนานเกินไปอาจ Overfitting: แม่นในชุดฝึกแต่พลาดในชุดทดสอบ', 'Training too long can overfit: great on training data, worse on test data'],
    ],
  },
  {
    id: 'aiot3',
    route: 'aiot3',
    career: 'aiot',
    stage: 3,
    icon: '🌱',
    title: ['ด่าน 3 · ระบบควบคุมและคลาวด์', 'Stage 3 · Control & Cloud Integration'],
    minutes: 21,
    kit: true,
    story: ['เรือนเพาะชำอัจฉริยะ: ต่อบอร์ด ESP32 ขึ้นคลาวด์ ดูค่าและสั่งงานจากทุกที่ ตั้งกฎให้ดูแลต้นไม้เอง และออกแบบให้ไม่ล่มเมื่อเน็ตหลุด', 'A smart greenhouse: connect an ESP32 to the cloud, monitor and control it from anywhere, set rules that care for the plants, and keep it running when the internet drops.'],
    missions: [
      INTRO,
      ['เชื่อมต่อ: ให้บอร์ดออนไลน์ แตะ DHT22 ในฉาก แล้วรอข้อมูล 10 ครั้ง', 'Connect: get the board online, tap the DHT22 in the scene and wait for 10 readings'],
      ['สั่งงาน: เปิดไฟปลูก พัดลม และช่องลม 150° จากเว็บ แล้วดูเวลาตอบกลับ', 'Remote control: switch on the grow light, the fan and the 150° roof vent from the web, then check the response time'],
      ['แดชบอร์ด: เพิ่มเกจอุณหภูมิ กราฟแสง สวิตช์พัดลม และตั้งส่งข้อมูลทุก 2 วินาที', 'Dashboard: add a temperature gauge, a light chart and a fan switch, and report every 2 seconds'],
      ['กฎอัตโนมัติ: ตั้งกฎอุณหภูมิ → พัดลม และแสง → ไฟปลูก แล้วดูการแจ้งเตือนเข้ามือถือ', 'Automation: set temperature → fan and light → grow-light rules, then watch the phone alert'],
      ['กันล่ม: เปิด QoS 1, Last Will และกฎสำรองบนบอร์ด แล้วทดสอบคลาวด์ล่ม 20 วินาที', 'Stay up: turn on QoS 1, Last Will and the on-board backup rule, then test a 20-second cloud outage'],
      QUIZ(5),
    ],
    tabs: [MISSION_TAB, ['📊 แดชบอร์ด · 🧠 กฎ · 🛡️ กันล่ม: เครื่องมือของแต่ละภารกิจ', '📊 Dashboard · 🧠 Rules · 🛡️ Resilience: the tools for each mission'], KIT_TAB],
    tips: [
      ['ไม่มีบอร์ดจริงก็เล่นได้ครบ บอร์ดจำลองตอบสนองเหมือนของจริง', 'No hardware needed: the virtual board behaves like the real one'],
      ['ในบอร์ดจำลอง ใช้แถบ "แดด" และ "อากาศร้อน" ในแท็บ 🔌 เพื่อทำให้กฎทำงาน', 'With the virtual board, use the "sun" and "outside heat" sliders in the 🔌 tab to trigger rules'],
    ],
  },
  // ───────────── AV ─────────────
  {
    id: 'av1',
    route: 'av',
    career: 'av',
    stage: 1,
    icon: '🎸',
    title: ['ด่าน 1 · ระบบภาพ เสียง และแสง', 'Stage 1 · AV & Lighting Systems'],
    minutes: 24,
    story: ['เวทีคอนเสิร์ตก่อนโชว์: ต่อสาย DMX ผสมสีแสง ต่อระบบเสียง ตั้ง Gain ปราบเสียงหอน แล้วสร้างโชว์ที่ทำงานเอง', 'A concert stage before showtime: run DMX cables, mix light colours, patch the sound system, set gain, tame feedback, then build a show that runs itself.'],
    missions: [
      INTRO,
      ['รู้จักอุปกรณ์: แตะอุปกรณ์บนเวทีและโต๊ะ FOH 6 ชิ้น แล้วตอบ Mini quiz 3 ข้อ', 'Know the gear: tap 6 items on stage and at FOH, then answer a 3-question mini quiz'],
      ['แสง DMX: พ่วงสายครบ 6 ดวง ใส่ Terminator ตั้ง address และผสมสีตามโจทย์', 'DMX lighting: chain all 6 fixtures, add the terminator, set addresses and mix the requested colours'],
      ['ระบบเสียง: ไมค์ → มิกเซอร์ → แอมป์ → ลำโพง เปิดเครื่องตามลำดับ แล้วตั้ง Gain ไม่ให้แตก', 'Sound system: mic → mixer → amp → speakers, power up in order, then set gain without clipping'],
      ['เสียงหอน: ต่อลำโพงมอนิเตอร์ จัดตำแหน่งและระดับให้ดังโดยไม่หอน', 'Feedback: patch the monitor, then position and level it so it is loud without howling'],
      ['ภารกิจท้าทาย: เลือก 🎤 โชว์คอนเสิร์ต (Cue list) หรือ 🏛️ นิทรรศการ (เซนเซอร์ผู้ชม) ให้ผ่านการทดสอบอัตโนมัติ', 'Challenge: pick 🎤 concert (cue list) or 🏛️ exhibition (visitor sensor) and pass the auto test'],
      QUIZ(5),
    ],
    tabs: [
      MISSION_TAB,
      ['🔌 สายสัญญาณ: กด "เสียบสาย" แล้วแตะช่อง OUT หนึ่งจุดกับช่อง IN อีกจุด', '🔌 Patch: press "Plug cable", then tap an OUT socket and an IN socket'],
      ['💡 แสง · 🎚️ เสียง · 🎬 โชว์: ผสมสี ตั้งมิกเซอร์ และสร้างคิว', '💡 Light · 🎚️ Sound · 🎬 Show: mix colours, set the mixer and build cues'],
    ],
    tips: [
      ['แล็บนี้มีเสียงจริง (ดนตรี เสียงแตก เสียงหอน) ปิดได้ที่ ⚙️ ถ้าอยู่ในห้องเงียบ', 'This lab plays real sound (music, clipping, feedback); mute it in ⚙️ if you are in a quiet room'],
      ['ลำโพงมอนิเตอร์ต้องหันเข้าด้านหลังไมค์ ซึ่งเป็นด้านที่ไมค์รับเสียงน้อยที่สุด', 'Point the monitor at the back of the mic, where the mic picks up least'],
    ],
  },
  {
    id: 'av2',
    route: 'stream',
    career: 'av',
    stage: 2,
    icon: '📡',
    title: ['ด่าน 2 · เซนเซอร์และปัญญาประดิษฐ์', 'Stage 2 · Sensing & AI'],
    minutes: 19,
    story: ['มายด์จะไลฟ์ 1 ชั่วโมง น้องใช้เซนเซอร์และ AI ให้ภาพสวย เสียงชัด ปลอดภัย และไม่ค้าง โดยมายด์ไม่ต้องลุกไปปรับอะไรเลย', 'Mind is going live for an hour. Use sensors and AI so the picture looks good, the voice is clear, it stays private and never freezes, all without Mind touching anything.'],
    missions: [
      INTRO,
      ['รู้จักอุปกรณ์: แตะอุปกรณ์ไลฟ์ 5 อย่าง แล้วตอบ Mini quiz 3 ข้อ', 'Know the setup: tap 5 pieces of streaming gear, then answer a 3-question mini quiz'],
      ['แสงอัตโนมัติ: ให้เซนเซอร์แสงปรับไฟวงแหวนเองตลอด 3 ช่วงเวลา', 'Auto light: let the light sensor adjust the ring light through all 3 times of day'],
      ['เสียง AI: เปิด AI ตัดเสียงรบกวน และให้เพลงเบาลงเองตอนพูด', 'AI audio: turn on AI noise removal and duck the music while speaking'],
      ['กล้อง AI: ให้กล้องตามหน้า และซ่อนฉากหลังที่มีข้อมูลส่วนตัว', 'AI camera: track the face and hide the background that shows private details'],
      ['ภารกิจท้าทาย: ให้ระบบปรับคุณภาพตามเน็ต แล้วจำลองไลฟ์ 1 ชั่วโมงให้ผ่าน 5 ข้อ', 'Challenge: adapt quality to the internet speed and pass all 5 checks in a one-hour live simulation'],
      QUIZ(6),
    ],
    tabs: [MISSION_TAB, ['📷 ภาพ · 🎙️ เสียง · 🔴 ไลฟ์: ตั้งค่าแต่ละระบบและเริ่มจำลองไลฟ์', '📷 Video · 🎙️ Audio · 🔴 Live: set up each system and start the live simulation']],
    tips: [['ระบบที่ดีคือวงจรควบคุมแบบป้อนกลับ: วัด → เทียบเป้าหมาย → ปรับ → วัดใหม่', 'A good system is a feedback loop: measure → compare with the target → adjust → measure again']],
  },
  {
    id: 'av3',
    route: 'av3',
    career: 'av',
    stage: 3,
    icon: '🎭',
    title: ['ด่าน 3 · การจำลองและประเมินระบบ', 'Stage 3 · Simulation & Evaluation'],
    minutes: 22,
    kit: true,
    story: ['ออกแบบไฟเวทีในโลกจำลอง ประเมินกับสเปกของลูกค้า แล้วพิสูจน์กับของจริงด้วยแถบไฟ RGB และเซนเซอร์แสงบนบอร์ด', 'Design stage lighting in simulation, evaluate it against the client spec, then prove it on real hardware with the RGB strip and light sensor.'],
    missions: [
      INTRO,
      ['จำลองแสง: แขวนไฟ 3 ดวง แตะเวทีจำลอง แล้วแตะแผนที่เพื่ออ่านค่าความสว่าง', 'Simulate: hang 3 lights, tap the virtual stage, then tap the map to read the light level'],
      ['ประเมิน: กระจายไฟ ตั้ง 200 W ทุกดวง แล้วประเมินกับสเปก (≥ 300 lux, สม่ำเสมอ ≥ 0.6, ≤ 600 W)', 'Evaluate: spread the lights, set 200 W each and check the spec (≥ 300 lux, uniformity ≥ 0.6, ≤ 600 W)'],
      ['วัดของจริง: ส่งสีไปแถบไฟจริง วัดด้วย LDR และคำนวณตัวปรับเทียบ k', 'Measure for real: send the colour to the real strip, measure with the LDR and compute the calibration factor k'],
      ['โชว์: เพิ่มคิวไฟ 3 คิว เล่นบนแถบไฟจริง และตั้งเวลาส่งล่วงหน้า', 'Show: add 3 light cues, play them on the real strip and set the send-ahead time'],
      ['ท้าทาย: ใช้ไฟ 2 สีขึ้นไปโดยยังผ่านสเปก แล้วส่งรายงานประเมิน', 'Challenge: use 2+ colours while still meeting the spec, then submit the evaluation report'],
      QUIZ(5),
    ],
    tabs: [MISSION_TAB, ['🎨 ออกแบบไฟ · 📏 วัดของจริง · 🎬 โชว์', '🎨 Design · 📏 Measure · 🎬 Show'], KIT_TAB],
    tips: [['แบบจำลองไม่เคยตรง 100% วิศวกรจึงวัดของจริงแล้วปรับเทียบ (Calibrate)', 'A model is never 100% right, so engineers measure the real thing and calibrate']],
  },
  // ───────────── Digital Twin ─────────────
  {
    id: 'twin1',
    route: 'twin',
    career: 'twin',
    stage: 1,
    icon: '🤖',
    title: ['ด่าน 1 · จำลองข้อมูลจริง', 'Stage 1 · Data Acquisition'],
    minutes: 23,
    story: ['หุ่นยนต์ NOVA-1 เต้นให้เด็ก ๆ ในโรงพยาบาล น้องติดเซนเซอร์บนหุ่นจริง แล้วร่างแฝดบนโต๊ะโฮโลแกรมจะประกอบขึ้นทีละชิ้นตามข้อมูลที่ไหลเข้า', 'NOVA-1 dances for children in a hospital. Fit sensors on the real robot and its twin on the hologram table builds itself piece by piece as the data flows in.'],
    missions: [
      INTRO,
      ['รู้จักหุ่น: แตะชิ้นส่วน 5 อย่าง แล้วตอบ Mini quiz 3 ข้อ', 'Know the robot: tap 5 parts, then answer a 3-question mini quiz'],
      ['ติดเซนเซอร์: อุณหภูมิที่เข่า ความสั่นที่สะโพก มุมที่ไหล่ และกระแสที่แบต จนแฝดประกอบครบ', 'Fit sensors: temperature on the knee, vibration on the hip, angle on the shoulder and current on the battery until the twin is complete'],
      ['อัตราการวัด: ตั้ง Sampling ให้พอ (Nyquist) แต่ไม่เกินช่องสัญญาณ 80%', 'Sampling: set rates high enough (Nyquist) without using more than 80% of the link'],
      ['ปรับเทียบ: ตั้งศูนย์ Encoder และสูตรอุณหภูมิให้แฝดตรงกับของจริง', 'Calibrate: zero the encoder and set the temperature formula so the twin matches reality'],
      ['ภารกิจท้าทาย: ตั้งเกณฑ์เตือนให้หยุดหุ่นได้ทัน แต่ไม่เตือนพร่ำเพรื่อ (4 สถานการณ์)', 'Challenge: set alarm limits that stop the robot in time without false alarms (4 scenarios)'],
      QUIZ(5),
    ],
    tabs: [MISSION_TAB, ['📍 เซนเซอร์ · 📶 ข้อมูล · 🔧 ปรับเทียบ · 🛡️ เฝ้าระวัง', '📍 Sensors · 📶 Data · 🔧 Calibrate · 🛡️ Monitor']],
    tips: [['วัดความถี่ f ต้องวัดเร็วกว่า 2f ครั้งต่อวินาที ไม่งั้นเห็นความถี่หลอก (Aliasing)', 'To capture frequency f, sample faster than 2f per second or you get aliasing']],
  },
  {
    id: 'twin2',
    route: 'scan',
    career: 'twin',
    stage: 2,
    icon: '👟',
    title: ['ด่าน 2 · สร้างโมเดล 3 มิติ', 'Stage 2 · 3D Modeling'],
    minutes: 19,
    story: ['ร้านรองเท้าออนไลน์อยากให้ลูกค้าหมุนดูรองเท้าแบบ 3D และวางบนพื้นด้วย AR น้องจะเปลี่ยนรองเท้าจริงเป็นโมเดล 3D ด้วยมือถือ (Photogrammetry)', 'An online shoe shop wants customers to spin shoes in 3D and place them with AR. Turn a real shoe into a 3D model with just a phone (photogrammetry).'],
    missions: [
      INTRO,
      ['รู้จักอุปกรณ์: แตะอุปกรณ์ในสตูดิโอ 5 อย่าง แล้วตอบ Mini quiz 3 ข้อ', 'Know the studio: tap 5 items, then answer a 3-question mini quiz'],
      ['ถ่ายรูป: ถ่ายครบ 3 ระดับ ระดับละ 24 รูป ให้รูปซ้อนกันพอ', 'Shoot: 3 heights, 24 photos each, with enough overlap'],
      ['แสงและฉาก: ใช้ซอฟต์บ็อกซ์และแท่นหมุนพื้นเรียบ ไม่ให้มีเงาและของแปลกปลอม', 'Light & backdrop: use a softbox and a plain turntable so there are no glares or stray objects'],
      ['ย่อขนาด: ลดสามเหลี่ยมให้ไฟล์ ≤ 15 MB แต่ยังเห็นเชือกและโลโก้ชัด', 'Reduce: cut triangles so the file is ≤ 15 MB while laces and logo stay sharp'],
      ['ภารกิจท้าทาย: ใส่ป้ายวัดขนาด ส่งออก แล้วจำลองลูกค้า 5 คนให้ผ่านครบ', 'Challenge: add a scale marker, export, and pass all 5 simulated customers'],
      QUIZ(6),
    ],
    tabs: [MISSION_TAB, ['📸 ถ่ายรูป · 🧊 โมเดล · 🛍️ ร้านค้า', '📸 Shoot · 🧊 Model · 🛍️ Shop']],
    tips: [['ทุกรูปต้องซ้อนกับรูปข้าง ๆ ราว 60–80% โปรแกรมจึงต่อรูปเป็น 3D ได้', 'Each photo should overlap its neighbour by about 60–80% so the software can stitch it into 3D']],
  },
  {
    id: 'twin3',
    route: 'twin3',
    career: 'twin',
    stage: 3,
    icon: '🦾',
    title: ['ด่าน 3 · จำลองและควบคุม', 'Stage 3 · Simulation & Control'],
    minutes: 22,
    kit: true,
    story: ['แขนกลในโรงงานกับแฝดในคอมพิวเตอร์ที่ขยับตรงกันสองทาง: ลูกบิดบนบอร์ดสั่งแฝด แฝดสั่งเซอร์โวจริง และแฝดตรวจท่าก่อนชน', 'A factory arm and its computer twin moving together both ways: the board knob drives the twin, the twin drives the real servo, and the twin checks every move before a crash.'],
    missions: [
      INTRO,
      ['ตามกัน: แตะแขนกล เปิดโหมด "ลูกบิดสั่ง" แล้วหมุนลูกบิดจนสุดทั้งสองข้าง', 'Follow: tap the arm, turn on "knob drives" and turn the knob fully both ways'],
      ['สั่งจากแฝด: เปลี่ยนเป็น "แฝดสั่ง" สั่งไป 30° แล้วกลับ 90° ดูเวลา', 'Twin drives: switch to "twin drives", go to 30° then back to 90° and check the time'],
      ['จำลองก่อน: เปิดระบบตรวจท่า แล้วลองสั่งไป 150° (จะชนชั้นวาง!)', 'Simulate first: turn on move checking, then try 150° (it would hit the shelf!)'],
      ['Interlock: เปิดระบบหยุดเมื่อม่านแสงถูกตัด แล้วตัดม่านแสง (ปุ่มบนบอร์ด) ระหว่างแขนเคลื่อนที่', 'Interlock: enable the light-curtain stop, then break the curtain (the board button) while the arm moves'],
      ['ท้าทาย: โหลดโปรแกรมหยิบ-วาง จำลองบนแฝดก่อน แล้วรันกับแขนจริง', 'Challenge: load the pick-and-place program, simulate it on the twin, then run it on the real arm'],
      QUIZ(5),
    ],
    tabs: [MISSION_TAB, ['🦾 ควบคุมแฝด · 🛡️ ความปลอดภัย · 📋 โปรแกรม', '🦾 Twin control · 🛡️ Safety · 📋 Program'], KIT_TAB],
    tips: [['ในบอร์ดจำลอง ใช้แถบ "หมุนลูกบิด" ในแท็บ 🔌 แทนลูกบิดจริง', 'With the virtual board, use the "turn the knob" slider in the 🔌 tab instead of a real knob']],
  },
  // ───────────── Integrator ─────────────
  {
    id: 'int1',
    route: 'integrator',
    career: 'integrator',
    stage: 1,
    icon: '🔧',
    title: ['ด่าน 1 · บูรณาการฮาร์ดแวร์', 'Stage 1 · Hardware Integration'],
    minutes: 21,
    story: ['หุ่น NOVA-1 ประกอบจากชิ้นส่วนหลายยี่ห้อที่ยังคุยกันไม่รู้เรื่อง น้องต้องจ่ายไฟ ตั้งบัส CAN และ I2C ให้ทุกชิ้นทำงานร่วมกันจนหุ่นพร้อมโชว์', 'NOVA-1 is built from parts by different makers that cannot talk to each other yet. Wire the power, set up the CAN and I2C buses and get everything working together for the show.'],
    missions: [
      INTRO,
      ['รู้จักระบบ: แตะชิ้นส่วนที่ลูกศรชี้ 5 อย่าง แล้วตอบ Mini quiz 3 ข้อ', 'Know the system: tap 5 highlighted parts, then answer a 3-question mini quiz'],
      ['ระบบไฟ: มอเตอร์ 12V บอร์ด 5V กล้อง 5V และเลือกฟิวส์ให้พอดี', 'Power: 12 V to the motors, 5 V to the board and camera, and the right fuse'],
      ['บัส CAN: ตั้ง ID มอเตอร์ 1–6 ความเร็ว 500 kbps และตัวต้านทานปลายสาย (60 Ω)', 'CAN bus: motor IDs 1–6, 500 kbps, and termination resistors (60 Ω)'],
      ['บัส I2C: เปิด pull-up แก้ที่อยู่ซ้ำ จนบอร์ดเจอเซนเซอร์ครบ 4 ตัว', 'I2C bus: enable pull-ups and fix duplicate addresses until all 4 sensors are found'],
      ['ภารกิจท้าทาย: ทดสอบระบบรวม 4 ข้อ รวมปุ่มหยุดฉุกเฉินและการโบกมือ', 'Challenge: pass the 4 system tests, including the emergency stop and the wave'],
      QUIZ(5),
    ],
    tabs: [MISSION_TAB, ['⚡ ไฟ · 🔁 บัส CAN · 🧪 ทดสอบ', '⚡ Power · 🔁 CAN bus · 🧪 Test']],
    tips: [['ต่อผิดได้ไม่ต้องกลัว ระบบจะบอกว่าเกิดอะไรขึ้นและควรแก้ตรงไหน', 'Mistakes are fine: the lab tells you what happened and what to fix']],
  },
  {
    id: 'int2',
    route: 'booth',
    career: 'integrator',
    stage: 2,
    icon: '📸',
    title: ['ด่าน 2 · บูรณาการปัญญาประดิษฐ์', 'Stage 2 · AI Integration'],
    minutes: 17,
    story: ['ตู้ถ่ายรูปสติกเกอร์ในห้างได้กล่อง AI ใหม่ น้องต้องต่อ AI เข้ากับกล้อง ไฟ จอ เครื่องพิมพ์ และระบบจ่ายเงินให้ทำงานด้วยกัน', 'A photo-sticker booth got a new AI box. Connect the AI to the camera, lights, screen, printer and payment so they all work together.'],
    missions: [
      INTRO,
      ['รู้จักตู้: แตะชิ้นส่วน 5 อย่าง แล้วตอบ Mini quiz 3 ข้อ', 'Know the booth: tap 5 parts, then answer a 3-question mini quiz'],
      ['หาหน้า: เปิด AI หาใบหน้า แล้วให้ระบบเลือกกรอบตามจำนวนคน', 'Find faces: turn on face detection and let the booth pick a frame by the number of people'],
      ['ยิ้มแล้วถ่าย: ถ่ายเมื่อทุกคนยิ้ม และให้แฟลชยิงพร้อมชัตเตอร์', 'Smile to shoot: take the photo when everyone smiles and fire the flash with the shutter'],
      ['ทางสำรอง: ถ้า AI ไม่เจอหน้า ให้นับถอยหลังเอง และให้จอบอกลูกค้า', 'Fallback: if no face is found, count down anyway and tell the customer on screen'],
      ['ภารกิจท้าทาย: ต่อระบบจ่ายเงิน QR ลบรูปใน 24 ชม. แล้วจำลองวันเสาร์ให้ผ่าน 5 ข้อ', 'Challenge: add QR payment, delete photos after 24 hours, and pass the Saturday simulation (5 checks)'],
      QUIZ(6),
    ],
    tabs: [MISSION_TAB, ['🤖 AI · 🔌 อุปกรณ์ · 🛍️ วันเสาร์', '🤖 AI · 🔌 Devices · 🛍️ Saturday']],
    tips: [['AI ไม่ได้ถูกเสมอ ระบบที่ดีต้องมีทางสำรองเมื่อ AI ไม่แน่ใจ', 'AI is not always right; a good system has a fallback when the AI is unsure']],
  },
  {
    id: 'int3',
    route: 'int3',
    career: 'integrator',
    stage: 3,
    icon: '🏥',
    title: ['ด่าน 3 · บูรณาการซอฟต์แวร์', 'Stage 3 · Software Integration'],
    minutes: 22,
    kit: true,
    story: ['ระบบเรียกพยาบาลอัจฉริยะ: ผู้ป่วยกดปุ่มเดียว แล้วไฟ เสียง แชทพยาบาล และฐานข้อมูลต้องรู้พร้อมกัน น้องต่อทุกอย่างด้วย Flow', 'A smart nurse-call system: one button press and the light, buzzer, nurse chat and database all know at once. Connect it all with flows.'],
    missions: [
      INTRO,
      ['Flow แรก: ให้บอร์ดออนไลน์ สร้าง Flow ปุ่ม → LED กด Deploy แล้วกดปุ่มบนบอร์ด', 'First flow: get the board online, build button → LED, press Deploy, then press the board button'],
      ['เงื่อนไข: อุณหภูมิ → เงื่อนไข → เสียงเตือน และแสง → แปลงเป็น % → Debug', 'Conditions: temperature → condition → buzzer, and light → convert to % → Debug'],
      ['บริการ: ปุ่ม → แจ้งพยาบาล + บันทึก DB กดเรียก 3 ครั้ง แล้วดูจอสถานีพยาบาล', 'Services: button → notify nurse + save to DB, call 3 times, then check the nurse station screen'],
      ['จัดการ error: ทำให้ API ล่ม เพิ่มโหนด 🔁 ลองใหม่ แล้วดูว่าการเรียกไม่หาย', 'Errors: break the API, add a 🔁 retry node and see that no call is lost'],
      ['ท้าทาย: รวมทุกอย่างเป็น Flow เดียว แล้วรันทดสอบอัตโนมัติ 3 สถานการณ์', 'Challenge: combine everything into one flow and run the 3 automatic tests'],
      QUIZ(5),
    ],
    tabs: [MISSION_TAB, ['🔀 Flow · 🌐 บริการ · 🐞 Debug', '🔀 Flow · 🌐 Services · 🐞 Debug'], KIT_TAB],
    tips: [['ทุกครั้งที่แก้ Flow ต้องกด Deploy ก่อน ระบบจึงใช้ Flow ใหม่', 'After every change to a flow, press Deploy before it takes effect']],
  },
  // ───────────── Platform ─────────────
  {
    id: 'plat1',
    route: 'platform',
    career: 'platform',
    stage: 1,
    icon: '🖥️',
    title: ['ด่าน 1 · โครงสร้างพื้นฐานคลาวด์', 'Stage 1 · Cloud Infrastructure'],
    minutes: 22,
    story: ['วันเด็ก เด็กทั่วประเทศจะเปิดแอป NOVA Friends พร้อมกัน น้องต้องทำให้แอปรับคนได้ ประหยัด และปลอดภัยจากภัยไซเบอร์', 'On Children\'s Day, kids across the country open the NOVA Friends app at once. Make it scale, keep costs down and keep attackers out.'],
    missions: [
      INTRO,
      ['รู้จักคลาวด์: แตะชิ้นส่วน 5 อย่าง แล้วตอบ Mini quiz 3 ข้อ', 'Know the cloud: tap 5 parts, then answer a 3-question mini quiz'],
      ['เปิดแอป: ผูกชื่อเว็บ ต่อฐานข้อมูล จนแอปออนไลน์', 'Go live: connect the domain and the database until the app is online'],
      ['รับคนเยอะ: เปิด Load Balancer และเพิ่มเครื่องจนทุกเครื่องไม่เกิน 75%', 'Scale out: add a load balancer and servers until none is over 75%'],
      ['Cache & CDN: ลดงานฐานข้อมูลและส่งรูปผ่าน CDN แล้วใช้ไม่เกิน 5 เครื่อง', 'Cache & CDN: offload the database and serve media from a CDN with 5 servers or fewer'],
      ['Cyber Security: เปิด HTTPS ไฟร์วอลล์ และ WAF กันบอท', 'Cyber security: turn on HTTPS, a firewall and a WAF against bots'],
      ['ภารกิจท้าทาย: จำลองวันเด็ก 09:00–21:00 ให้ผ่านทุกเหตุการณ์', 'Challenge: survive the whole Children\'s Day simulation, 09:00–21:00'],
      QUIZ(6),
    ],
    tabs: [MISSION_TAB, ['🖥️ ระบบหลัก · 🗄️ ข้อมูล · 🎈 วันเด็ก', '🖥️ Core · 🗄️ Data · 🎈 Children\'s Day']],
    tips: [['ใหญ่ขึ้นไม่ได้แปลว่าดีขึ้น แคชและ CDN ช่วยรับคนได้มากด้วยเครื่องน้อยกว่า', 'Bigger is not always better: caching and a CDN serve more people with fewer servers']],
  },
  {
    id: 'plat2',
    route: 'clips',
    career: 'platform',
    stage: 2,
    icon: '📱',
    title: ['ด่าน 2 · ปัญญาประดิษฐ์แพลตฟอร์ม', 'Stage 2 · Platform AI & Analytics'],
    minutes: 18,
    story: ['แอปคลิปสั้น NOVA Clips มีฟีดเหมือนกันทุกคนและมีคลิปอันตรายหลุดมา น้องใช้ข้อมูลและ AI ทำให้แอปน่าใช้และปลอดภัย', 'The NOVA Clips short-video app shows everyone the same feed and dangerous clips slip through. Use data and AI to make it engaging and safe.'],
    missions: [
      INTRO,
      ['รู้จักระบบ: แตะชิ้นส่วน 5 อย่าง แล้วตอบ Mini quiz 3 ข้อ', 'Know the system: tap 5 parts, then answer a 3-question mini quiz'],
      ['เก็บข้อมูล: เก็บการดู ตัดชื่อและเบอร์โทรออก แล้วเปิดแดชบอร์ด', 'Collect data: log views, strip names and phone numbers, then open the dashboard'],
      ['AI แนะนำ: แนะนำเฉพาะคน และผสมเรื่องใหม่ไม่ให้ติดฟองสบู่ข้อมูล', 'AI recommendations: personalise, but mix in new topics to avoid a filter bubble'],
      ['ตรวจคลิป: ให้ AI กรองก่อน และส่งคลิปที่ไม่แน่ใจให้คนตัดสิน', 'Moderation: let the AI filter first and send unsure clips to human reviewers'],
      ['ภารกิจท้าทาย: ผู้ใช้ใหม่ช่วงสัปดาห์สอบ (Cold start) ให้ผ่าน 5 ข้อ', 'Challenge: handle new users in exam week (cold start) and pass 5 checks'],
      QUIZ(6),
    ],
    tabs: [MISSION_TAB, ['📊 ข้อมูล · 🤖 AI · 📅 สัปดาห์สอบ', '📊 Data · 🤖 AI · 📅 Exam week']],
    tips: [['เก็บข้อมูลเท่าที่จำเป็น และตัดข้อมูลที่ระบุตัวคนได้ออกเสมอ', 'Collect only what you need and always remove data that identifies people']],
  },
  {
    id: 'plat3',
    route: 'plat3',
    career: 'platform',
    stage: 3,
    icon: '🛡️',
    title: ['ด่าน 3 · ความปลอดภัยและการเข้าถึง', 'Stage 3 · Security & Access Control'],
    minutes: 22,
    kit: true,
    story: ['ศูนย์ควบคุมแพลตฟอร์ม IoT: ลงทะเบียนบอร์ดด้วยกุญแจลับ ตรวจลายเซ็นทุกข้อความ กำหนดสิทธิ์ แล้วลองโจมตีระบบของตัวเอง', 'An IoT platform control room: register the board with a secret key, verify every message signature, set permissions, then attack your own system.'],
    missions: [
      INTRO,
      ['ลงทะเบียน: ให้บอร์ดออนไลน์ สร้างกุญแจลับส่งเข้าบอร์ด แล้วรอข้อความที่มีลายเซ็นถูกต้อง 3 ข้อความ', 'Register: get the board online, send it a secret key, then wait for 3 correctly signed messages'],
      ['กันข้อมูลปลอม: ลองส่งค่าปลอม 99 °C แล้วเปิด "ต้องมีลายเซ็นถูกต้อง"', 'Block fakes: send a fake 99 °C reading, then turn on "valid signature required"'],
      ['สิทธิ์: ตั้งสิทธิ์เท่าที่จำเป็น แล้วสวมบทนักเรียนกับครูสั่งพัดลม', 'Permissions: grant only what is needed, then try the fan as a student and as a teacher'],
      ['ส่งซ้ำ/ถล่ม: เปิด "กันส่งซ้ำ" และ "จำกัดอัตรา" แล้วลองโจมตีอีกครั้ง', 'Replay & flood: turn on replay protection and rate limiting, then attack again'],
      ['ทดสอบเจาะระบบ: เปิดเกราะครบ 3 ชั้น รันการโจมตี 5 แบบ แล้วดูหลักฐานในบันทึก', 'Penetration test: enable all 3 shields, run 5 attacks and check the evidence in the log'],
      QUIZ(5),
    ],
    tabs: [MISSION_TAB, ['📟 ลงทะเบียน · 👥 สิทธิ์ · 🕵️ ทดสอบโจมตี · 📜 บันทึก', '📟 Register · 👥 Roles · 🕵️ Attack test · 📜 Log'], KIT_TAB],
    tips: [['กุญแจลับส่งเข้าบอร์ดทางสาย USB เท่านั้น คำสั่งจากคลาวด์เปลี่ยนกุญแจไม่ได้', 'The secret key goes to the board over USB only; cloud commands cannot change it']],
  },
]

export const guideById = (id: GuideId) => GUIDES.find((g) => g.id === id)!
export const guideByRoute = (r: Route) => GUIDES.find((g) => g.route === r)

/** what every lab screen has in common */
export const LAB_SCREEN: Array<{ icon: string; title: T; text: T }> = [
  { icon: '🧭', title: ['กล่องพาทำ', 'Guide box'], text: ['บอกทีละขั้นว่าต้องทำอะไร มีลูกศรชี้จุดที่ต้องแตะ กดปุ่มในกล่องเพื่อให้ช่วยทำ หรือกด "💪 ทำเอง" ถ้าอยากลองเอง', 'Shows the next step with an arrow pointing where to tap. Press its button for help, or "💪 Do it myself" to try on your own.'] },
  { icon: '🎥', title: ['ฉาก 3 มิติ', '3D scene'], text: ['ลากเพื่อหมุนกล้อง ล้อเมาส์หรือสองนิ้วเพื่อซูม ปุ่ม 🎥 เปลี่ยนมุมกล้อง แตะอุปกรณ์เพื่อเปิดการ์ดข้อมูล', 'Drag to rotate, scroll or pinch to zoom, 🎥 switches camera angles, tap any object to open its card.'] },
  { icon: '📋', title: ['แผงควบคุม', 'Control panel'], text: ['บนคอมอยู่ด้านขวา บนมือถืออยู่ด้านล่าง (ลากขึ้นลงได้) มีแท็บ 🎯 ภารกิจ และแท็บเครื่องมือของแล็บ', 'On a computer it is on the right; on a phone it slides up from the bottom. It has the 🎯 Mission tab and the lab\'s tool tabs.'] },
  { icon: '🎯', title: ['ภารกิจและคำใบ้', 'Missions & hints'], text: ['ทุกแล็บมี 7 ภารกิจ ทำทีละข้อตามเช็กลิสต์ ติดตรงไหนเปิด "🧰 ตัวช่วย" ในแท็บภารกิจ มี 💡 คำใบ้ และ 📘 ทฤษฎีสั้น ๆ', 'Each lab has 7 missions; follow the checklist. Stuck? Open "🧰 Help" in the Mission tab for 💡 hints and 📘 short theory.'] },
  { icon: '📊', title: ['แถบด้านบน', 'Top bar'], text: ['🏠 กลับหน้าแรก · แถบความคืบหน้า · ⏱ เวลา · ไทย/EN · ❓ วิธีเล่นด่านนี้ · ⚙️ ตั้งค่า', '🏠 Home · progress bar · ⏱ time · ไทย/EN · ❓ How to play · ⚙️ Settings'] },
  { icon: '💾', title: ['บันทึกอัตโนมัติ', 'Auto-save'], text: ['ความคืบหน้าบันทึกในเบราว์เซอร์เอง ปิดแล้วกลับมาเล่นต่อได้ (เครื่องเดิม เบราว์เซอร์เดิม)', 'Progress saves itself in this browser; close it and continue later on the same device and browser.'] },
]

/** the "How to use this website" chapters */
export const SITE_GUIDE: Array<{ icon: string; title: T; steps: T[] }> = [
  {
    icon: '🚀',
    title: ['เริ่มต้นใน 1 นาที', 'Get started in a minute'],
    steps: [
      ['เปิดเว็บบนมือถือหรือคอมพิวเตอร์ก็ได้ (แนะนำ Chrome, Edge หรือ Safari รุ่นล่าสุด)', 'Open the site on a phone or a computer (latest Chrome, Edge or Safari recommended)'],
      ['เลื่อนลงดู 5 สายอาชีพ หรือกด "ไม่รู้จะเริ่มห้องไหน? ตอบ 5 ข้อ" ให้ระบบแนะนำสายที่ใช่', 'Scroll through the 5 careers, or press "Not sure where to start? 5 quick questions" for a recommendation'],
      ['ใส่ชื่อเล่น (ไม่บังคับ) ใช้พิมพ์บนใบประกาศ', 'Enter a nickname (optional); it goes on your certificate'],
      ['เลือกสายอาชีพ แล้วกดด่านที่อยากเล่น แนะนำเริ่มจากด่าน 1 → 2 → 3', 'Pick a career and press a stage; we suggest Stage 1 → 2 → 3'],
      ['แต่ละด่านใช้เวลาประมาณ 17–24 นาที เล่นไม่จบก็กลับมาเล่นต่อได้', 'Each stage takes about 17–24 minutes; you can stop and continue later'],
    ],
  },
  {
    icon: '🏆',
    title: ['จบด่าน: คะแนนและใบประกาศ', 'Finish: score & certificate'],
    steps: [
      ['ทำภารกิจครบและตอบแบบทดสอบ จะเข้าหน้าสรุปผลเอง', 'Complete the missions and the quiz to reach the summary'],
      ['หน้าสรุปมีเวลา คะแนน และภารกิจที่ผ่าน ดาวน์โหลดใบประกาศเป็นรูป (PNG) หรือ PDF ได้', 'The summary shows time, score and missions; download the certificate as PNG or PDF'],
      ['ดูกล่อง "🧭 ต่อจากนี้ไปไหนดี?" ในหน้าสรุป เพื่อไปด่านถัดไปของสายเดียวกัน หรือกลับหน้าแรกเลือกสายอื่น', 'Use "🧭 Where next?" on the summary to go to the next stage, or go home to try another career'],
      ['เครื่องที่ใช้ร่วมกัน (เช่นบูธงาน Open House) กด "👋 ผู้เล่นคนถัดไป" ในหน้าสรุปเพื่อล้างข้อมูลให้คนถัดไป', 'On a shared device (e.g. an Open House booth), press "👋 Next player" on the summary to clear it for the next person'],
    ],
  },
  {
    icon: '⚙️',
    title: ['ตั้งค่าและการเข้าถึง', 'Settings & accessibility'],
    steps: [
      ['ไทย/EN: เปลี่ยนภาษาได้ทุกหน้า', 'ไทย/EN: switch language on any page'],
      ['☀️/🌙: ธีมสว่างหรือมืด (ฉาก 3D มืดเสมอเพื่อให้เห็นแสงชัด)', '☀️/🌙: light or dark theme (3D scenes stay dark so lights stand out)'],
      ['⚙️ ในแล็บ: เปิด/ปิดเสียง คุณภาพกราฟิก (ลดเป็น "ต่ำ" ถ้ามือถือร้อนหรือกระตุก) และโหมดนำเสนอ', '⚙️ in a lab: sound, graphics quality (use "Low" if a phone lags) and presenter mode'],
      ['ใช้คีย์บอร์ดได้: Tab เลื่อน, Enter กด, Esc ปิดหน้าต่าง และรองรับการลดแอนิเมชันของระบบ', 'Keyboard works: Tab to move, Enter to press, Esc to close; the system "reduce motion" setting is respected'],
      ['เข้าเว็บครั้งแรกแล้ว เล่นต่อได้แม้เน็ตหลุด (ยกเว้นโหมดคลาวด์ของด่าน 3)', 'After the first visit it keeps working offline (except Stage 3 cloud mode)'],
    ],
  },
  {
    icon: '🔌',
    title: ['ด่าน 3 กับบอร์ด ESP32 จริง', 'Stage 3 with a real ESP32'],
    steps: [
      ['ไม่มีบอร์ดก็เล่นได้ครบด้วย "บอร์ดจำลอง" (ค่าเริ่มต้น)', 'No board? The default virtual board plays every mission'],
      ['มีบอร์ด: ต่อสายตามตารางในแท็บ 🔌 แล้วกด "ติดตั้งเฟิร์มแวร์" ผ่าน USB ได้จากเว็บเลย (Chrome/Edge บนคอมพิวเตอร์)', 'Have a board? Wire it as shown in the 🔌 tab, then press "Install firmware" over USB right from the site (Chrome/Edge on a computer)'],
      ['เลือก "ESP32 ผ่าน USB" แล้วกด "ตรวจสายไฟ" ระบบจะทดสอบเซนเซอร์และอุปกรณ์ทีละชิ้น', 'Choose "ESP32 over USB" and press "Check wiring"; it tests each sensor and output one by one'],
      ['อยากใช้จากมือถือ: ตั้ง Wi-Fi ให้บอร์ดทาง USB ครั้งเดียว แล้วเลือก "ผ่านคลาวด์" ใส่รหัสห้องเดียวกัน', 'From a phone: set the board\'s Wi-Fi once over USB, then choose "cloud" with the same room code'],
    ],
  },
  {
    icon: '👩‍🏫',
    title: ['สำหรับครูและสตาฟ', 'For teachers & staff'],
    steps: [
      ['📽️ โหมดนำเสนอ: ตัวอักษรใหญ่และ QR Code ให้นักเรียนสแกนเข้าเว็บ', '📽️ Presenter mode: large text and a QR code for students to scan'],
      ['👩‍🏫 หน้าผู้สอน: ใส่ PIN เพื่อดูสถิติผู้เล่นและดาวน์โหลด CSV', '👩‍🏫 Staff page: enter the PIN to see player statistics and download CSV'],
      ['ส่งลิงก์คู่มือนี้ได้ที่ท้าย URL ใส่ #tutorial', 'Share this tutorial by adding #tutorial to the site URL'],
    ],
  },
]
