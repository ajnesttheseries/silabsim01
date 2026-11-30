/**
 * Tools for a real SI Lab kit:
 * - FirmwareInstall: flash the SI Lab firmware straight from the browser (ESP Web Tools over Web Serial).
 * - WiringCheck: test every sensor and output one at a time and say which wire to look at when one fails.
 * Text is bilingual inline (the DOM translator skips it).
 */
import { createElement, useEffect, useRef, useState } from 'react'
import { useT } from '../../tutorial/store'
import { Btn } from '../../ui/common'
import { isLive, useDevice } from '../link/device'
import type { Command } from '../link/protocol'

// pinned: ESP Web Tools renders the install dialog and runs esptool in the browser
const ESP_WEB_TOOLS = 'https://unpkg.com/esp-web-tools@10.0.1/dist/web/install-button.js?module'
let loading: Promise<void> | null = null
function loadInstaller() {
  if (customElements.get('esp-web-install-button')) return Promise.resolve()
  loading ??= new Promise<void>((resolve, reject) => {
    const s = document.createElement('script')
    s.type = 'module'
    s.src = ESP_WEB_TOOLS
    s.onload = () => void customElements.whenDefined('esp-web-install-button').then(() => resolve())
    s.onerror = () => {
      loading = null
      reject(new Error('load'))
    }
    document.head.append(s)
  })
  return loading
}

export function FirmwareInstall() {
  const t = useT()
  const supported = typeof navigator !== 'undefined' && 'serial' in navigator && window.isSecureContext
  const [state, setState] = useState<'idle' | 'loading' | 'ready' | 'error'>(() => (typeof customElements !== 'undefined' && customElements.get('esp-web-install-button') ? 'ready' : 'idle'))
  const manifest = new URL('firmware/manifest.json', document.baseURI).href

  if (!supported)
    return (
      <p className="rounded-lg bg-amber-900/40 p-2 text-xs text-amber-100" data-no-tr>
        {t(['ติดตั้งเฟิร์มแวร์จากเว็บได้บน Chrome หรือ Edge ในคอมพิวเตอร์เท่านั้น (มือถือและ Safari ยังไม่รองรับ Web Serial) หรือใช้ Arduino IDE ตามคู่มือฉบับเต็ม', 'Installing from the web needs Chrome or Edge on a computer (phones and Safari have no Web Serial). Or use the Arduino IDE as in the full guide.'])}
      </p>
    )

  return (
    <div className="space-y-2 text-xs text-slate-300" data-no-tr>
      <ol className="list-decimal space-y-0.5 pl-5">
        <li>{t(['เสียบ ESP32 กับคอมพิวเตอร์ด้วยสาย USB ที่ส่งข้อมูลได้', 'Plug the ESP32 into the computer with a data USB cable'])}</li>
        <li>{t(['กดปุ่มด้านล่าง เลือกพอร์ตของบอร์ด (มักชื่อ CP210x หรือ CH340) แล้วกด Install', 'Press the button below, choose the board\'s port (often CP210x or CH340), then Install'])}</li>
        <li>{t(['รอประมาณ 1 นาทีจนขึ้นว่าเสร็จ แล้วกลับมาเลือก "ESP32 ผ่าน USB"', 'Wait about a minute until it says done, then choose "ESP32 over USB"'])}</li>
      </ol>
      {state === 'ready' ? (
        <span
          onClickCapture={() => {
            // the installer needs the serial port: let go of it first
            const d = useDevice.getState()
            if (d.mode === 'usb' && d.status !== 'off') d.disconnect()
          }}
        >
          {createElement(
            'esp-web-install-button',
            { manifest },
            <button slot="activate" type="button" className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-cyan-500 px-4 text-sm font-bold text-on-accent">
              ⬇️ {t(['ติดตั้งเฟิร์มแวร์ SI Lab ลงบอร์ด', 'Install SI Lab firmware on the board'])}
            </button>,
            <span slot="unsupported">{t(['เบราว์เซอร์นี้ไม่รองรับ ใช้ Chrome หรือ Edge', 'This browser is not supported; use Chrome or Edge'])}</span>,
            <span slot="not-allowed">{t(['ต้องเปิดผ่าน https', 'Needs https'])}</span>,
          )}
        </span>
      ) : (
        <Btn
          variant="primary"
          disabled={state === 'loading'}
          onClick={() => {
            setState('loading')
            loadInstaller().then(
              () => setState('ready'),
              () => setState('error'),
            )
          }}
        >
          {state === 'loading' ? `⏳ ${t(['กำลังเตรียมตัวติดตั้ง…', 'Preparing the installer…'])}` : `⬇️ ${t(['เตรียมติดตั้งเฟิร์มแวร์', 'Get the firmware installer'])}`}
        </Btn>
      )}
      {state === 'error' && <p className="text-rose-300">{t(['โหลดตัวติดตั้งไม่สำเร็จ (ต้องใช้อินเทอร์เน็ต) ลองอีกครั้ง หรือใช้ Arduino IDE', 'Could not load the installer (needs internet). Try again, or use the Arduino IDE'])}</p>}
      <p className="text-slate-400">{t(['ถ้าค้างที่ "Connecting…" ให้กดปุ่ม BOOT บนบอร์ดค้างไว้จนเริ่มเขียน', 'If it hangs on "Connecting…", hold the BOOT button on the board until writing starts'])}</p>
    </div>
  )
}

// ───────────────────────── wiring check ─────────────────────────

type StepId = 'dht' | 'ldr' | 'pot' | 'btn' | 'led' | 'relay' | 'servo' | 'buzz' | 'rgb'
type Pair = readonly [string, string]
interface Step {
  id: StepId
  icon: string
  short: Pair
  name: Pair
  /** auto = the board's readings prove it; look = the student confirms what they see or hear */
  kind: 'auto' | 'look'
  ask: Pair
  /** virtual-board version of the instruction */
  askVirtual?: Pair
  fix: Pair
}

const STEPS: Step[] = [
  { id: 'dht', short: ['DHT22', 'DHT22'], icon: '🌡️', name: ['DHT22 อุณหภูมิ/ความชื้น', 'DHT22 temperature/humidity'], kind: 'auto', ask: ['รอสักครู่ บอร์ดต้องอ่านอุณหภูมิและความชื้นได้', 'Wait a moment: the board must read temperature and humidity'], fix: ['ตรวจ DHT22: VCC → 3V3, DATA → GPIO4, GND → GND · ถ้าเป็นตัวเปล่า 4 ขา ใส่ 10kΩ ระหว่าง DATA กับ 3V3', 'Check the DHT22: VCC → 3V3, DATA → GPIO4, GND → GND · a bare 4-pin sensor needs 10kΩ between DATA and 3V3'] },
  { id: 'ldr', short: ['LDR', 'LDR'], icon: '☀️', name: ['LDR วัดแสง', 'LDR light sensor'], kind: 'auto', ask: ['เอามือบังเซนเซอร์แสง (หรือส่องไฟฉาย) จนค่าเปลี่ยน', 'Cover the light sensor with your hand (or shine a torch) until the value changes'], askVirtual: ['ลากแถบ "☀️ แดดเข้าหน้าต่าง" ด้านบนจนค่าเปลี่ยน', 'Drag the "☀️ sunlight" slider above until the value changes'], fix: ['LDR: ขาหนึ่ง → 3V3 อีกขา → GPIO34 และจาก GPIO34 ต่อ 10kΩ ลง GND · ค่าค้างที่ 0 = ขาด 3V3, ค้างที่ 4095 = ขาด 10kΩ', 'LDR: one leg → 3V3, the other → GPIO34, plus 10kΩ from GPIO34 to GND · stuck at 0 = no 3V3, stuck at 4095 = no 10kΩ'] },
  { id: 'pot', short: ['ลูกบิด', 'Knob'], icon: '🎛️', name: ['ลูกบิด (โพเทนชิโอมิเตอร์)', 'Knob (potentiometer)'], kind: 'auto', ask: ['หมุนลูกบิดไปจนสุดทั้งสองข้าง', 'Turn the knob all the way both ways'], askVirtual: ['ลากแถบ "🎛️ หมุนลูกบิด" ด้านบนไปมา', 'Drag the "🎛️ knob" slider above back and forth'], fix: ['ลูกบิด: ขาข้าง → 3V3 ขากลาง → GPIO35 ขาข้างอีกขา → GND', 'Knob: outer leg → 3V3, middle leg → GPIO35, other outer leg → GND'] },
  { id: 'btn', short: ['ปุ่ม', 'Button'], icon: '🔘', name: ['ปุ่มกด', 'Push button'], kind: 'auto', ask: ['กดปุ่มบนเบรดบอร์ด 1 ครั้ง', 'Press the button on the breadboard once'], askVirtual: ['กด "🔘 กดปุ่มบนบอร์ด" ด้านบน', 'Press "🔘 press the board button" above'], fix: ['ปุ่ม: ขาหนึ่ง → GPIO27 อีกขา → GND (ใช้ขาคนละฝั่งของปุ่ม 4 ขา)', 'Button: one leg → GPIO27, the other → GND (use legs on opposite sides of a 4-leg button)'] },
  { id: 'led', short: ['LED', 'LED'], icon: '💡', name: ['ไฟ LED', 'LED'], kind: 'look', ask: ['สั่งเปิดแล้ว เห็น LED ติดไหม?', 'It was switched on. Is the LED lit?'], fix: ['LED: ขายาว → 220Ω → GPIO2 ขาสั้น → GND · ไม่ติดลองกลับขา LED', 'LED: long leg → 220Ω → GPIO2, short leg → GND · if it stays dark, flip the LED'] },
  { id: 'relay', short: ['พัดลม', 'Fan'], icon: '🌀', name: ['รีเลย์และพัดลม', 'Relay & fan'], kind: 'look', ask: ['สั่งเปิดแล้ว ได้ยินรีเลย์ดังคลิกและพัดลมหมุนไหม?', 'It was switched on. Did the relay click and the fan spin?'], fix: ['รีเลย์: VCC → 5V(VIN) GND → GND IN → GPIO26 · พัดลมผ่าน COM–NO · ถ้าทำงานกลับด้าน แก้ RELAY_ACTIVE_LOW ในเฟิร์มแวร์', 'Relay: VCC → 5V (VIN), GND → GND, IN → GPIO26 · fan through COM–NO · if it works backwards, change RELAY_ACTIVE_LOW in the firmware'] },
  { id: 'servo', short: ['เซอร์โว', 'Servo'], icon: '🦾', name: ['เซอร์โว SG90', 'SG90 servo'], kind: 'look', ask: ['เซอร์โวหมุนไปซ้ายสุด ขวาสุด แล้วกลับกลางไหม?', 'Did the servo swing to one end, the other end, then back to the middle?'], fix: ['เซอร์โว: แดง → 5V(VIN) น้ำตาล → GND ส้ม → GPIO18 · บอร์ดรีเซ็ตเองตอนหมุน = ไฟไม่พอ ใช้แหล่งจ่าย 5V แยกและต่อ GND ร่วม', 'Servo: red → 5V (VIN), brown → GND, orange → GPIO18 · board resets when it moves = not enough power; use a separate 5V supply with a shared GND'] },
  { id: 'buzz', short: ['Buzzer', 'Buzzer'], icon: '🔔', name: ['Buzzer', 'Buzzer'], kind: 'look', ask: ['ได้ยินเสียงบี๊บไหม?', 'Did you hear a beep?'], fix: ['Buzzer (Passive): + ผ่าน 100Ω → GPIO19, − → GND', 'Passive buzzer: + through 100Ω → GPIO19, − → GND'] },
  { id: 'rgb', short: ['RGB', 'RGB'], icon: '🌈', name: ['แถบไฟ RGB (WS2812B)', 'RGB strip (WS2812B)'], kind: 'look', ask: ['แถบไฟเปลี่ยนเป็นแดง เขียว น้ำเงินไหม?', 'Did the strip show red, then green, then blue?'], fix: ['แถบไฟ: 5V → 5V(VIN) GND → GND DIN → GPIO23 (ใส่ 330Ω อนุกรม) · ต้องต่อเข้าฝั่งลูกศร DIN ไม่ใช่ DOUT', 'Strip: 5V → 5V (VIN), GND → GND, DIN → GPIO23 (330Ω in series) · wire the DIN end (arrow side), not DOUT'] },
]

const OFF: Command = { t: 'c', led: 0, relay: 0, servo: 90, rgb: '#000000', buzz: 0 }
type Result = 'pass' | 'fail'

export function WiringCheck() {
  const t = useT()
  const mode = useDevice((s) => s.mode)
  const live = useDevice((s) => isLive(s.lastAt))
  const kit = useDevice((s) => s.state)
  const acked = useDevice((s) => s.acked)
  const send = useDevice((s) => s.send)
  const [at, setAt] = useState<number | null>(null)
  const [res, setRes] = useState<Partial<Record<StepId, Result>>>({})
  const seen = useRef({ light0: 0, potMin: 4095, potMax: 0, ackedAt: 0 })
  const timers = useRef<number[]>([])
  const step = at === null ? null : STEPS[at]

  const clearTimers = () => {
    timers.current.forEach((x) => clearTimeout(x))
    timers.current = []
  }
  const later = (ms: number, fn: () => void) => timers.current.push(window.setTimeout(fn, ms))

  /** drive the output for a "look" step */
  const act = (id: StepId) => {
    clearTimers()
    seen.current.ackedAt = useDevice.getState().acked
    if (id === 'led') send({ t: 'c', led: 1 })
    if (id === 'relay') send({ t: 'c', relay: 1 })
    if (id === 'servo') {
      send({ t: 'c', servo: 0 })
      later(900, () => send({ t: 'c', servo: 180 }))
      later(1900, () => send({ t: 'c', servo: 90 }))
    }
    if (id === 'buzz') send({ t: 'c', buzz: 880, ms: 400 })
    if (id === 'rgb') {
      send({ t: 'c', rgb: '#ff0000' })
      later(700, () => send({ t: 'c', rgb: '#00ff00' }))
      later(1400, () => send({ t: 'c', rgb: '#0000ff' }))
    }
  }

  const go = (i: number | null) => {
    clearTimers()
    if (at !== null) send(OFF)
    setAt(i)
    if (i === null) return
    const s = useDevice.getState().state
    seen.current = { light0: s.light, potMin: s.pot, potMax: s.pot, ackedAt: useDevice.getState().acked }
    if (STEPS[i].kind === 'look') act(STEPS[i].id)
  }
  const mark = (r: Result) => {
    if (!step) return
    setRes((x) => ({ ...x, [step.id]: r }))
    if (r === 'pass') go(at! + 1 < STEPS.length ? at! + 1 : null)
  }

  // automatic checks from the live readings
  useEffect(() => {
    if (!step || step.kind !== 'auto' || res[step.id] === 'pass') return
    const v = seen.current
    let ok = false
    if (step.id === 'dht') ok = kit.temp !== null && kit.hum !== null && kit.temp > -10 && kit.temp < 70 && kit.hum > 0 && kit.hum <= 100
    if (step.id === 'ldr') ok = Math.abs(kit.light - v.light0) >= Math.max(300, v.light0 * 0.25)
    if (step.id === 'pot') {
      v.potMin = Math.min(v.potMin, kit.pot)
      v.potMax = Math.max(v.potMax, kit.pot)
      ok = v.potMax - v.potMin >= 1500
    }
    if (step.id === 'btn') ok = kit.btn === 1
    if (ok) {
      setRes((x) => ({ ...x, [step.id]: 'pass' }))
      const next = at! + 1
      later(700, () => go(next < STEPS.length ? next : null))
    }
    // go is stable enough here: it only reads refs and the store
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kit, step])

  // stop everything when the panel closes
  useEffect(
    () => () => {
      timers.current.forEach((x) => clearTimeout(x))
      if (isLive(useDevice.getState().lastAt)) useDevice.getState().send(OFF)
    },
    [],
  )

  const passed = STEPS.filter((s) => res[s.id] === 'pass').length
  const failed = STEPS.filter((s) => res[s.id] === 'fail')
  const reading = (id: StepId) =>
    id === 'dht' ? (kit.temp === null ? '—' : `${kit.temp.toFixed(1)} °C · ${kit.hum ?? '—'} %`) : id === 'ldr' ? `${kit.light}` : id === 'pot' ? `${kit.pot}` : id === 'btn' ? (kit.btn ? t(['กดอยู่', 'pressed']) : t(['ปล่อย', 'released'])) : ''

  if (!live)
    return (
      <p className="text-xs text-slate-300" data-no-tr>
        {t(['เชื่อมต่อบอร์ดให้ออนไลน์ก่อน (ไฟสถานะสีเขียว) แล้วค่อยตรวจสายไฟ', 'Get the board online first (green status dot), then check the wiring'])}
      </p>
    )

  return (
    <div className="space-y-2 text-sm" data-no-tr>
      {mode === 'virtual' && <p className="rounded-lg bg-ink-800/60 p-2 text-xs text-slate-300">{t(['ตอนนี้ใช้บอร์ดจำลอง ลองฝึกตรวจได้ เมื่อมีบอร์ดจริงให้เลือก "ESP32 ผ่าน USB" แล้วตรวจอีกครั้ง', 'You are on the virtual board, so this is practice. With a real board, choose "ESP32 over USB" and run it again'])}</p>}

      <ol className="grid grid-cols-3 gap-1" aria-label={t(['รายการตรวจ', 'Checklist'])}>
        {STEPS.map((s, i) => {
          const r = res[s.id]
          return (
            <li key={s.id}>
              <button
                type="button"
                onClick={() => go(i)}
                aria-current={at === i ? 'step' : undefined}
                className={`flex min-h-11 w-full items-center gap-1 rounded-lg border px-1.5 text-left text-[11px] ${at === i ? 'border-cyan-400 bg-cyan-500/15' : r === 'pass' ? 'border-emerald-500/50 bg-emerald-500/10' : r === 'fail' ? 'border-rose-500/50 bg-rose-500/10' : 'border-white/10 bg-ink-800/60'}`}
              >
                <span aria-hidden>{r === 'pass' ? '✅' : r === 'fail' ? '❌' : s.icon}</span>
                <span className="min-w-0 truncate text-slate-100">{t(s.short)}</span>
                <span className="sr-only">{r === 'pass' ? t(['ผ่าน', 'passed']) : r === 'fail' ? t(['ไม่ผ่าน', 'failed']) : ''}</span>
              </button>
            </li>
          )
        })}
      </ol>

      {step ? (
        <div className="rounded-xl border border-cyan-400/40 bg-ink-800/70 p-3" aria-live="polite">
          <p className="font-bold text-white">
            {step.icon} {at! + 1}/{STEPS.length} · {t(step.name)}
          </p>
          <p className="mt-1 text-slate-200">{t(mode === 'virtual' && step.askVirtual ? step.askVirtual : step.ask)}</p>
          {step.kind === 'auto' && (
            <p className="mt-1 font-mono text-xs text-cyan-200">
              {t(['ค่าตอนนี้', 'Now'])}: {reading(step.id)} {res[step.id] === 'pass' && '✅'}
            </p>
          )}
          {step.kind === 'look' && (
            <p className="mt-1 text-xs text-slate-400">{acked > seen.current.ackedAt ? `✔ ${t(['บอร์ดตอบรับคำสั่งแล้ว ถ้าไม่เห็นผล ปัญหาน่าจะอยู่ที่สายไฟ', 'The board confirmed the command; if nothing happened, check the wiring'])}` : `… ${t(['รอบอร์ดตอบรับคำสั่ง', 'waiting for the board to confirm'])}`}</p>
          )}
          {res[step.id] === 'fail' && <p className="mt-2 rounded-lg bg-rose-900/40 p-2 text-xs text-rose-100">🔧 {t(step.fix)}</p>}
          <div className="mt-2 flex flex-wrap gap-2">
            {step.kind === 'look' ? (
              <>
                <Btn variant="primary" onClick={() => mark('pass')}>
                  ✅ {t(['ใช่ ทำงาน', 'Yes, it works'])}
                </Btn>
                <Btn onClick={() => mark('fail')}>❌ {t(['ไม่ทำงาน', 'No'])}</Btn>
                <Btn variant="ghost" onClick={() => act(step.id)}>
                  🔁 {t(['สั่งอีกครั้ง', 'Again'])}
                </Btn>
              </>
            ) : (
              res[step.id] !== 'pass' && (
                <Btn onClick={() => mark('fail')}>
                  ❌ {t(['ไม่เปลี่ยนเลย', 'Nothing changes'])}
                </Btn>
              )
            )}
            {res[step.id] === 'fail' && at! + 1 < STEPS.length && <Btn onClick={() => go(at! + 1)}>{t(['ข้ามไปข้อถัดไป', 'Skip to the next'])} →</Btn>}
            <Btn variant="ghost" onClick={() => go(null)}>
              {t(['หยุดตรวจ', 'Stop'])}
            </Btn>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <Btn
            variant="primary"
            onClick={() => {
              setRes({})
              go(0)
            }}
          >
            🧪 {passed || failed.length ? t(['ตรวจใหม่ทั้งหมด', 'Check again from the start']) : t(['เริ่มตรวจสายไฟ (9 ข้อ ~2 นาที)', 'Start the wiring check (9 steps, ~2 min)'])}
          </Btn>
          {(passed > 0 || failed.length > 0) && (
            <span className={`text-xs font-semibold ${passed === STEPS.length ? 'text-emerald-300' : 'text-amber-200'}`}>
              {passed === STEPS.length ? `🎉 ${t(['ครบทุกชิ้น ชุดอุปกรณ์พร้อมใช้', 'Everything works: the kit is ready'])}` : `${passed}/${STEPS.length} ${t(['ผ่าน', 'passed'])}`}
            </span>
          )}
        </div>
      )}
      {!step && failed.length > 0 && (
        <ul className="space-y-1 text-xs">
          {failed.map((s) => (
            <li key={s.id} className="rounded-lg bg-rose-900/30 p-2 text-rose-100">
              ❌ {t(s.name)}: {t(s.fix)}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
