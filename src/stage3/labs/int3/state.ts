/** Integrator Stage 3 (Software Integration): the smart nurse-call system's flows, services and runtime. */
import { useEffect } from 'react'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { onDeviceMessage, useDevice } from '../../link/device'
import type { Command, DeviceMsg } from '../../link/protocol'
import { onS3Reset } from '../../registry'
import { findFlow, flushQueue, isOut, isProc, isService, isTrigger, msgJson, notifyText, runFlow, type Flow, type Mem, type NodeType, type OutNode, type ProcNode, type QueueItem, type TriggerType } from './flow'

export interface ChatMsg {
  id: number
  at: number
  text: string
  /** delivered late, from the retry queue */
  late?: boolean
}
export interface DbRow {
  id: number
  at: number
  topic: string
  payload: number
  late?: boolean
}
export interface DebugLine {
  id: number
  at: number
  level: 'msg' | 'debug' | 'warn' | 'error' | 'info'
  text: string
  flow?: string
}
/** things that happened at least once (a done step never undoes itself) */
export interface Latch {
  /** a flow toggled the LED and the board reported the new value */
  led: boolean
  /** a flow's buzzer command was confirmed by the board */
  buzz: boolean
  /** a reading went through a map node to the debug log */
  mapped: boolean
  /** the API was switched off */
  down: boolean
  /** a service message was lost (no retry) */
  lost: boolean
  /** a service message was queued by a retry node */
  queued: boolean
  /** queued messages were delivered when the API came back */
  recovered: boolean
  /** after the passed test, the board reported the call light off */
  cleared: boolean
}
export type TestState = 'idle' | 'running' | 'pass' | 'fail'
export interface Pulse {
  at: number
  kind: 'ok' | 'queued' | 'lost'
  /** the message went to an outside service (bed -> station) or only to the board */
  svc: boolean
}

export interface Int3State {
  draft: Flow
  flows: Flow[]
  apiDown: boolean
  chat: ChatMsg[]
  db: DbRow[]
  queue: QueueItem[]
  debug: DebugLine[]
  /** totals that only grow (lists are capped) */
  stats: { notify: number; db: number; lost: number }
  latch: Latch
  test: TestState
  /** scenario now running (1–3) */
  testStep: number
  /** why the last test failed */
  testNotes: string[]
  pulse: Pulse
  tap(t: NodeType): void
  setSwitch(op: '>' | '<', value: number): void
  setColor(color: string): void
  clearDraft(): void
  deploy(): boolean
  edit(id: string): void
  removeFlow(id: string): void
  /** used by the guide's buttons: add this flow, or extend the matching one */
  upsert(trigger: TriggerType, steps: ProcNode[], outs: OutNode[]): void
  setApiDown(down: boolean): void
  clearDebug(): void
  runTest(): void
  reset(): void
}

let fid = 0
const newId = () => `f${Date.now().toString(36)}${++fid}`
let lid = 0
const nid = () => Date.now() * 100 + (++lid % 100)
const emptyDraft = (): Flow => ({ id: newId(), trigger: null, steps: [], outs: [] })
const noLatch = (): Latch => ({ led: false, buzz: false, mapped: false, down: false, lost: false, queued: false, recovered: false, cleared: false })
const fresh = () => ({
  draft: emptyDraft(),
  flows: [] as Flow[],
  apiDown: false,
  chat: [] as ChatMsg[],
  db: [] as DbRow[],
  queue: [] as QueueItem[],
  debug: [] as DebugLine[],
  stats: { notify: 0, db: 0, lost: 0 },
  latch: noLatch(),
  test: 'idle' as TestState,
  testStep: 0,
  testNotes: [] as string[],
  pulse: { at: 0, kind: 'ok', svc: false } as Pulse,
})

const MAX_CHAT = 30
const MAX_DB = 100
const MAX_DEBUG = 40
const push = <T>(list: T[], item: T, max: number) => [...list.slice(-(max - 1)), item]
const round1 = (v: number) => Math.round(v * 10) / 10

export const NODE_TH: Record<NodeType, string> = {
  btn: 'ปุ่มเรียก',
  temp: 'อุณหภูมิ',
  light: 'แสง',
  switch: 'เงื่อนไข',
  map: 'แปลงเป็น %',
  retry: 'ลองใหม่',
  led: 'ไฟ LED',
  buzz: 'เสียงเตือน',
  rgb: 'ไฟสี RGB',
  notify: 'แจ้งพยาบาล',
  db: 'บันทึก DB',
  debug: 'Debug',
}
export const NODE_ICON: Record<NodeType, string> = { btn: '🔘', temp: '🌡️', light: '☀️', switch: '🔀', map: '📐', retry: '🔁', led: '💡', buzz: '🔔', rgb: '🌈', notify: '💬', db: '🗄️', debug: '🐞' }
export const NODE_DESC: Record<NodeType, string> = {
  btn: 'เริ่มเมื่อกดปุ่มบนบอร์ด (เหตุการณ์ btn)',
  temp: 'เริ่มทุกครั้งที่บอร์ดรายงานอุณหภูมิ',
  light: 'เริ่มทุกครั้งที่บอร์ดรายงานค่าแสง',
  switch: 'ส่งต่อเมื่อค่ามากกว่า/น้อยกว่าเกณฑ์ (เฉพาะตอนเพิ่งเป็นจริง)',
  map: 'แปลงค่า 0–4095 เป็น 0–100 %',
  retry: 'ถ้าบริการล่ม เก็บข้อความเข้าคิว แล้วส่งใหม่เมื่อกลับมา',
  led: 'สลับไฟ LED บนบอร์ด เปิด↔ปิด',
  buzz: 'บัซเซอร์บนบอร์ดดัง 0.4 วินาที',
  rgb: 'แถบไฟ RGB บนบอร์ดเปลี่ยนสี',
  notify: 'ส่งข้อความเข้าแชทพยาบาล (บริการภายนอก)',
  db: 'เพิ่มแถวในฐานข้อมูล (บริการภายนอก)',
  debug: 'แสดงข้อความในแท็บ Debug',
}
export const nodeName = (t: NodeType) => `${NODE_ICON[t]} ${NODE_TH[t]}`
export const flowName = (f: Flow) => [f.trigger, ...f.steps.map((s) => s.type), ...f.outs.map((o) => o.type)].filter((x): x is NodeType => !!x).map((t) => NODE_ICON[t]).join(' ')

/** sensible switch defaults: just above the room temperature, or "darker than" for light */
function switchDefault(trigger: TriggerType | null): ProcNode {
  if (trigger === 'temp') return { type: 'switch', op: '>', value: round1((useDevice.getState().state.temp ?? 30) + 0.5) }
  if (trigger === 'light') return { type: 'switch', op: '<', value: 1500 }
  return { type: 'switch', op: '>', value: 0 }
}

// ---- runtime memory (not saved): switch edges, rate limits, commands waiting for the board ----
const mem: Mem = {}
let pendingLed: 0 | 1 | null = null
const pendingBuzz = new Set<number>()
/** a flow buzz command is on its way (set before send: the virtual board answers at once) */
let buzzWaiting = false
let testColor = '#ff0000'
let testSawOff = false
let testSawColor = false
let testTimers: Array<ReturnType<typeof setTimeout>> = []

export const useInt3 = create<Int3State>()(
  persist(
    (set, get) => {
      const log = (level: DebugLine['level'], text: string, flow?: string) => set((s) => ({ debug: push(s.debug, { id: nid(), at: Date.now(), level, text, flow }, MAX_DEBUG) }))
      return {
        ...fresh(),
        tap: (t) =>
          set((s) => {
            const d = s.draft
            if (isTrigger(t)) return { draft: { ...d, trigger: t, steps: d.steps.map((x) => (x.type === 'switch' && d.trigger !== t ? switchDefault(t) : x)) } }
            if (isProc(t)) return { draft: { ...d, steps: d.steps.some((x) => x.type === t) ? d.steps.filter((x) => x.type !== t) : [...d.steps, t === 'switch' ? switchDefault(d.trigger) : { type: t }] } }
            if (isOut(t)) return { draft: { ...d, outs: d.outs.some((x) => x.type === t) ? d.outs.filter((x) => x.type !== t) : [...d.outs, t === 'rgb' ? { type: t, color: '#ff0000' } : { type: t }] } }
            return s
          }),
        setSwitch: (op, value) => set((s) => ({ draft: { ...s.draft, steps: s.draft.steps.map((x) => (x.type === 'switch' ? { ...x, op, value } : x)) } })),
        setColor: (color) => set((s) => ({ draft: { ...s.draft, outs: s.draft.outs.map((o) => (o.type === 'rgb' ? { ...o, color } : o)) } })),
        clearDraft: () => set({ draft: emptyDraft() }),
        deploy: () => {
          const d = get().draft
          if (!d.trigger || d.outs.length === 0) return false
          set((s) => ({ flows: [...s.flows.filter((f) => f.id !== d.id), d], draft: emptyDraft() }))
          log('info', `🚀 Deploy แล้ว: ${flowName(d)}`)
          return true
        },
        edit: (id) =>
          set((s) => {
            const f = s.flows.find((x) => x.id === id)
            return f ? { draft: f, flows: s.flows.filter((x) => x.id !== id) } : s
          }),
        removeFlow: (id) => set((s) => ({ flows: s.flows.filter((f) => f.id !== id) })),
        upsert: (trigger, steps, outs) => {
          const s = get()
          const same = s.flows.find((f) => f.trigger === trigger && f.outs.some((o) => outs.some((x) => x.type === o.type)))
          if (!same) {
            const f: Flow = { id: newId(), trigger, steps, outs }
            set({ flows: [...s.flows, f] })
            log('info', `🚀 Deploy แล้ว: ${flowName(f)}`)
            return
          }
          const nextSteps = [...steps.filter((x) => !same.steps.some((y) => y.type === x.type)), ...same.steps]
          const nextOuts = [...same.outs.map((o) => outs.find((x) => x.type === o.type && x.color) ?? o), ...outs.filter((x) => !same.outs.some((y) => y.type === x.type))]
          const f: Flow = { ...same, steps: nextSteps, outs: nextOuts }
          set({ flows: s.flows.map((x) => (x.id === same.id ? f : x)) })
          log('info', `🚀 Deploy แล้ว: ${flowName(f)}`)
        },
        setApiDown: (down) => {
          const s = get()
          if (s.apiDown === down) return
          if (down) {
            set({ apiDown: true, latch: { ...s.latch, down: true } })
            log('warn', '⛔ API ล่ม: แชทและฐานข้อมูลตอบ 503')
            return
          }
          const { delivered } = flushQueue(s.queue, false)
          let { chat, db, stats } = s
          for (const q of delivered) {
            if (q.type === 'notify') {
              chat = push(chat, { id: nid(), at: Date.now(), text: notifyText(q.topic, q.payload), late: true }, MAX_CHAT)
              stats = { ...stats, notify: stats.notify + 1 }
            } else {
              db = push(db, { id: nid(), at: q.at, topic: q.topic, payload: q.payload, late: true }, MAX_DB)
              stats = { ...stats, db: stats.db + 1 }
            }
          }
          set({ apiDown: false, queue: [], chat, db, stats, latch: delivered.length ? { ...s.latch, recovered: true } : s.latch, pulse: delivered.length ? { at: Date.now(), kind: 'ok', svc: true } : s.pulse })
          log('info', delivered.length ? `✅ API กลับมาแล้ว ส่งข้อความที่ค้างในคิว ${delivered.length} รายการ` : '✅ API กลับมาแล้ว')
        },
        clearDebug: () => set({ debug: [] }),
        runTest: () => {
          if (get().test === 'running') return
          const f = findFlow(get().flows, 'btn', [], ['rgb', 'buzz', 'notify', 'db'])
          if (!f) {
            set({ test: 'fail', testStep: 0, testNotes: ['ยังไม่มี Flow เรียกพยาบาล: ปุ่ม → ไฟสี + เสียง + แจ้งพยาบาล + บันทึก DB'] })
            return
          }
          testColor = f.outs.find((o) => o.type === 'rgb')?.color ?? '#ff0000'
          testSawOff = false
          testSawColor = false
          const base = { ...get().stats }
          get().setApiDown(false)
          set({ test: 'running', testStep: 0, testNotes: [] })
          // start dark, so the colour must come from the flow
          useDevice.getState().send({ t: 'c', rgb: '#000000' })
          const at = (ms: number, fn: () => void) => testTimers.push(setTimeout(fn, ms))
          at(400, () => {
            set({ testStep: 1 })
            pressButton()
          })
          at(1900, () => {
            set({ testStep: 2 })
            get().setApiDown(true)
            pressButton()
          })
          at(3400, () => {
            set({ testStep: 3 })
            get().setApiDown(false)
            pressButton()
          })
          at(5200, () => {
            testTimers = []
            const s = get()
            // each check: [passed?, what to tell the student when it did not]
            const checks: Array<[boolean, string]> = [
              [s.stats.lost === base.lost, 'มีข้อความหายตอน API ล่ม: ใส่โหนด 🔁 ลองใหม่ ในทุก Flow ที่ส่งไปบริการภายนอก'],
              [s.stats.notify - base.notify >= 3, 'พยาบาลได้รับแจ้งไม่ครบ 3 ครั้ง'],
              [s.stats.db - base.db >= 3, 'ฐานข้อมูลบันทึกไม่ครบ 3 แถว'],
              [s.queue.length === 0, 'ยังมีข้อความค้างในคิว'],
              [testSawColor, 'บอร์ดยังไม่รายงานว่าไฟ RGB เปลี่ยนสี'],
            ]
            const notes = checks.filter(([ok]) => !ok).map(([, why]) => why)
            set({ test: notes.length ? 'fail' : 'pass', testStep: 0, testNotes: notes })
          })
        },
        reset: () => {
          testTimers.forEach(clearTimeout)
          testTimers = []
          for (const k of Object.keys(mem)) delete mem[k]
          pendingLed = null
          pendingBuzz.clear()
          buzzWaiting = false
          set(fresh())
        },
      }
    },
    {
      name: 'silab-int3-lab',
      partialize: ({ draft, flows, apiDown, chat, db, queue, debug, stats, latch, test, testNotes }) => ({ draft, flows, apiDown, chat, db, queue, debug, stats, latch, test: test === 'running' ? ('idle' as TestState) : test, testNotes }),
    },
  ),
)

/** Press the call button: the virtual board's own button, or a stand-in event when a real board is attached. */
export function pressButton() {
  const d = useDevice.getState()
  d.press(true)
  setTimeout(() => useDevice.getState().press(false), 180)
  if (!(d.mode === 'virtual' && d.status === 'online')) fire({ t: 'e', ev: 'btn', v: 1 })
}

/** Run every deployed flow on one board message and carry out what they ask for. */
export function fire(m: DeviceMsg) {
  const lab = useInt3.getState()
  if (lab.flows.length === 0) return
  const dev = useDevice.getState()
  const now = Date.now()
  let { chat, db, queue, debug, stats, latch, pulse } = lab
  let ledTarget: 0 | 1 | null = null
  // board commands go out after the store update: the virtual board answers inside send(),
  // and that answer re-enters this file (confirm/fire) and must see the new state
  const cmds: Command[] = []
  const line = (level: DebugLine['level'], text: string, flow?: string) => (debug = push(debug, { id: nid(), at: now, level, text, flow }, MAX_DEBUG))
  for (const f of lab.flows) {
    const r = runFlow(f, m, { apiDown: lab.apiDown, now, mem })
    if (!r || !r.passed) continue
    const name = flowName(f)
    line(f.outs.some((o) => o.type === 'debug') ? 'debug' : 'msg', msgJson(r.msg), name)
    let lost = false
    let queued = false
    for (const e of r.effects) {
      if (e.type === 'led') {
        if (ledTarget === null) {
          ledTarget = dev.state.led ? 0 : 1
          cmds.push({ t: 'c', led: ledTarget })
        }
      } else if (e.type === 'buzz') cmds.push({ t: 'c', buzz: 1200, ms: 400 })
      else if (e.type === 'rgb') cmds.push({ t: 'c', rgb: e.color })
      else if (e.type === 'debug') {
        if (r.mapped) latch = latch.mapped ? latch : { ...latch, mapped: true }
      } else if (isService(e.type)) {
        const svc = e.type === 'notify' ? 'แชทพยาบาล' : 'ฐานข้อมูล'
        if (e.status === 'sent') {
          if (e.type === 'notify') {
            chat = push(chat, { id: nid(), at: now, text: notifyText(e.topic, e.payload) }, MAX_CHAT)
            stats = { ...stats, notify: stats.notify + 1 }
          } else {
            db = push(db, { id: nid(), at: now, topic: e.topic, payload: e.payload }, MAX_DB)
            stats = { ...stats, db: stats.db + 1 }
          }
        } else if (e.status === 'queued') {
          queued = true
          queue = [...queue, { type: e.type as 'notify' | 'db', topic: e.topic, payload: e.payload, at: now }]
          latch = latch.queued ? latch : { ...latch, queued: true }
          line('warn', `⏳ ${svc} ล่ม (503) เก็บเข้าคิวไว้ส่งใหม่`, name)
        } else {
          lost = true
          stats = { ...stats, lost: stats.lost + 1 }
          latch = latch.lost ? latch : { ...latch, lost: true }
          line('error', `❌ ${svc} ล่ม (503) ข้อความหาย!`, name)
        }
      }
    }
    const svc = r.effects.some((e) => isService(e.type))
    pulse = { at: now, kind: lost ? 'lost' : queued ? 'queued' : 'ok', svc }
  }
  // every flow that ran wrote a debug line; nothing ran = nothing to update (no re-render on each report)
  if (debug !== lab.debug) useInt3.setState({ chat, db, queue, debug, stats, latch, pulse })
  for (const c of cmds) {
    if (c.led !== undefined) pendingLed = c.led
    if (c.buzz) buzzWaiting = true
    const id = dev.send(c)
    if (c.buzz && buzzWaiting) pendingBuzz.add(id)
  }
}

/** Confirmations come from what the board reports, never from what was sent. */
function confirm(m: DeviceMsg) {
  const s = useInt3.getState()
  let latch = s.latch
  if (m.t === 's') {
    if (pendingLed !== null && m.led === pendingLed) {
      pendingLed = null
      latch = { ...latch, led: true }
    }
    if (buzzWaiting && typeof m.buzz === 'number' && m.buzz > 0) {
      pendingBuzz.clear()
      buzzWaiting = false
      latch = { ...latch, buzz: true }
    }
    if (s.test === 'running' && typeof m.rgb === 'string') {
      if (m.rgb === '#000000') testSawOff = true
      else if (testSawOff && m.rgb === testColor) testSawColor = true
    }
    if (s.test === 'pass' && m.rgb === '#000000' && !latch.cleared) latch = { ...latch, cleared: true }
  }
  if (m.t === 'ack' && m.ok && m.id !== undefined && pendingBuzz.has(m.id)) {
    pendingBuzz.clear()
    buzzWaiting = false
    latch = { ...latch, buzz: true }
  }
  if (latch !== s.latch) useInt3.setState({ latch })
}

/** The flow runtime: every accepted board message goes through the deployed flows. */
export function useInt3Runtime() {
  useEffect(() => onDeviceMessage(handleMessage), [])
}
export function handleMessage(m: DeviceMsg) {
  confirm(m)
  fire(m)
}

onS3Reset('int3', () => useInt3.getState().reset())
