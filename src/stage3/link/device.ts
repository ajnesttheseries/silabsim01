/**
 * The connection to the SI Lab kit, shared by every Stage 3 lab.
 * Three ways in, one pipeline: virtual board (default), USB (Web Serial) or cloud (MQTT over WebSocket).
 * Every incoming line goes through parse -> optional security gate -> state, so a real board,
 * the virtual one and a simulated attacker are handled exactly the same way.
 */
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { DEFAULT_STATE, encode, mergeState, newRoom, parseLine, sanitize, topicDown, topicUp, type Command, type ConfigCmd, type DeviceMsg, type Hello, type KitState } from './protocol'
import { DEFAULT_ENV, VirtualBoard, type VirtualEnv } from './virtual'

export type LinkMode = 'virtual' | 'usb' | 'cloud'
export type LinkStatus = 'off' | 'connecting' | 'online' | 'error'
export type Source = 'device' | 'attacker'
export interface Sample {
  t: number
  temp: number | null
  hum: number | null
  light: number
  pot: number
  servo: number
}
export interface LogLine {
  at: number
  dir: 'in' | 'out' | 'sys' | 'blocked'
  text: string
}

export const PUBLIC_BROKERS = [
  { url: 'wss://broker.hivemq.com:8884/mqtt', th: 'HiveMQ (สาธารณะ ฟรี)' },
  { url: 'wss://broker.emqx.io:8084/mqtt', th: 'EMQX (สาธารณะ ฟรี)' },
  { url: 'wss://test.mosquitto.org:8081', th: 'Mosquitto test (สาธารณะ ฟรี)' },
]

interface DeviceStore {
  mode: LinkMode
  status: LinkStatus
  error: string | null
  hello: Hello | null
  state: KitState
  /** when the last state/event arrived (ms) */
  lastAt: number
  history: Sample[]
  log: LogLine[]
  /** round trip of the last acknowledged command, ms */
  latency: number | null
  /** commands sent / acknowledged (for "the real board confirmed it" checks) */
  sent: number
  acked: number
  blocked: number
  room: string
  broker: string
  env: VirtualEnv
  connect(mode: LinkMode): Promise<void>
  disconnect(): void
  send(c: Command): number
  config(c: ConfigCmd): void
  setEnv(e: Partial<VirtualEnv>): void
  /** the push button: the virtual one, or a stand-in when no real board is attached */
  press(down: boolean): void
  setRoom(r: string): void
  setBroker(b: string): void
  clearLog(): void
}

type Gate = (raw: string, m: DeviceMsg, src: Source) => Promise<boolean> | boolean
type Listener = (m: DeviceMsg, raw: string, src: Source) => void
const listeners = new Set<Listener>()
let gate: Gate | null = null
/** Labs listen to every accepted message (flows, security console…). */
export function onDeviceMessage(fn: Listener) {
  listeners.add(fn)
  return () => void listeners.delete(fn)
}
/** The Platform lab's security checks: return false to reject a message before it is used. */
export function setGate(g: Gate | null) {
  gate = g
}

let injector: (raw: string) => void = () => {}
/** Feed a line into the pipeline as if it came from the network, marked as the attacker (Platform security lab). */
export function injectAttack(raw: string) {
  injector(raw)
}

let board: VirtualBoard | null = null
let port: SerialPort | null = null
let reader: ReadableStreamDefaultReader<string> | null = null
let writer: WritableStreamDefaultWriter<string> | null = null
let readPipe: Promise<void> | null = null
let writePipe: Promise<void> | null = null
/** a USB port can only be closed after both pipes let go of it; a reconnect waits for that */
let closing: Promise<void> = Promise.resolve()
let client: import('mqtt').MqttClient | null = null
let nextId = 1
const sentAt = new Map<number, number>()

const MAX_LOG = 80
const MAX_HIST = 240
const short = (s: string) => (s.length > 140 ? s.slice(0, 137) + '…' : s)

export const useDevice = create<DeviceStore>()(
  persist(
    (set, get) => {
      const log = (dir: LogLine['dir'], text: string) => set((s) => ({ log: [...s.log.slice(-(MAX_LOG - 1)), { at: Date.now(), dir, text: short(text) }] }))

      /** every line from any source comes through here */
      const handle = async (raw: string, src: Source) => {
        const m = parseLine(raw)
        if (!m) return
        if (gate && !(await gate(raw, m, src))) {
          set((s) => ({ blocked: s.blocked + 1 }))
          log('blocked', raw)
          return
        }
        if (m.t !== 's') log('in', raw)
        if (m.t === 'h') set({ hello: m })
        else if (m.t === 's') {
          const state = mergeState(get().state, m)
          const sample: Sample = { t: Date.now(), temp: state.temp, hum: state.hum, light: state.light, pot: state.pot, servo: state.servo }
          set((s) => ({ state, lastAt: Date.now(), history: [...s.history.slice(-(MAX_HIST - 1)), sample] }))
        } else if (m.t === 'e' && m.ev === 'off') {
          log('sys', 'บอร์ดหลุดจากคลาวด์ (Last Will)')
          set({ lastAt: 0 })
        } else if (m.t === 'e') set((s) => ({ state: { ...s.state, btn: m.v, seq: m.seq ?? s.state.seq }, lastAt: Date.now() }))
        else if (m.t === 'ack') {
          const at = m.id !== undefined ? sentAt.get(m.id) : undefined
          if (m.id !== undefined) sentAt.delete(m.id)
          set((s) => ({ acked: s.acked + (m.ok ? 1 : 0), latency: at ? Date.now() - at : s.latency }))
        }
        listeners.forEach((fn) => fn(m, raw, src))
      }
      /** a simulated attacker's line enters the same pipeline (Platform lab) */
      injector = (raw: string) => void handle(raw, 'attacker')

      const write = (line: string) => {
        const mode = get().mode
        if (mode === 'virtual') board?.receive(line)
        else if (mode === 'usb') void writer?.write(line).catch((e: unknown) => log('sys', `USB: ${String(e)}`))
        else if (mode === 'cloud') client?.publish(topicDown(get().room), line.trim(), { qos: 1 })
        log('out', line.trim())
      }

      const lines = (onLine: (l: string) => void) => {
        let buf = ''
        return (chunk: string) => {
          buf += chunk
          let i: number
          while ((i = buf.indexOf('\n')) >= 0) {
            const l = buf.slice(0, i).replace(/\r$/, '')
            buf = buf.slice(i + 1)
            if (l) onLine(l)
          }
          if (buf.length > 4096) buf = ''
        }
      }

      return {
        mode: 'virtual',
        status: 'off',
        error: null,
        hello: null,
        state: { ...DEFAULT_STATE },
        lastAt: 0,
        history: [],
        log: [],
        latency: null,
        sent: 0,
        acked: 0,
        blocked: 0,
        room: newRoom(),
        broker: PUBLIC_BROKERS[0].url,
        env: { ...DEFAULT_ENV },

        async connect(mode) {
          get().disconnect()
          set({ mode, status: 'connecting', error: null, hello: null, state: { ...DEFAULT_STATE }, history: [], lastAt: 0, latency: null })
          try {
            if (mode === 'virtual') {
              board = new VirtualBoard()
              board.env = { ...get().env }
              board.start((l) => void handle(l, 'device'))
              set({ status: 'online' })
              log('sys', 'เชื่อมต่อบอร์ดจำลองแล้ว')
            } else if (mode === 'usb') {
              if (!('serial' in navigator)) throw new Error('เบราว์เซอร์นี้ไม่รองรับ USB (Web Serial) ใช้ Chrome หรือ Edge บนคอมพิวเตอร์')
              const picked = await navigator.serial.requestPort()
              await closing
              await picked.open({ baudRate: 115200 })
              port = picked
              const enc = new TextEncoderStream()
              writePipe = enc.readable.pipeTo(picked.writable!).catch(() => undefined)
              writer = enc.writable.getWriter()
              const dec = new TextDecoderStream()
              readPipe = picked.readable!.pipeTo(dec.writable as WritableStream<Uint8Array>).catch(() => undefined)
              const rd = dec.readable.getReader()
              reader = rd
              set({ status: 'online' })
              log('sys', 'เปิดพอร์ต USB แล้ว (115200) รอบอร์ดส่งข้อมูล…')
              const feed = lines((l) => void handle(l, 'device'))
              void (async () => {
                try {
                  for (;;) {
                    const { value, done } = await rd.read()
                    if (done) break
                    if (value) feed(value)
                  }
                } catch (e) {
                  // only a cable pulled out while still connected is an error
                  if (reader === rd && get().mode === 'usb') set({ status: 'error', error: `USB หลุด: ${String(e)}` })
                }
              })()
              // ask the board to say hello and report now
              setTimeout(() => get().config({ t: 'cfg', every: 500 }), 400)
            } else {
              const { default: mqtt } = await import('mqtt')
              const room = get().room
              client = mqtt.connect(get().broker, { clientId: `silab-web-${Math.random().toString(16).slice(2, 10)}`, clean: true, connectTimeout: 8000, reconnectPeriod: 3000 })
              client.on('connect', () => {
                set({ status: 'online', error: null })
                client?.subscribe(topicUp(room), { qos: 1 })
                log('sys', `เชื่อมคลาวด์แล้ว ห้อง ${room} · รอบอร์ดส่งข้อมูล…`)
                get().config({ t: 'cfg', every: 1000 })
              })
              client.on('reconnect', () => set({ status: 'connecting' }))
              client.on('error', (e) => set({ status: 'error', error: `คลาวด์: ${e.message}` }))
              client.on('message', (_t, payload) => void handle(payload.toString(), 'device'))
            }
          } catch (e) {
            set({ status: 'error', error: e instanceof Error ? e.message : String(e) })
          }
        },

        disconnect() {
          board?.stop()
          board = null
          const [p, r, w, rp, wp] = [port, reader, writer, readPipe, writePipe]
          port = null
          reader = null
          writer = null
          readPipe = null
          writePipe = null
          // release both pipes first: closing a port whose streams are still locked fails and leaves it open
          if (p)
            closing = (async () => {
              await r?.cancel().catch(() => undefined)
              await rp
              await w?.close().catch(() => undefined)
              await wp
              await p.close().catch(() => undefined)
            })()
          client?.end(true)
          client = null
          set({ status: 'off' })
        },

        send(c) {
          const id = nextId++
          sentAt.set(id, Date.now())
          set((s) => ({ sent: s.sent + 1 }))
          write(encode({ ...sanitize(c), id }))
          return id
        },
        config(c) {
          write(encode({ ...c, id: nextId++ }))
        },
        setEnv(e) {
          const env = { ...get().env, ...e }
          set({ env })
          if (board) board.env = env
        },
        press(down) {
          if (get().mode === 'virtual') board?.press(down)
          else set((s) => ({ state: { ...s.state, btn: down ? 1 : 0 } }))
        },
        setRoom: (room) => set({ room: room.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12) }),
        setBroker: (broker) => set({ broker }),
        clearLog: () => set({ log: [], blocked: 0 }),
      }
    },
    { name: 'silab-device', partialize: (s) => ({ room: s.room, broker: s.broker }) },
  ),
)

/** the board counts as "live" when it reported within the last few seconds */
export const isLive = (lastAt: number, now = Date.now()) => lastAt > 0 && now - lastAt < 4000
