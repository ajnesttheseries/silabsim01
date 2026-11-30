/** 🔌 tab: connect the kit (virtual / USB / cloud), see live readings, drive the virtual board, read the wiring guide. */
import { useState } from 'react'
import { Btn, Fold, Section } from '../../ui/common'
import { isLive, PUBLIC_BROKERS, useDevice, type LinkMode } from '../link/device'
import { adcToLux, adcToPct, newRoom } from '../link/protocol'
import { useT } from '../../tutorial/store'
import { FirmwareInstall, WiringCheck } from './KitTools'

const FIRMWARE_URL = 'https://github.com/ajnesttheseries/silabsim01/tree/main/firmware/silab-esp32'

const MODES: Array<{ id: LinkMode; icon: string; th: string; desc: string }> = [
  { id: 'virtual', icon: '🧪', th: 'บอร์ดจำลอง', desc: 'ไม่ต้องมีอุปกรณ์ เล่นได้ทันที' },
  { id: 'usb', icon: '🔌', th: 'ESP32 ผ่าน USB', desc: 'เสียบสายกับคอมพิวเตอร์ (Chrome/Edge) ไม่ต้องใช้เน็ต' },
  { id: 'cloud', icon: '☁️', th: 'ESP32 ผ่านคลาวด์', desc: 'บอร์ดต่อ Wi-Fi ส่งผ่าน MQTT ใช้ได้จากมือถือ' },
]

export function LinkBadge({ onClick }: { onClick?: () => void }) {
  const mode = useDevice((s) => s.mode)
  const status = useDevice((s) => s.status)
  const lastAt = useDevice((s) => s.lastAt)
  const live = isLive(lastAt)
  const dot = status === 'error' ? 'bg-rose-500' : live ? 'bg-emerald-400' : status === 'connecting' || status === 'online' ? 'bg-amber-400' : 'bg-slate-500'
  const label = mode === 'virtual' ? 'บอร์ดจำลอง' : mode === 'usb' ? 'ESP32 จริง · USB' : 'ESP32 จริง · คลาวด์'
  return (
    <button
      type="button"
      onClick={onClick}
      className="pointer-events-auto flex min-h-11 items-center gap-2 rounded-xl border border-white/10 bg-ink-900/85 px-3 text-xs font-semibold text-slate-100 backdrop-blur hover:bg-ink-800"
    >
      <span className={`h-2.5 w-2.5 rounded-full ${dot} ${live ? 'animate-pulse' : ''}`} aria-hidden />
      {label}
      <span className="sr-only">{live ? ' ออนไลน์' : ' ยังไม่มีข้อมูล'}</span>
    </button>
  )
}

function Readings() {
  const s = useDevice((x) => x.state)
  const latency = useDevice((x) => x.latency)
  const rows: Array<[string, string]> = [
    ['🌡️ อุณหภูมิ', s.temp === null ? '—' : `${s.temp.toFixed(1)} °C`],
    ['💧 ความชื้น', s.hum === null ? '—' : `${s.hum} %`],
    ['☀️ แสง', `${s.light} (≈${adcToLux(s.light)} lux)`],
    ['🎛️ ลูกบิด', `${adcToPct(s.pot)} %`],
    ['🔘 ปุ่ม', s.btn ? 'กดอยู่' : 'ปล่อย'],
    ['💡 LED', s.led ? 'เปิด' : 'ปิด'],
    ['🌀 พัดลม', s.relay ? 'เปิด' : 'ปิด'],
    ['🦾 เซอร์โว', `${Math.round(s.servo)}°`],
    ['🌈 RGB', s.rgb],
    ['⏱ ตอบกลับ', latency === null ? '—' : `${latency} ms`],
  ]
  return (
    <dl className="grid grid-cols-2 gap-1.5 text-sm">
      {rows.map(([k, v]) => (
        <div key={k} className="rounded-lg bg-ink-800/70 px-2 py-1.5">
          <dt className="text-[11px] text-slate-400">{k}</dt>
          <dd className="font-mono font-semibold text-white" data-no-tr={k.includes('RGB') ? '' : undefined}>
            {v}
          </dd>
        </div>
      ))}
    </dl>
  )
}

function VirtualControls() {
  const env = useDevice((s) => s.env)
  const setEnv = useDevice((s) => s.setEnv)
  const press = useDevice((s) => s.press)
  const btn = useDevice((s) => s.state.btn)
  const slider = (label: string, value: number, min: number, max: number, step: number, on: (v: number) => void, show: string) => (
    <label className="block">
      <span className="flex justify-between text-xs text-slate-300">
        <span>{label}</span>
        <span className="font-mono">{show}</span>
      </span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => on(Number(e.target.value))} className="w-full accent-cyan-400" />
    </label>
  )
  return (
    <div className="space-y-2">
      {slider('☀️ แดดเข้าหน้าต่าง', env.sun, 0, 1, 0.05, (v) => setEnv({ sun: v }), `${Math.round(env.sun * 100)}%`)}
      {slider('🔥 อากาศร้อนข้างนอก', env.heat, 0, 10, 0.5, (v) => setEnv({ heat: v }), `+${env.heat} °C`)}
      {slider('🎛️ หมุนลูกบิด', env.pot, 0, 4095, 1, (v) => setEnv({ pot: v }), `${adcToPct(env.pot)}%`)}
      <Btn
        variant={btn ? 'primary' : 'soft'}
        className="w-full select-none"
        onPointerDown={() => press(true)}
        onPointerUp={() => press(false)}
        onPointerLeave={() => btn && press(false)}
        onKeyDown={(e) => (e.key === ' ' || e.key === 'Enter') && !e.repeat && press(true)}
        onKeyUp={(e) => (e.key === ' ' || e.key === 'Enter') && press(false)}
      >
        🔘 กดปุ่มบนบอร์ด (กดค้างได้)
      </Btn>
    </div>
  )
}

function WifiSetup() {
  const room = useDevice((s) => s.room)
  const broker = useDevice((s) => s.broker)
  const config = useDevice((s) => s.config)
  const [ssid, setSsid] = useState('')
  const [pass, setPass] = useState('')
  const [done, setDone] = useState(false)
  const host = new URL(broker).hostname
  const input = 'min-h-11 w-full rounded-xl border border-white/15 bg-ink-900/70 px-3 text-sm text-white placeholder:text-slate-500'
  return (
    <div className="space-y-2">
      <p className="text-xs text-slate-300">ส่งชื่อ Wi-Fi รหัสผ่าน และรหัสห้อง {room} ให้บอร์ดจำไว้ (ส่งทางสาย USB เท่านั้น ไม่ผ่านอินเทอร์เน็ต) จากนั้นถอดสายแล้วเลือก "ESP32 ผ่านคลาวด์" ได้เลย</p>
      <input className={input} value={ssid} onChange={(e) => setSsid(e.target.value)} placeholder="ชื่อ Wi-Fi (SSID)" aria-label="ชื่อ Wi-Fi" autoComplete="off" />
      <input className={input} value={pass} onChange={(e) => setPass(e.target.value)} placeholder="รหัสผ่าน Wi-Fi" aria-label="รหัสผ่าน Wi-Fi" type="password" autoComplete="off" />
      <Btn
        variant="primary"
        disabled={!ssid}
        onClick={() => {
          config({ t: 'cfg', wifi: ssid, pass, room, broker: host })
          setDone(true)
          setPass('')
        }}
      >
        📶 ตั้งค่า Wi-Fi ให้บอร์ด
      </Btn>
      {done && <p className="text-xs text-emerald-300">ส่งแล้ว บอร์ดจะต่อ Wi-Fi และคลาวด์เองภายในไม่กี่วินาที</p>}
    </div>
  )
}

export function KitPanel() {
  const d = useDevice()
  const t = useT()
  const live = isLive(d.lastAt)
  const [roomDraft, setRoomDraft] = useState(d.room)
  return (
    <div className="space-y-3">
      <Section title="เลือกวิธีเชื่อมต่อ">
        <div className="grid gap-2">
          {MODES.map((m) => {
            const on = d.mode === m.id && d.status !== 'off'
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => void d.connect(m.id)}
                className={`flex min-h-12 items-center gap-3 rounded-xl border p-2.5 text-left ${on ? 'border-cyan-400 bg-cyan-500/15' : 'border-white/10 bg-ink-800/60 hover:bg-ink-700/60'}`}
                aria-pressed={on}
              >
                <span className="text-2xl" aria-hidden>
                  {m.icon}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-bold text-white">{m.th}</span>
                  <span className="block text-xs text-slate-300">{m.desc}</span>
                </span>
                {on && <span className="text-xs font-semibold text-cyan-200">{live ? '● ออนไลน์' : d.status === 'error' ? 'ผิดพลาด' : 'กำลังรอ…'}</span>}
              </button>
            )
          })}
        </div>
        {d.error && <p className="mt-2 rounded-lg bg-rose-900/50 p-2 text-xs text-rose-100">⚠️ {d.error}</p>}
        {d.mode !== 'virtual' && d.status !== 'off' && !live && !d.error && (
          <p className="mt-2 text-xs text-amber-200">เชื่อมแล้ว แต่ยังไม่เห็นข้อมูลจากบอร์ด ตรวจว่าอัปโหลดเฟิร์มแวร์ SI Lab แล้ว{d.mode === 'cloud' ? ` และบอร์ดใช้รหัสห้อง ${d.room}` : ''}</p>
        )}
        {d.mode === 'usb' && !live && (
          <div className="mt-2">
            <Fold summary={<span data-no-tr>⬇️ {t(['บอร์ดใหม่? ติดตั้งเฟิร์มแวร์จากเว็บได้เลย', 'New board? Install the firmware from here'])}</span>} defaultOpen={d.status === 'error' || (d.status !== 'off' && !live)}>
              <FirmwareInstall />
            </Fold>
          </div>
        )}
        {d.hello && (
          <p className="mt-2 text-xs text-slate-400">
            บอร์ด {d.hello.id} · เฟิร์มแวร์ {d.hello.fw}
          </p>
        )}
      </Section>

      {d.mode === 'cloud' && (
        <Section title="ห้องบนคลาวด์ (MQTT)">
          <div className="flex gap-2">
            <input className="min-h-11 w-full rounded-xl border border-white/15 bg-ink-900/70 px-3 font-mono text-lg tracking-widest text-white" value={roomDraft} onChange={(e) => setRoomDraft(e.target.value.toUpperCase())} aria-label="รหัสห้อง" />
            <Btn onClick={() => setRoomDraft(newRoom())}>สุ่ม</Btn>
          </div>
          <select className="mt-2 min-h-11 w-full rounded-xl border border-white/15 bg-ink-900/70 px-2 text-sm text-white" value={d.broker} onChange={(e) => d.setBroker(e.target.value)} aria-label="Broker">
            {PUBLIC_BROKERS.map((b) => (
              <option key={b.url} value={b.url}>
                {b.th}
              </option>
            ))}
          </select>
          <Btn
            variant="primary"
            className="mt-2"
            onClick={() => {
              d.setRoom(roomDraft)
              setTimeout(() => void useDevice.getState().connect('cloud'), 0)
            }}
          >
            เข้าห้อง {roomDraft}
          </Btn>
          <p className="mt-2 text-xs text-slate-400">หัวข้อ silab/{d.room}/up และ /down · Broker สาธารณะใครก็อ่านได้ถ้ารู้รหัสห้อง ใช้สาธิตได้ อย่าส่งข้อมูลส่วนตัว</p>
        </Section>
      )}

      <Section title={live ? 'ค่าจากบอร์ดตอนนี้' : 'ค่าจากบอร์ด (ยังไม่ออนไลน์)'}>
        <Readings />
      </Section>

      {d.mode === 'virtual' && (
        <Section title="🧪 ปรับโลกจำลอง">
          <VirtualControls />
        </Section>
      )}
      {d.mode === 'usb' && live && (
        <Fold summary="📶 ตั้งค่า Wi-Fi ให้บอร์ด (สำหรับโหมดคลาวด์)">
          <WifiSetup />
        </Fold>
      )}
      {d.mode !== 'virtual' && (
        <Fold summary="🔘 ไม่มีปุ่มจริง? ใช้ปุ่มสำรอง">
          <VirtualControls />
        </Fold>
      )}

      <Section title={<span data-no-tr>🧪 {t(['ตรวจสายไฟและอุปกรณ์', 'Check the wiring and parts'])}</span>}>
        <WiringCheck />
      </Section>

      <Fold summary={`📜 ข้อความที่รับส่ง (${d.log.length})`}>
        <ol className="max-h-56 space-y-0.5 overflow-y-auto font-mono text-[11px]" data-no-tr>
          {d.log
            .slice(-40)
            .reverse()
            .map((l, i) => (
              <li key={i} className={l.dir === 'out' ? 'text-cyan-200' : l.dir === 'blocked' ? 'text-rose-300' : l.dir === 'sys' ? 'text-amber-200' : 'text-slate-300'}>
                {l.dir === 'out' ? '→ ' : l.dir === 'blocked' ? '✖ ' : l.dir === 'sys' ? '• ' : '← '}
                {l.text}
              </li>
            ))}
        </ol>
        <Btn className="mt-2" onClick={d.clearLog}>
          ล้าง
        </Btn>
      </Fold>

      <Fold summary="🧰 ชุดอุปกรณ์จริงและการต่อสาย">
        <ul className="space-y-1 text-xs text-slate-200">
          <li>ESP32 DevKit V1 · DHT22 → GPIO4 · LDR + 10kΩ → GPIO34 · ลูกบิด 10kΩ → GPIO35</li>
          <li>ปุ่มกด → GPIO27 (ลง GND) · LED + 220Ω → GPIO2 · รีเลย์ + พัดลม 5V → GPIO26</li>
          <li>เซอร์โว SG90 → GPIO18 · Buzzer → GPIO19 · แถบไฟ WS2812 8 ดวง → GPIO23</li>
          <li>เฟิร์มแวร์ใช้ไลบรารี ArduinoJson, PubSubClient, DHT, ESP32Servo, Adafruit NeoPixel</li>
        </ul>
        <a className="mt-2 inline-flex min-h-11 items-center rounded-xl bg-ink-700 px-3 text-sm font-semibold text-cyan-100 underline" href={FIRMWARE_URL} target="_blank" rel="noreferrer">
          📄 เฟิร์มแวร์และวิธีต่อสายฉบับเต็ม
        </a>
        <div className="mt-3 border-t border-white/10 pt-3">
          <p className="mb-2 text-xs font-semibold text-cyan-100" data-no-tr>⬇️ {t(['ติดตั้งเฟิร์มแวร์ลงบอร์ด', 'Install the firmware'])}</p>
          <FirmwareInstall />
        </div>
      </Fold>
    </div>
  )
}
