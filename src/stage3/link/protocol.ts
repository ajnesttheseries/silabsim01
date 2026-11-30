/**
 * The "SI Lab kit" protocol, shared by the real ESP32 firmware (firmware/silab-esp32),
 * the in-browser virtual board, Web Serial (USB) and MQTT (cloud).
 * One JSON object per line. Device -> web:
 *   {"t":"h","fw":"silab-esp32 1.0","id":"A1B2C3","caps":["dht","ldr",...]}            hello
 *   {"t":"s","seq":12,"temp":28.4,"hum":61,"light":2310,"pot":1800,"btn":0,"led":1,...} state
 *   {"t":"e","seq":13,"ev":"btn","v":1}                                                  event
 *   {"t":"ack","id":5,"ok":true}                                                         command result
 * Web -> device:
 *   {"t":"c","id":5,"led":1,"relay":0,"servo":90,"rgb":"#ff0000","buzz":880,"ms":200}
 *   {"t":"cfg","id":6,"every":1000,"key":"<hex>","room":"ABC123","wifi":"ssid","pass":"…","broker":"broker.hivemq.com"}
 * Signing (Platform security lab): a signed line is `<json without sig>` with
 * `,"sig":"<first 16 hex of HMAC-SHA256(key, json without sig)>"` inserted before the last "}".
 */

export type Cap = 'dht' | 'ldr' | 'pot' | 'btn' | 'led' | 'relay' | 'servo' | 'buzz' | 'rgb'
export const ALL_CAPS: Cap[] = ['dht', 'ldr', 'pot', 'btn', 'led', 'relay', 'servo', 'buzz', 'rgb']

export interface KitState {
  /** °C, null when the DHT22 is missing or failed to read */
  temp: number | null
  /** %RH */
  hum: number | null
  /** LDR, raw 12-bit ADC 0–4095 (higher = brighter in our wiring) */
  light: number
  /** potentiometer, raw 12-bit ADC 0–4095 */
  pot: number
  btn: 0 | 1
  led: 0 | 1
  relay: 0 | 1
  /** servo angle actually reached, 0–180° */
  servo: number
  /** WS2812 strip colour */
  rgb: string
  /** buzzer tone now (Hz, 0 = silent) */
  buzz: number
  /** ms since boot */
  up: number
  seq: number
  rssi?: number
}

export const DEFAULT_STATE: KitState = { temp: null, hum: null, light: 0, pot: 0, btn: 0, led: 0, relay: 0, servo: 90, rgb: '#000000', buzz: 0, up: 0, seq: 0 }

export interface Hello {
  t: 'h'
  fw: string
  id: string
  caps: Cap[]
}
export type StateMsg = { t: 's' } & Partial<KitState> & { sig?: string }
export interface EventMsg {
  t: 'e'
  /** btn = push button changed; off = the board dropped off the cloud (MQTT Last Will) */
  ev: 'btn' | 'off'
  v: 0 | 1
  seq?: number
  sig?: string
}
export interface AckMsg {
  t: 'ack'
  id?: number
  ok: boolean
  err?: string
}
export type DeviceMsg = Hello | StateMsg | EventMsg | AckMsg

export interface Command {
  t: 'c'
  id?: number
  led?: 0 | 1
  relay?: 0 | 1
  servo?: number
  rgb?: string
  buzz?: number
  /** buzzer duration */
  ms?: number
}
export interface ConfigCmd {
  t: 'cfg'
  id?: number
  /** state report interval, ms */
  every?: number
  /** device key for signed messages (hex); "" turns signing off */
  key?: string
  room?: string
  /** Wi-Fi and broker for cloud mode, sent once over USB and kept by the board */
  wifi?: string
  pass?: string
  /** MQTT broker host for the board (plain TCP 1883) */
  broker?: string
  /** board-side backup rule: switch the fan on by itself above this °C, even with no cloud (0 = off) */
  fb?: number
}
export type WebMsg = Command | ConfigCmd

const TYPES = new Set(['h', 's', 'e', 'ack'])

/** Parse one line from a device; anything that is not a known message is ignored (null). */
export function parseLine(line: string): DeviceMsg | null {
  const s = line.trim()
  if (!s.startsWith('{') || !s.endsWith('}')) return null
  try {
    const m = JSON.parse(s) as { t?: unknown }
    if (typeof m !== 'object' || m === null || typeof m.t !== 'string' || !TYPES.has(m.t)) return null
    return m as DeviceMsg
  } catch {
    return null
  }
}

/** Parse one line sent by the web (what the firmware and the virtual board accept). */
export function parseWebLine(line: string): WebMsg | null {
  try {
    const m = JSON.parse(line.trim()) as { t?: unknown }
    if (typeof m !== 'object' || m === null || (m.t !== 'c' && m.t !== 'cfg')) return null
    return m as WebMsg
  } catch {
    return null
  }
}

export const encode = (m: WebMsg) => JSON.stringify(m) + '\n'

export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
export const isHexColor = (s: unknown): s is string => typeof s === 'string' && /^#[0-9a-fA-F]{6}$/.test(s)

/** Make a command safe before it leaves the browser (the firmware clamps again). */
export function sanitize(c: Command): Command {
  const out: Command = { t: 'c' }
  if (c.id !== undefined) out.id = c.id
  if (c.led !== undefined) out.led = c.led ? 1 : 0
  if (c.relay !== undefined) out.relay = c.relay ? 1 : 0
  if (c.servo !== undefined && Number.isFinite(c.servo)) out.servo = Math.round(clamp(c.servo, 0, 180))
  if (c.rgb !== undefined && isHexColor(c.rgb)) out.rgb = c.rgb.toLowerCase()
  if (c.buzz !== undefined && Number.isFinite(c.buzz)) out.buzz = Math.round(clamp(c.buzz, 0, 5000))
  if (c.ms !== undefined && Number.isFinite(c.ms)) out.ms = Math.round(clamp(c.ms, 0, 5000))
  return out
}

/** Apply the fields a state message carries onto the last known state. */
export function mergeState(prev: KitState, m: StateMsg): KitState {
  const next = { ...prev }
  for (const k of Object.keys(DEFAULT_STATE) as Array<keyof KitState>) {
    const v = m[k]
    if (v !== undefined) (next as Record<string, unknown>)[k] = v
  }
  if (m.rssi !== undefined) next.rssi = m.rssi
  return next
}

/** LDR raw ADC -> rough lux, for display only (our divider: brighter = higher reading). */
export function adcToLux(adc: number) {
  const v = clamp(adc, 1, 4094) / 4095
  return Math.round(Math.pow(v / (1 - v), 1.4) * 400)
}
/** potentiometer raw ADC -> 0–100 % */
export const adcToPct = (adc: number) => Math.round((clamp(adc, 0, 4095) / 4095) * 100)

// ---- signing ----
const SIG_RE = /,"sig":"([0-9a-f]{16})"\}$/

/** Split a raw line into the signed payload and its signature (null when unsigned). */
export function splitSig(line: string): { payload: string; sig: string | null } {
  const s = line.trim()
  const m = s.match(SIG_RE)
  if (!m) return { payload: s, sig: null }
  return { payload: s.slice(0, s.length - m[0].length) + '}', sig: m[1] }
}

const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('')
const keyBytes = (k: string) => new Uint8Array((k.match(/[0-9a-f]{2}/gi) ?? []).map((h) => parseInt(h, 16)))

/** First 16 hex chars of HMAC-SHA256(key, payload) — the same as the firmware computes. */
export async function hmac16(keyHex: string, payload: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', keyBytes(keyHex), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payload))
  return hex(sig).slice(0, 16)
}

export async function signLine(keyHex: string, json: string): Promise<string> {
  const sig = await hmac16(keyHex, json)
  return json.slice(0, -1) + `,"sig":"${sig}"}`
}

export async function verifyLine(keyHex: string, line: string): Promise<'ok' | 'bad' | 'unsigned'> {
  const { payload, sig } = splitSig(line)
  if (!sig) return 'unsigned'
  return (await hmac16(keyHex, payload)) === sig ? 'ok' : 'bad'
}

/** A random device key (16 bytes, hex) */
export function newKey() {
  const b = new Uint8Array(16)
  crypto.getRandomValues(b)
  return hex(b.buffer)
}

/** Room code for cloud mode: 6 easy-to-read characters (no 0/O/1/I). */
export function newRoom() {
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const b = new Uint8Array(6)
  crypto.getRandomValues(b)
  return [...b].map((x) => A[x % A.length]).join('')
}
export const topicUp = (room: string) => `silab/${room}/up`
export const topicDown = (room: string) => `silab/${room}/down`
