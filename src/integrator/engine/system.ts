/**
 * System Integrator lab — make NOVA-1's parts from different makers work together:
 * power rails and fuse, the CAN bus to the six joint motors, the I2C sensor bus,
 * the emergency stop, and the "ready for the show" integration test.
 * Pure TypeScript (no React/three) so it can be unit-tested.
 */

/* ---------------- devices ---------------- */
export type JointId = 'shoulderR' | 'shoulderL' | 'hipR' | 'hipL' | 'kneeR' | 'kneeL'
/** physical order of the CAN daisy chain, starting at the controller */
export const JOINTS: JointId[] = ['shoulderR', 'shoulderL', 'hipR', 'hipL', 'kneeR', 'kneeL']
export const JOINT_TH: Record<JointId, string> = {
  shoulderR: 'ไหล่ขวา',
  shoulderL: 'ไหล่ซ้าย',
  hipR: 'สะโพกขวา',
  hipL: 'สะโพกซ้าย',
  kneeR: 'เข่าขวา',
  kneeL: 'เข่าซ้าย',
}
/** the ID the robot's program expects for each joint (from the wiring table) */
export const JOINT_MAP: Record<JointId, number> = { shoulderR: 1, shoulderL: 2, hipR: 3, hipL: 4, kneeR: 5, kneeL: 6 }

export type SensorId = 'imuTorso' | 'imuHead' | 'temp' | 'touch'
export const SENSORS: Record<SensorId, { nameTh: string; addr: number; func: string }> = {
  imuTorso: { nameTh: 'เซนเซอร์ทรงตัว (IMU) ลำตัว', addr: 0x68, func: 'บอกว่าหุ่นเอียงไปทางไหน ใช้ทรงตัวตอนเต้น' },
  imuHead: { nameTh: 'เซนเซอร์ทรงตัว (IMU) หัว', addr: 0x68, func: 'บอกว่าหัวหันไปทางไหน ใช้มองหาเด็ก ๆ' },
  temp: { nameTh: 'เซนเซอร์อุณหภูมิแบตเตอรี่', addr: 0x48, func: 'เฝ้าดูว่าแบตเตอรี่ร้อนเกินหรือไม่' },
  touch: { nameTh: 'เซนเซอร์สัมผัสที่มือขวา', addr: 0x5a, func: 'รู้ว่ามีคนแตะมือ เพื่อโบกมือทักทาย' },
}
export const SENSOR_IDS = Object.keys(SENSORS) as SensorId[]
export const hex = (a: number) => `0x${a.toString(16).toUpperCase().padStart(2, '0')}`

export type PowerDev = 'servos' | 'controller' | 'camera'
export type Rail = '24V' | '12V' | '5V'
export const RAIL_V: Record<Rail, number> = { '24V': 24, '12V': 12, '5V': 5 }
export const POWER_DEVS: PowerDev[] = ['servos', 'controller', 'camera']
export const POWER_SPEC: Record<PowerDev, { nameTh: string; need: Rail; runA: number; count: number; startA: number }> = {
  servos: { nameTh: 'มอเตอร์ข้อต่อ 6 ตัว', need: '12V', runA: 1.2, count: 6, startA: 3 },
  controller: { nameTh: 'บอร์ดควบคุมหลัก (สมองของหุ่น)', need: '5V', runA: 1.0, count: 1, startA: 1.0 },
  camera: { nameTh: 'กล้องที่หัว', need: '5V', runA: 0.5, count: 1, startA: 0.5 },
}
/** what each DC-DC converter (or the battery itself) can supply (A) */
export const RAIL_CAP: Record<Rail, number> = { '24V': 40, '12V': 10, '5V': 3 }
/** the 12 V motor wiring can carry this much before it overheats (A) */
export const WIRE_A = 12
export const FUSE_OPTIONS = [5, 10, 20, 30] as const
export const CAN_KBPS = 500
export const KBPS_OPTIONS = [250, 500, 1000] as const

export type DeviceId = JointId | SensorId | 'controller' | 'powerBoard' | 'battery' | 'camera' | 'estop'

export interface NodeCfg {
  id: number
  kbps: number
  term: boolean
}
export type EstopWiring = 'main' | 'servoRail' | 'logicRail'
export interface SysConfig {
  rails: Record<PowerDev, Rail | null>
  fuse: number | null
  nodes: Record<JointId, NodeCfg>
  /** terminator on the controller end of the CAN bus */
  ctrlTerm: boolean
  /** I2C pull-up resistors on the controller */
  pullup: boolean
  /** address jumper on the head IMU (0x68 → 0x69) */
  headJumper: boolean
  estop: EstopWiring | null
  /** start the joint motors one at a time */
  softStart: boolean
}

/** Out of the box: nothing powered, every motor ships with ID 1, one at a different speed, no terminators. */
export const defaultConfig = (): SysConfig => ({
  rails: { servos: null, controller: null, camera: null },
  fuse: null,
  nodes: Object.fromEntries(JOINTS.map((j) => [j, { id: 1, kbps: j === 'kneeL' ? 250 : CAN_KBPS, term: false }])) as Record<JointId, NodeCfg>,
  ctrlTerm: false,
  pullup: false,
  headJumper: false,
  estop: null,
  softStart: false,
})

export const solutionConfig = (): SysConfig => ({
  rails: { servos: '12V', controller: '5V', camera: '5V' },
  fuse: 10,
  nodes: Object.fromEntries(JOINTS.map((j) => [j, { id: JOINT_MAP[j], kbps: CAN_KBPS, term: j === 'kneeL' }])) as Record<JointId, NodeCfg>,
  ctrlTerm: true,
  pullup: true,
  headJumper: true,
  estop: 'servoRail',
  softStart: true,
})

/* ---------------- power ---------------- */
export interface DevPower {
  dev: PowerDev
  rail: Rail | null
  state: 'none' | 'ok' | 'burnt' | 'weak' | 'over'
  message: string
}

export function powerReport(c: SysConfig) {
  const devs = POWER_DEVS.map<DevPower>((dev) => {
    const sp = POWER_SPEC[dev]
    const rail = c.rails[dev]
    if (!rail) return { dev, rail, state: 'none', message: `${sp.nameTh}: ยังไม่ได้ต่อไฟ (ต้องการ ${sp.need})` }
    if (rail === sp.need) return { dev, rail, state: 'ok', message: `${sp.nameTh}: ได้ไฟ ${rail} ถูกต้อง` }
    if (RAIL_V[rail] < RAIL_V[sp.need]) return { dev, rail, state: 'weak', message: `${sp.nameTh}: ไฟ ${rail} ต่ำเกิน มอเตอร์แรงไม่พอ ยกแขนไม่ขึ้น (ต้องการ ${sp.need})` }
    if (dev === 'servos') return { dev, rail, state: 'over', message: `${sp.nameTh}: ไฟ ${rail} สูงเกินพิกัด มอเตอร์หมุนแรงเกินและร้อนจัด (ต้องการ ${sp.need})` }
    return { dev, rail, state: 'burnt', message: `🔥 ${sp.nameTh}: ไฟ ${rail} สูงเกิน วงจร ${sp.need} ไหม้! (เปลี่ยนแผงใหม่ให้แล้ว ต่อไฟใหม่ให้ถูก)` }
  })
  const load = (rail: Rail, start: boolean) =>
    POWER_DEVS.filter((d) => c.rails[d] === rail).reduce((sum, d) => {
      const sp = POWER_SPEC[d]
      if (!start) return sum + sp.runA * sp.count
      // starting current: all motors at once, or one at a time with soft start
      return sum + (d === 'servos' && c.softStart ? sp.startA + sp.runA * (sp.count - 1) : sp.startA * sp.count)
    }, 0)
  const rails = (['12V', '5V'] as Rail[]).map((r) => ({ rail: r, runA: load(r, false), startA: load(r, true), cap: RAIL_CAP[r] }))
  const motorRun = POWER_SPEC.servos.runA * POWER_SPEC.servos.count
  const fuse =
    c.fuse === null
      ? { state: 'none' as const, message: 'ยังไม่ได้เลือกฟิวส์ของราง 12V' }
      : c.fuse < motorRun
        ? { state: 'low' as const, message: `ฟิวส์ ${c.fuse} A เล็กเกิน มอเตอร์ใช้ปกติ ${motorRun.toFixed(1)} A ฟิวส์จะขาดตอนหุ่นเต้น` }
        : c.fuse > WIRE_A
          ? { state: 'high' as const, message: `ฟิวส์ ${c.fuse} A ใหญ่เกินสายไฟ (ทนได้ ${WIRE_A} A) ถ้าลัดวงจร สายจะไหม้ก่อนฟิวส์ขาด` }
          : { state: 'ok' as const, message: `ฟิวส์ ${c.fuse} A พอดี: มากกว่ากระแสปกติ ${motorRun.toFixed(1)} A แต่ไม่เกินที่สายทนได้ ${WIRE_A} A` }
  const ok = (d: PowerDev) => devs.find((x) => x.dev === d)!.state === 'ok'
  return { devs, rails, fuse, ok, allOk: devs.every((d) => d.state === 'ok') && fuse.state === 'ok' }
}

/* ---------------- CAN bus to the joint motors ---------------- */
export type TermState = 'ok' | 'none' | 'one' | 'many' | 'misplaced'
export interface NodeStatus {
  joint: JointId
  state: 'off' | 'nobus' | 'speed' | 'conflict' | 'ok'
  mapped: boolean
  message: string
}

export function canReport(c: SysConfig, servosPowered: boolean, controllerPowered: boolean) {
  const termAt = [c.ctrlTerm, ...JOINTS.map((j) => c.nodes[j].term)]
  const n = termAt.filter(Boolean).length
  const ohms = n ? 120 / n : Infinity
  const ends = c.ctrlTerm && c.nodes.kneeL.term
  const term: TermState = n === 0 ? 'none' : n === 1 ? 'one' : n > 2 ? 'many' : ends ? 'ok' : 'misplaced'
  const termMsg: Record<TermState, string> = {
    ok: 'ตัวต้านทาน 120 Ω อยู่ที่ปลายสายทั้งสองข้าง วัดได้ 60 Ω ถูกต้อง',
    none: 'ไม่มีตัวต้านทานปลายสาย สัญญาณสะท้อนกลับไปมา ข้อมูลเพี้ยน',
    one: 'มีตัวต้านทานปลายสายแค่ข้างเดียว (120 Ω) ปลายอีกข้างยังสะท้อนสัญญาณ',
    many: `ตัวต้านทานมากเกิน ${n} ตัว (${ohms.toFixed(0)} Ω) สัญญาณอ่อนจนอ่านไม่ออก ต้องมีแค่ 2 ตัวที่ปลายสาย`,
    misplaced: 'มี 2 ตัวจริง (วัดได้ 60 Ω) แต่ไม่ได้อยู่ที่ปลายสายทั้งสองข้าง ปลายที่ว่างยังสะท้อนสัญญาณ',
  }
  const busOk = term === 'ok' && controllerPowered
  const idCount = new Map<number, number>()
  for (const j of JOINTS) idCount.set(c.nodes[j].id, (idCount.get(c.nodes[j].id) ?? 0) + 1)
  const nodes = JOINTS.map<NodeStatus>((j) => {
    const nd = c.nodes[j]
    const mapped = nd.id === JOINT_MAP[j]
    if (!servosPowered) return { joint: j, state: 'off', mapped, message: 'มอเตอร์ยังไม่ได้ไฟ 12V' }
    if (!busOk) return { joint: j, state: 'nobus', mapped, message: controllerPowered ? 'สายสื่อสารยังใช้งานไม่ได้ (ดูตัวต้านทานปลายสาย)' : 'บอร์ดควบคุมยังไม่ได้ไฟ' }
    if (nd.kbps !== CAN_KBPS) return { joint: j, state: 'speed', mapped, message: `ตั้งความเร็ว ${nd.kbps} kbps ไม่ตรงกับทั้งระบบ (${CAN_KBPS} kbps) คุยกันไม่รู้เรื่อง` }
    if ((idCount.get(nd.id) ?? 0) > 1) return { joint: j, state: 'conflict', mapped, message: `ID ${nd.id} ซ้ำกับมอเตอร์ตัวอื่น คำสั่งชนกัน` }
    return { joint: j, state: 'ok', mapped, message: mapped ? `ตอบกลับที่ ID ${nd.id} ตรงตามตาราง` : `ตอบกลับที่ ID ${nd.id} แต่โปรแกรมคาดว่า${JOINT_TH[j]}คือ ID ${JOINT_MAP[j]}` }
  })
  const allOk = nodes.every((x) => x.state === 'ok' && x.mapped)
  return { term, termMsg: termMsg[term], ohms, busOk, nodes, allOk, idsMapped: JOINTS.every((j) => c.nodes[j].id === JOINT_MAP[j]), speedOk: JOINTS.every((j) => c.nodes[j].kbps === CAN_KBPS) }
}

/** which joint actually moves when the program sends a command to `id` */
export const jointWithId = (c: SysConfig, id: number): JointId | null => {
  const hits = JOINTS.filter((j) => c.nodes[j].id === id)
  return hits.length === 1 ? hits[0] : null
}

/* ---------------- I2C sensor bus ---------------- */
export interface SensorStatus {
  sensor: SensorId
  addr: number
  state: 'off' | 'float' | 'conflict' | 'ok'
  message: string
}

export function i2cReport(c: SysConfig, controllerPowered: boolean) {
  const addrOf = (s: SensorId) => (s === 'imuHead' && c.headJumper ? 0x69 : SENSORS[s].addr)
  const counts = new Map<number, number>()
  for (const s of SENSOR_IDS) counts.set(addrOf(s), (counts.get(addrOf(s)) ?? 0) + 1)
  const sensors = SENSOR_IDS.map<SensorStatus>((s) => {
    const addr = addrOf(s)
    if (!controllerPowered) return { sensor: s, addr, state: 'off', message: 'บอร์ดควบคุมยังไม่ได้ไฟ' }
    if (!c.pullup) return { sensor: s, addr, state: 'float', message: 'สาย SDA/SCL ไม่มีตัวต้านทาน pull-up สัญญาณลอย อ่านไม่ได้' }
    if ((counts.get(addr) ?? 0) > 1) return { sensor: s, addr, state: 'conflict', message: `ที่อยู่ ${hex(addr)} ซ้ำกับอีกตัว ข้อมูลชนกัน` }
    return { sensor: s, addr, state: 'ok', message: `พบที่ที่อยู่ ${hex(addr)}` }
  })
  const found = sensors.filter((x) => x.state === 'ok').map((x) => x.addr)
  return { sensors, found, conflict: sensors.some((x) => x.state === 'conflict'), allOk: sensors.every((x) => x.state === 'ok') }
}

/* ---------------- whole-system status and the show test ---------------- */
export function systemStatus(c: SysConfig) {
  const power = powerReport(c)
  const can = canReport(c, power.ok('servos'), power.ok('controller'))
  const i2c = i2cReport(c, power.ok('controller'))
  return { power, can, i2c }
}
export type SystemStatus = ReturnType<typeof systemStatus>

export const ESTOP_TH: Record<EstopWiring, string> = {
  main: 'ตัดไฟทั้งหุ่นจากแบตเตอรี่',
  servoRail: 'ตัดไฟเฉพาะราง 12V ของมอเตอร์',
  logicRail: 'ตัดไฟราง 5V ของบอร์ดควบคุม',
}
export const ESTOP_RESULT: Record<EstopWiring, { ok: boolean; text: string }> = {
  servoRail: { ok: true, text: 'มอเตอร์หยุดทันที บอร์ดควบคุมยังเปิดอยู่ จึงรายงานได้ว่าหยุดเพราะอะไร และเริ่มใหม่ได้เร็ว' },
  main: { ok: false, text: 'หุ่นหยุดก็จริง แต่สมองดับไปด้วย ไม่รู้ว่าเกิดอะไรขึ้น ข้อมูลที่ยังไม่บันทึกหายหมด' },
  logicRail: { ok: false, text: 'อันตราย! สมองดับแต่มอเตอร์ยังมีไฟ แขนขาอาจกระตุกหรือค้างท่าเดิมต่อไป' },
}

export interface Checkpoint {
  id: string
  th: string
  pass: boolean
  note: string
}

export function runShowTest(c: SysConfig): { checkpoints: Checkpoint[]; score: number; total: number } {
  const st = systemStatus(c)
  const rail12 = st.power.rails.find((r) => r.rail === '12V')!
  const motorsOn12 = c.rails.servos === '12V'
  const brownout = motorsOn12 && rail12.startA > rail12.cap
  const bootOk = st.power.allOk && !brownout && (c.fuse ?? 0) >= rail12.startA
  const responding = st.can.nodes.filter((n) => n.state === 'ok').length + st.i2c.sensors.filter((s) => s.state === 'ok').length
  const waver = jointWithId(c, JOINT_MAP.shoulderR)
  const touchOk = st.i2c.sensors.find((s) => s.sensor === 'touch')!.state === 'ok'
  const helloOk = touchOk && st.can.nodes.find((n) => n.joint === 'shoulderR')!.state === 'ok' && waver === 'shoulderR'
  const estop = c.estop ? ESTOP_RESULT[c.estop] : null
  const checkpoints: Checkpoint[] = [
    {
      id: 'boot',
      th: 'เปิดเครื่อง: ไฟไม่ตก ฟิวส์ไม่ขาด',
      pass: bootOk,
      note: !st.power.allOk
        ? 'ระบบไฟยังไม่ถูกต้อง (ดูแท็บไฟ)'
        : brownout
          ? `มอเตอร์ 6 ตัวออกตัวพร้อมกันกินไฟ ${rail12.startA.toFixed(0)} A เกินที่ตัวแปลงไฟ 12V จ่ายได้ (${rail12.cap} A) ไฟตก หุ่นรีสตาร์ท → เปิด "ออกตัวทีละตัว"`
          : `ออกตัวใช้ไฟสูงสุด ${rail12.startA.toFixed(1)} A ไม่เกิน ${rail12.cap} A ✓`,
    },
    {
      id: 'all',
      th: 'อุปกรณ์ทุกตัวตอบกลับ (มอเตอร์ 6 + เซนเซอร์ 4)',
      pass: responding === 10 && st.can.allOk,
      note: `ตอบกลับ ${responding}/10${st.can.allOk || responding < 10 ? '' : ' แต่ ID มอเตอร์ไม่ตรงตาราง'}`,
    },
    {
      id: 'estop',
      th: 'กดปุ่มหยุดฉุกเฉิน: มอเตอร์หยุด สมองยังเปิด',
      pass: !!estop?.ok,
      note: estop ? estop.text : 'ยังไม่ได้ต่อปุ่มหยุดฉุกเฉิน',
    },
    {
      id: 'hello',
      th: 'เด็กแตะมือ → NOVA-1 โบกมือทักทาย',
      pass: helloOk,
      note: helloOk
        ? 'เซนเซอร์สัมผัสส่งสัญญาณ โปรแกรมสั่ง ID 1 → ไหล่ขวาโบกมือ 👋'
        : !touchOk
          ? 'บอร์ดควบคุมอ่านเซนเซอร์สัมผัสไม่ได้ (ดูแท็บเซนเซอร์)'
          : waver && waver !== 'shoulderR'
            ? `โปรแกรมสั่ง ID 1 แต่ ID 1 คือ${JOINT_TH[waver]} หุ่นเลยขยับ${JOINT_TH[waver]}แทน!`
            : 'มอเตอร์ไหล่ขวาไม่ตอบสนองคำสั่ง ID 1',
    },
  ]
  return { checkpoints, score: checkpoints.filter((c) => c.pass).length, total: checkpoints.length }
}
