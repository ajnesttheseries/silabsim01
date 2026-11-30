/**
 * A virtual SI Lab kit: behaves like the real ESP32 firmware (same lines in, same lines out),
 * with simple physics so the labs work with no hardware at all.
 */
import { ALL_CAPS, clamp, DEFAULT_STATE, isHexColor, parseWebLine, signLine, type KitState } from './protocol'

export interface VirtualEnv {
  /** sunlight through the window, 0–1 */
  sun: number
  /** outside heat, °C above a normal 29 °C day */
  heat: number
  /** the knob, 0–4095 */
  pot: number
}

export const DEFAULT_ENV: VirtualEnv = { sun: 0.5, heat: 3, pot: 2048 }

const SERVO_SPEED = 240 // °/s, about an SG90 at 5 V
const lum = (hex: string) => {
  if (!isHexColor(hex)) return 0
  const n = parseInt(hex.slice(1), 16)
  return (((n >> 16) & 255) + ((n >> 8) & 255) + (n & 255)) / 765
}

export class VirtualBoard {
  state: KitState = { ...DEFAULT_STATE, temp: 31, hum: 58, light: 1800, pot: DEFAULT_ENV.pot, up: 0 }
  env: VirtualEnv = { ...DEFAULT_ENV }
  every = 500
  key = ''
  /** board-side backup rule (°C, 0 = off) */
  fbTemp = 0
  private servoTarget = 90
  private tempExact = 31
  private buzzUntil = 0
  private sinceReport = 0
  private timer: ReturnType<typeof setInterval> | null = null
  private out: (line: string) => void = () => {}
  /** fixed noise source makes tests repeatable */
  constructor(private rand: () => number = Math.random) {}

  readonly id = 'VIRTUAL'

  start(out: (line: string) => void) {
    this.out = out
    this.emit({ t: 'h', fw: 'silab-virtual 1.0', id: this.id, caps: ALL_CAPS })
    this.report()
    this.timer = setInterval(() => this.tick(100), 100)
  }
  stop() {
    if (this.timer) clearInterval(this.timer)
    this.timer = null
  }

  /** one physics step; also sends a state report every `every` ms */
  tick(dt: number) {
    const s = this.state
    const sec = dt / 1000
    s.up += dt
    // temperature: towards a target that depends on outside heat, the fan and the vent
    const vent = clamp(s.servo / 180, 0, 1)
    const target = 29 + this.env.heat + this.env.sun * 2 - (s.relay ? 4.5 : 0) - vent * 1.5
    // keep full precision inside; only the report is rounded (rounding every step would freeze it)
    this.tempExact += (target - this.tempExact) * (1 - Math.exp(-sec / 12)) + (this.rand() - 0.5) * 0.04
    s.temp = Math.round(this.tempExact * 10) / 10
    s.hum = Math.round(clamp(78 - (s.temp - 24) * 2.4 + (this.rand() - 0.5), 20, 95))
    // light seen by the LDR: sun + the LED + the RGB strip
    const light = 120 + this.env.sun * 2900 + s.led * 380 + lum(s.rgb) * 700 + (this.rand() - 0.5) * 40
    s.light = Math.round(clamp(light, 0, 4095))
    s.pot = Math.round(clamp(this.env.pot + (this.rand() - 0.5) * 12, 0, 4095))
    // servo travels at a real speed
    const d = this.servoTarget - s.servo
    const step = SERVO_SPEED * sec
    s.servo = Math.abs(d) <= step ? this.servoTarget : Math.round((s.servo + Math.sign(d) * step) * 10) / 10
    if (s.buzz && s.up >= this.buzzUntil) s.buzz = 0
    // backup rule runs on the board itself, cloud or no cloud
    if (this.fbTemp > 0 && s.temp > this.fbTemp && !s.relay) {
      s.relay = 1
      this.report()
    }
    this.sinceReport += dt
    if (this.sinceReport >= this.every) {
      this.sinceReport = 0
      this.report()
    }
  }

  /** the physical push button */
  press(down: boolean) {
    this.state.btn = down ? 1 : 0
    this.state.seq++
    void this.emit({ t: 'e', seq: this.state.seq, ev: 'btn', v: this.state.btn })
  }

  /** a line from the web */
  receive(line: string) {
    const m = parseWebLine(line)
    if (!m) return
    if (m.t === 'cfg') {
      if (m.every !== undefined) this.every = clamp(m.every, 200, 10000)
      if (m.key !== undefined) this.key = m.key
      if (m.fb !== undefined) this.fbTemp = clamp(m.fb, 0, 80)
      void this.emit({ t: 'ack', id: m.id, ok: true })
      return
    }
    const s = this.state
    if (m.led !== undefined) s.led = m.led ? 1 : 0
    if (m.relay !== undefined) s.relay = m.relay ? 1 : 0
    if (m.servo !== undefined) this.servoTarget = clamp(Math.round(m.servo), 0, 180)
    if (m.rgb !== undefined && isHexColor(m.rgb)) s.rgb = m.rgb.toLowerCase()
    if (m.buzz !== undefined) {
      s.buzz = clamp(Math.round(m.buzz), 0, 5000)
      this.buzzUntil = s.up + (m.ms ?? 300)
    }
    void this.emit({ t: 'ack', id: m.id, ok: true })
    this.report()
  }

  report() {
    const s = this.state
    s.seq++
    const { temp, hum, light, pot, btn, led, relay, servo, rgb, buzz, up, seq } = s
    void this.emit({ t: 's', seq, temp, hum, light, pot, btn, led, relay, servo: Math.round(servo), rgb, buzz, up, rssi: -52 })
  }

  private async emit(m: object) {
    const json = JSON.stringify(m)
    // like the firmware: once a key is set, state and events are signed
    const signed = this.key && /"t":"[se]"/.test(json) ? await signLine(this.key, json) : json
    this.out(signed)
  }
}
