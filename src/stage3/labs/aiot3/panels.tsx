/** AIoT Stage 3 panels: cloud dashboard, rules, reliability. */
import { useState } from 'react'
import { Btn, Section } from '../../../ui/common'
import { Gauge, Spark } from '../../framework/Spark'
import { useDevice } from '../../link/device'
import { adcToLux } from '../../link/protocol'
import { ACTION_TH, SENSOR_TH, useAiot3, WIDGET_TH, type Action, type Sensor, type Widget } from './state'

const ALL: Widget[] = ['temp', 'hum', 'light', 'fan', 'vent', 'led']

function WidgetView({ w }: { w: Widget }) {
  const k = useDevice((s) => s.state)
  const hist = useDevice((s) => s.history)
  const send = useDevice((s) => s.send)
  const remove = useAiot3((s) => s.removeWidget)
  const body = (() => {
    switch (w) {
      case 'temp':
        return <Gauge value={k.temp} min={20} max={45} unit="°C" label="อุณหภูมิในเรือน" color="#f97316" />
      case 'hum':
        return <Gauge value={k.hum} min={0} max={100} unit="%" label="ความชื้น" color="#38bdf8" />
      case 'light':
        return (
          <div>
            <Spark values={hist.slice(-60).map((h) => h.light)} min={0} max={4095} color="#facc15" label="กราฟแสง 60 ค่าล่าสุด" />
            <p className="mt-1 text-xs text-slate-300">แสงตอนนี้ ≈ {adcToLux(k.light)} lux</p>
          </div>
        )
      case 'fan':
        return (
          <Btn variant={k.relay ? 'success' : 'soft'} className="w-full" onClick={() => send({ t: 'c', relay: k.relay ? 0 : 1 })}>
            🌀 พัดลม {k.relay ? 'เปิด' : 'ปิด'}
          </Btn>
        )
      case 'led':
        return (
          <Btn variant={k.led ? 'success' : 'soft'} className="w-full" onClick={() => send({ t: 'c', led: k.led ? 0 : 1 })}>
            💡 ไฟปลูก {k.led ? 'เปิด' : 'ปิด'}
          </Btn>
        )
      case 'vent':
        return (
          <label className="block text-xs text-slate-300">
            🪟 ช่องลม {Math.round(k.servo)}°
            <input type="range" min={0} max={180} step={10} defaultValue={Math.round(k.servo)} onChange={(e) => send({ t: 'c', servo: Number(e.target.value) })} className="w-full accent-cyan-400" />
          </label>
        )
    }
  })()
  return (
    <div className="relative rounded-xl border border-white/10 p-2">
      <button className="absolute right-1 top-1 h-8 w-8 rounded-lg text-xs text-slate-400 hover:bg-white/10" onClick={() => remove(w)} aria-label={`เอา ${WIDGET_TH[w]} ออก`}>
        ✕
      </button>
      <p className="mb-1 text-xs font-semibold text-slate-300">{WIDGET_TH[w]}</p>
      {body}
    </div>
  )
}

export function DashboardPanel() {
  const widgets = useAiot3((s) => s.widgets)
  const add = useAiot3((s) => s.addWidget)
  const every = useAiot3((s) => s.every)
  const setEvery = useAiot3((s) => s.setEvery)
  return (
    <div className="space-y-3">
      <Section title="📱 แดชบอร์ดบนคลาวด์ (เปิดดูจากมือถือได้)">
        {widgets.length === 0 ? (
          <p className="text-sm text-slate-300">ยังว่างอยู่ เพิ่มวิดเจ็ตจากด้านล่าง</p>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            {widgets.map((w) => (
              <WidgetView key={w} w={w} />
            ))}
          </div>
        )}
      </Section>
      <Section title="➕ เพิ่มวิดเจ็ต">
        <div className="flex flex-wrap gap-2">
          {ALL.filter((w) => !widgets.includes(w)).map((w) => (
            <Btn key={w} onClick={() => add(w)}>
              {WIDGET_TH[w]}
            </Btn>
          ))}
        </div>
      </Section>
      <Section title="⏱ บอร์ดส่งข้อมูลถี่แค่ไหน">
        <div className="flex flex-wrap gap-2">
          {[500, 2000, 10000].map((ms) => (
            <Btn key={ms} variant={every === ms ? 'primary' : 'soft'} onClick={() => setEvery(ms)}>
              ทุก {ms / 1000} วินาที
            </Btn>
          ))}
        </div>
        <p className="mt-2 text-xs text-slate-300">ส่งถี่ = กราฟละเอียดแต่เปลืองเน็ตและแบตเตอรี่ · ส่งห่าง = ประหยัดแต่ตอบสนองช้า งานเรือนเพาะชำทุก 2 วินาทีก็พอ</p>
      </Section>
    </div>
  )
}

export function RulesPanel() {
  const rules = useAiot3((s) => s.rules)
  const fired = useAiot3((s) => s.fired)
  const alerts = useAiot3((s) => s.alerts)
  const { addRule, toggleRule, removeRule, setAlert } = useAiot3.getState()
  const temp = useDevice((s) => s.state.temp)
  const [sensor, setSensor] = useState<Sensor>('temp')
  const [op, setOp] = useState<'>' | '<'>('>')
  const [value, setValue] = useState(30)
  const [action, setAction] = useState<Action>('fan')
  const sel = 'min-h-11 rounded-xl border border-white/15 bg-ink-900/70 px-2 text-sm text-white'
  return (
    <div className="space-y-3">
      <Section title="🧠 สร้างกฎบนคลาวด์">
        <div className="grid grid-cols-2 gap-2 text-sm">
          <label className="col-span-2 flex items-center gap-2">
            ถ้า
            <select className={sel} value={sensor} onChange={(e) => setSensor(e.target.value as Sensor)} aria-label="เซนเซอร์">
              {(Object.keys(SENSOR_TH) as Sensor[]).map((s) => (
                <option key={s} value={s}>
                  {SENSOR_TH[s]}
                </option>
              ))}
            </select>
          </label>
          <select className={sel} value={op} onChange={(e) => setOp(e.target.value as '>' | '<')} aria-label="เงื่อนไข">
            <option value=">">มากกว่า</option>
            <option value="<">น้อยกว่า</option>
          </select>
          <input className={sel} type="number" value={value} onChange={(e) => setValue(Number(e.target.value))} aria-label="ค่า" />
          <label className="col-span-2 flex items-center gap-2">
            แล้ว
            <select className={sel} value={action} onChange={(e) => setAction(e.target.value as Action)} aria-label="สั่งงาน">
              {(Object.keys(ACTION_TH) as Action[]).map((a) => (
                <option key={a} value={a}>
                  {ACTION_TH[a]}
                </option>
              ))}
            </select>
          </label>
        </div>
        <Btn variant="primary" className="mt-2" onClick={() => addRule({ sensor, op, value, action })}>
          ➕ เพิ่มกฎ
        </Btn>
        {sensor === 'temp' && temp !== null && <p className="mt-2 text-xs text-slate-300">ตอนนี้ {temp.toFixed(1)} °C · ตั้งเกณฑ์สูงกว่านี้เล็กน้อย แล้วทำให้อุ่นขึ้นเพื่อทดสอบ</p>}
      </Section>
      <Section title={`กฎที่ทำงานอยู่ (${rules.length})`}>
        {rules.length === 0 && <p className="text-sm text-slate-300">ยังไม่มีกฎ</p>}
        <ul className="space-y-2">
          {rules.map((r) => (
            <li key={r.id} className={`rounded-xl border p-2 text-sm ${r.on ? 'border-cyan-400/40' : 'border-white/10 opacity-60'}`}>
              <p className="font-semibold text-white">
                ถ้า {SENSOR_TH[r.sensor]} {r.op === '>' ? 'มากกว่า' : 'น้อยกว่า'} {r.value} → {ACTION_TH[r.action]} {fired.includes(r.id) && <span className="text-emerald-300">✓ ทำงานแล้ว</span>}
              </p>
              <div className="mt-1 flex flex-wrap gap-2">
                <Btn onClick={() => toggleRule(r.id)}>{r.on ? '⏸ ปิดกฎ' : '▶ เปิดกฎ'}</Btn>
                <Btn variant={r.alert ? 'primary' : 'soft'} onClick={() => setAlert(r.id, !r.alert)}>
                  📲 แจ้งเตือนมือถือ {r.alert ? 'เปิด' : 'ปิด'}
                </Btn>
                <Btn onClick={() => removeRule(r.id)}>🗑</Btn>
              </div>
            </li>
          ))}
        </ul>
      </Section>
      <Section title={`📲 การแจ้งเตือน (${alerts.length})`}>
        {alerts.length === 0 ? (
          <p className="text-sm text-slate-300">ยังไม่มี</p>
        ) : (
          <ul className="space-y-1 text-sm">
            {alerts
              .slice(-6)
              .reverse()
              .map((a) => (
                <li key={a.at} className="rounded-lg bg-ink-800/70 px-2 py-1">
                  🔔 {a.text}
                </li>
              ))}
          </ul>
        )}
      </Section>
    </div>
  )
}

export function SafetyPanel() {
  const s = useAiot3()
  const temp = useDevice((x) => x.state.temp)
  const left = Math.max(0, Math.ceil((s.outageEndsAt - Date.now()) / 1000))
  const toggle = (on: boolean, label: string, desc: string, set: (v: boolean) => void) => (
    <label className="flex min-h-11 items-start justify-between gap-3 rounded-xl bg-ink-800/60 p-2">
      <span>
        <span className="block text-sm font-semibold text-white">{label}</span>
        <span className="block text-xs text-slate-300">{desc}</span>
      </span>
      <input type="checkbox" className="mt-1 h-6 w-6 shrink-0 accent-cyan-400" checked={on} onChange={(e) => set(e.target.checked)} />
    </label>
  )
  return (
    <div className="space-y-3">
      <Section title="🛡️ ทำให้ระบบไม่ล่ม">
        <div className="space-y-2">
          {toggle(s.qos1, 'ส่งคำสั่งแบบ QoS 1', 'คลาวด์ส่งซ้ำจนบอร์ดตอบรับ คำสั่งไม่หายระหว่างทาง', s.setQos)}
          {toggle(s.lwt, 'แจ้งเตือนเมื่อบอร์ดหลุด (Last Will)', 'ถ้าบอร์ดหายไปเฉย ๆ Broker จะประกาศแทนว่า "บอร์ดออฟไลน์"', s.setLwt)}
          {toggle(s.fb > 0, 'กฎสำรองบนตัวบอร์ด', `บอร์ดเปิดพัดลมเองเมื่อร้อนเกิน${s.fb > 0 ? ` ${s.fb} °C` : 'เกณฑ์'} แม้ไม่มีคลาวด์`, (on) => s.setFb(on ? Math.round(((temp ?? 30) - 0.5) * 10) / 10 : 0))}
        </div>
      </Section>
      <Section title="🧪 ทดสอบ: คลาวด์ล่ม 20 วินาที">
        <p className="mb-2 text-sm text-slate-300">ระหว่างทดสอบ คลาวด์จะไม่ส่งคำสั่งใด ๆ (กฎบนคลาวด์หยุดทำงาน) ดูว่าเรือนเพาะชำยังดูแลตัวเองได้ไหม</p>
        <Btn variant="primary" disabled={s.outage === 'running'} onClick={s.startOutage}>
          {s.outage === 'running' ? `กำลังทดสอบ… ${left} วินาที` : '▶ เริ่มทดสอบคลาวด์ล่ม'}
        </Btn>
        {s.outage === 'pass' && <p className="mt-2 rounded-lg bg-emerald-500/15 p-2 text-sm text-emerald-100">✅ ผ่าน! คลาวด์ล่มแต่บอร์ดเปิดพัดลมเองได้</p>}
        {s.outage === 'fail' && <p className="mt-2 rounded-lg bg-rose-500/15 p-2 text-sm text-rose-100">❌ พัดลมไม่ทำงานระหว่างคลาวด์ล่ม ลองเปิด "กฎสำรองบนตัวบอร์ด" แล้วทดสอบใหม่</p>}
      </Section>
    </div>
  )
}
