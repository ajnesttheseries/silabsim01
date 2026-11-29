/**
 * Controls for one part of the photo booth. Used in the card that pops up when a part
 * is tapped and in the side panels: "tap the part, press the button". Each control
 * appears from the mission that introduces it onward.
 */
import type { ReactNode } from 'react'
import { Btn } from '../../ui/common'
import type { BoothCfg } from '../engine/booth'
import type { DeviceId } from '../engine/missions'
import { useBooth } from '../store'

export function Row({ label, children, ok }: { label: ReactNode; children: ReactNode; ok?: boolean }) {
  return (
    <div className={`rounded-xl border p-2 ${ok === undefined ? 'border-white/10' : ok ? 'border-emerald-400/50 bg-emerald-950/30' : 'border-amber-400/60 bg-amber-950/25'}`}>
      <p className="mb-1 text-xs font-semibold text-slate-200">
        {ok !== undefined && (ok ? '✅ ' : '👉 ')}
        {label}
      </p>
      <div className="flex flex-wrap items-center gap-1.5">{children}</div>
    </div>
  )
}

function Switch({ k, label, yes, from, mission }: { k: keyof BoothCfg; label: string; yes: string; from: number; mission: number }) {
  const s = useBooth()
  if (mission < from) return null
  const on = s.cfg[k]
  return (
    <Row label={label} ok={on}>
      <button onClick={() => s.set({ [k]: true })} aria-pressed={on} className={`min-h-11 rounded-xl px-3 text-sm font-bold ${on ? 'bg-teal-500 text-on-accent' : 'bg-white/10 hover:bg-white/20'}`}>
        {yes}
      </button>
      <button onClick={() => s.set({ [k]: false })} aria-pressed={!on} className={`min-h-11 rounded-xl px-3 text-sm font-bold ${!on ? 'bg-slate-500 text-on-danger' : 'bg-white/10 hover:bg-white/20'}`}>
        ปิด
      </button>
    </Row>
  )
}

export function DeviceControls({ d, mission }: { d: DeviceId; mission: number }) {
  const s = useBooth()
  if (d === 'aibox')
    return mission >= 2 ? (
      <>
        <Switch k="faceAI" label="AI หาใบหน้าและนับคน" yes="🤖 เปิด" from={2} mission={mission} />
        <Switch k="smileShutter" label="ถ่ายเมื่อ AI เห็นทุกคนยิ้ม" yes="😁 เปิด" from={3} mission={mission} />
        <Switch k="fallback" label="ทางสำรอง: AI ไม่เห็นหน้า → นับถอยหลัง 3-2-1" yes="⏱️ เปิด" from={4} mission={mission} />
      </>
    ) : null
  if (d === 'screen')
    return mission >= 2 ? (
      <>
        <Switch k="autoLayout" label="เลือกกรอบตามจำนวนคน (3 คนขึ้นไป = แนวนอน)" yes="🖼️ เปิด" from={2} mission={mission} />
        <Switch k="coach" label="จอบอกลูกค้าว่าต้องทำอะไร" yes="💬 เปิด" from={4} mission={mission} />
      </>
    ) : null
  if (d === 'flash') return <Switch k="flashSync" label="ต่อสัญญาณให้แฟลชยิงพร้อมชัตเตอร์" yes="⚡ ต่อสัญญาณ" from={3} mission={mission} />
  if (d === 'payment') return <Switch k="payLink" label="ต่อเครื่องจ่ายเงิน QR เข้ากับตู้" yes="💳 ต่อแล้ว" from={5} mission={mission} />
  if (d === 'cloud') return <Switch k="autoDelete" label="ลบรูปบนเซิร์ฟเวอร์เองใน 24 ชั่วโมง" yes="🗑️ เปิด" from={5} mission={mission} />
  if (d === 'aiview')
    return mission >= 5 ? (
      <Btn variant="primary" onClick={s.runTest}>
        ▶ จำลองวันเสาร์
      </Btn>
    ) : null
  return null
}
