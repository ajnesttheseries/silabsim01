/**
 * The Integrator lab's flow engine (Node-RED style, no React, unit-tested).
 * A flow is a straight chain: one trigger -> processing nodes -> one or more outputs.
 * runFlow() turns one message from the board into the effects the flow asks for.
 */
import { adcToPct, type DeviceMsg } from '../../link/protocol'

export type TriggerType = 'btn' | 'temp' | 'light'
export type ProcType = 'switch' | 'map' | 'retry'
export type OutType = 'led' | 'buzz' | 'rgb' | 'notify' | 'db' | 'debug'
export type NodeType = TriggerType | ProcType | OutType

export const TRIGGERS: TriggerType[] = ['btn', 'temp', 'light']
export const PROCS: ProcType[] = ['switch', 'map', 'retry']
export const OUTS: OutType[] = ['led', 'buzz', 'rgb', 'notify', 'db', 'debug']
export const isTrigger = (t: NodeType): t is TriggerType => (TRIGGERS as string[]).includes(t)
export const isProc = (t: NodeType): t is ProcType => (PROCS as string[]).includes(t)
export const isOut = (t: NodeType): t is OutType => (OUTS as string[]).includes(t)
/** outputs that call an outside service (they can fail when the service is down) */
export const isService = (t: OutType) => t === 'notify' || t === 'db'

export interface ProcNode {
  type: ProcType
  /** switch only */
  op?: '>' | '<'
  value?: number
}
export interface OutNode {
  type: OutType
  /** rgb only */
  color?: string
}
export interface Flow {
  id: string
  trigger: TriggerType | null
  steps: ProcNode[]
  outs: OutNode[]
}

/** Node-RED's msg object: a topic and a payload */
export interface Msg {
  topic: string
  payload: number
}

export const TOPIC: Record<TriggerType, string> = { btn: 'ward/bed1/call', temp: 'ward/room/temp', light: 'ward/room/light' }

/** sensor triggers fire at most once per this many ms (like a rate-limit node), so the log stays readable */
export const SENSOR_GAP = 2000

export type Delivery = 'done' | 'sent' | 'queued' | 'lost'
export interface Effect {
  type: OutType
  payload: number
  topic: string
  /** done = board/debug; sent = service accepted; queued = held by retry; lost = service failed, no retry */
  status: Delivery
  color?: string
}
export interface RunResult {
  /** false when a switch stopped the message */
  passed: boolean
  /** the message as it left the last processing node */
  msg: Msg
  effects: Effect[]
  /** index of the step that stopped it */
  stoppedAt?: number
  /** the message went through a map node */
  mapped: boolean
}

/** Per-flow memory between runs: switch edges and sensor rate limits. */
export type Mem = Record<string, number | boolean>

export interface RunCtx {
  apiDown: boolean
  now: number
  mem: Mem
}

export const validFlow = (f: Pick<Flow, 'trigger' | 'outs'>) => f.trigger !== null && f.outs.length > 0
export const hasRetry = (f: Flow) => f.steps.some((s) => s.type === 'retry')

/** The message a trigger makes from a board message, or null when this trigger does not care. */
export function triggerMsg(t: TriggerType, m: DeviceMsg): Msg | null {
  if (t === 'btn') return m.t === 'e' && m.ev === 'btn' && m.v === 1 ? { topic: TOPIC.btn, payload: 1 } : null
  if (m.t !== 's') return null
  if (t === 'temp') return typeof m.temp === 'number' ? { topic: TOPIC.temp, payload: m.temp } : null
  return typeof m.light === 'number' ? { topic: TOPIC.light, payload: m.light } : null
}

/**
 * Run one flow on one board message. Returns null when the trigger does not match
 * (or a sensor trigger is inside its rate limit).
 * - switch passes only when its condition has just become true (edge), so a hot room does not buzz forever
 * - map converts a 0–4095 reading to 0–100 %
 * - retry catches failed service calls: they are queued instead of lost
 */
export function runFlow(f: Flow, m: DeviceMsg, ctx: RunCtx): RunResult | null {
  if (!f.trigger) return null
  const first = triggerMsg(f.trigger, m)
  if (!first) return null
  if (f.trigger !== 'btn') {
    const k = `${f.id}:gap`
    const last = ctx.mem[k]
    if (typeof last === 'number' && ctx.now - last < SENSOR_GAP) return null
    ctx.mem[k] = ctx.now
  }
  let msg: Msg = { ...first }
  let mapped = false
  for (let i = 0; i < f.steps.length; i++) {
    const s = f.steps[i]
    if (s.type === 'switch') {
      const v = s.value ?? 0
      const met = s.op === '<' ? msg.payload < v : msg.payload > v
      const k = `${f.id}:sw${i}`
      const was = ctx.mem[k] === true
      ctx.mem[k] = met
      if (!met || was) return { passed: false, msg, effects: [], stoppedAt: i, mapped }
    } else if (s.type === 'map') {
      msg = { ...msg, payload: adcToPct(msg.payload) }
      mapped = true
    }
  }
  const retry = hasRetry(f)
  const effects: Effect[] = f.outs.map((o) => {
    const status: Delivery = !isService(o.type) ? 'done' : !ctx.apiDown ? 'sent' : retry ? 'queued' : 'lost'
    const e: Effect = { type: o.type, payload: msg.payload, topic: msg.topic, status }
    if (o.type === 'rgb') e.color = o.color ?? '#ff0000'
    return e
  })
  return { passed: true, msg, effects, mapped }
}

export interface QueueItem {
  type: 'notify' | 'db'
  topic: string
  payload: number
  at: number
}

/** When the service comes back, everything queued is delivered in order; while down, nothing moves. */
export function flushQueue(queue: QueueItem[], apiDown: boolean): { delivered: QueueItem[]; left: QueueItem[] } {
  return apiDown ? { delivered: [], left: queue } : { delivered: queue, left: [] }
}

/** msg.payload-style JSON, as in Node-RED's debug sidebar */
export const msgJson = (msg: Msg) => JSON.stringify({ topic: msg.topic, payload: msg.payload })

/** The chat text the nurse sees for a message */
export function notifyText(topic: string, payload: number) {
  if (topic === TOPIC.btn) return '🔔 เตียง 1 กดเรียกพยาบาล'
  if (topic === TOPIC.temp) return `🌡️ อุณหภูมิห้อง ${payload} °C`
  return `☀️ แสงในห้อง ${payload}`
}

/** Is there a deployed flow with this trigger, these steps (in any order) and at least these outputs? */
export function findFlow(flows: Flow[], trigger: TriggerType, steps: ProcType[], outs: OutType[]) {
  return flows.find((f) => f.trigger === trigger && steps.every((s) => f.steps.some((x) => x.type === s)) && outs.every((o) => f.outs.some((x) => x.type === o)))
}
