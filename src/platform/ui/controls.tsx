/**
 * Controls for one cloud part. Used in the card that pops up when a part is tapped
 * and in the side panels: "tap the part, press the button". Each control appears
 * from the mission that introduces it onward.
 */
import type { ReactNode } from 'react'
import { Btn } from '../../ui/common'
import { BUDGET, MAX_SERVERS, PEAK_RPS, serversFor } from '../engine/cloud'
import type { DeviceId } from '../engine/missions'
import { usePlat } from '../store'

function Row({ label, children, ok }: { label: ReactNode; children: ReactNode; ok?: boolean }) {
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

function Toggle({ on, onSet, yes, no }: { on: boolean; onSet: (v: boolean) => void; yes: string; no: string }) {
  return (
    <>
      <button onClick={() => onSet(true)} aria-pressed={on} className={`min-h-11 rounded-xl px-3 text-sm font-bold ${on ? 'bg-teal-500 text-on-accent' : 'bg-white/10 hover:bg-white/20'}`}>
        {yes}
      </button>
      <button onClick={() => onSet(false)} aria-pressed={!on} className={`min-h-11 rounded-xl px-3 text-sm font-bold ${!on ? 'bg-slate-500 text-on-danger' : 'bg-white/10 hover:bg-white/20'}`}>
        {no}
      </button>
    </>
  )
}

function Stepper({ value, onSet, min, max, fmt = (v) => String(v), step = 1 }: { value: number; onSet: (v: number) => void; min: number; max: number; fmt?: (v: number) => string; step?: number }) {
  return (
    <>
      <button className="min-h-11 min-w-11 rounded-xl bg-white/10 text-lg font-bold disabled:opacity-40" disabled={value <= min} onClick={() => onSet(Math.max(min, +(value - step).toFixed(2)))} aria-label="ลด">
        −
      </button>
      <span className="min-w-12 text-center font-mono text-2xl font-extrabold">{fmt(value)}</span>
      <button className="min-h-11 min-w-11 rounded-xl bg-white/10 text-lg font-bold disabled:opacity-40" disabled={value >= max} onClick={() => onSet(Math.min(max, +(value + step).toFixed(2)))} aria-label="เพิ่ม">
        ＋
      </button>
    </>
  )
}

export function DeviceControls({ d, mission }: { d: DeviceId; mission: number }) {
  const s = usePlat()
  const c = s.cfg
  if (d === 'dns') return mission >= 2 ? <Row label="ผูกชื่อเว็บ nova-friends.app กับแอป" ok={c.dns}><Toggle on={c.dns} onSet={(v) => s.set({ dns: v })} yes="ผูกชื่อเว็บ" no="ยังไม่ผูก" /></Row> : null
  if (d === 'lb') return mission >= 3 ? <Row label="ตัวกระจายงาน (Load Balancer)" ok={c.lb}><Toggle on={c.lb} onSet={(v) => s.set({ lb: v })} yes="เปิด" no="ปิด" /></Row> : null
  if (d === 'db')
    return mission >= 2 ? (
      <>
        <Row label="ต่อแอปกับฐานข้อมูล" ok={c.dbLinked}>
          <Toggle on={c.dbLinked} onSet={(v) => s.set({ dbLinked: v })} yes="ต่อฐานข้อมูล" no="ยังไม่ต่อ" />
        </Row>
        {mission >= 5 && (
          <Row label="ไฟร์วอลล์: ใครเข้าฐานข้อมูลได้บ้าง" ok={c.dbPrivate}>
            <Toggle on={c.dbPrivate} onSet={(v) => s.set({ dbPrivate: v })} yes="🔒 เฉพาะเซิร์ฟเวอร์แอป" no="เปิดสู่อินเทอร์เน็ต" />
          </Row>
        )}
      </>
    ) : null
  if (d === 'shield')
    return mission >= 5 ? (
      <>
        <Row label="HTTPS: เข้ารหัสข้อมูลระหว่างมือถือกับแอป" ok={c.https}>
          <Toggle on={c.https} onSet={(v) => s.set({ https: v })} yes="🔒 เปิด HTTPS" no="ปิด" />
        </Row>
        <Row label="WAF: กรองบอทและคำขอโจมตี (60 บาท/วัน)" ok={c.waf}>
          <Toggle on={c.waf} onSet={(v) => s.set({ waf: v })} yes="🛡️ เปิด WAF" no="ปิด" />
        </Row>
      </>
    ) : (
      <p className="text-sm text-slate-300">🔒 ใช้งานได้ในภารกิจที่ 5</p>
    )
  if (d === 'cache') return mission >= 4 ? <Row label="แคช: ตอบคำถามที่ถามบ่อยแทนฐานข้อมูล" ok={c.cache}><Toggle on={c.cache} onSet={(v) => s.set({ cache: v })} yes="เปิดแคช" no="ปิด" /></Row> : null
  if (d === 'cdn') return mission >= 4 ? <Row label="CDN: ส่งรูปและคลิปจากเครื่องใกล้ผู้ใช้" ok={c.cdn}><Toggle on={c.cdn} onSet={(v) => s.set({ cdn: v })} yes="เปิด CDN" no="ปิด" /></Row> : null
  if (d === 'backup') return mission >= 6 ? <Row label="สำรองข้อมูลทุกคืน" ok={c.backup}><Toggle on={c.backup} onSet={(v) => s.set({ backup: v })} yes="เปิดสำรอง" no="ปิด" /></Row> : null
  if (d === 'monitor')
    return mission >= 6 ? (
      <Btn variant="primary" onClick={s.runTest}>
        ▶ จำลองวันเด็กทั้งวัน
      </Btn>
    ) : null
  if (d === 'servers') {
    if (mission < 3) return null
    const need = serversFor(c, PEAK_RPS, 0.75)
    return (
      <>
        {(mission < 6 || !c.autoscale) && (
          <Row label={`จำนวนเซิร์ฟเวอร์ (ช่วงพีคต้องการราว ${need} เครื่อง)`} ok={c.lb && c.servers >= need && (mission < 4 || c.servers <= 5)}>
            <Stepper value={c.servers} onSet={s.setServers} min={1} max={MAX_SERVERS} />
            {c.servers !== need && (
              <Btn variant="primary" onClick={() => s.setServers(need)}>
                ตั้ง {need} เครื่อง
              </Btn>
            )}
          </Row>
        )}
        {mission >= 6 && (
          <>
            <Row label="Autoscaling: เพิ่ม-ลดเครื่องเองตามจำนวนคน" ok={c.autoscale}>
              <Toggle on={c.autoscale} onSet={s.setAutoscale} yes="เปิด" no="ปิด (จำนวนคงที่)" />
            </Row>
            {c.autoscale && (
              <>
                <Row label="ขั้นต่ำ (เครื่อง)">
                  <Stepper value={c.asMin} onSet={(v) => s.set({ asMin: Math.min(v, c.asMax) })} min={1} max={MAX_SERVERS} />
                </Row>
                <Row label="สูงสุด (เครื่อง) · ยิ่งมากยิ่งรับคนได้ แต่อาจเกินงบ">
                  <Stepper value={c.asMax} onSet={(v) => s.set({ asMax: Math.max(v, c.asMin) })} min={1} max={MAX_SERVERS} />
                </Row>
                <Row label="เป้าหมายภาระต่อเครื่อง · ต่ำ = เผื่อเยอะ ปลอดภัยแต่แพง">
                  <Stepper value={c.asTarget} onSet={(v) => s.set({ asTarget: v })} min={0.5} max={0.95} step={0.05} fmt={(v) => `${Math.round(v * 100)}%`} />
                </Row>
              </>
            )}
            <Row label="ศูนย์ข้อมูล (โซน)" ok={c.zones === 2}>
              {([1, 2] as const).map((z) => (
                <button key={z} onClick={() => s.set({ zones: z })} aria-pressed={c.zones === z} className={`min-h-11 rounded-xl px-3 text-sm font-bold ${c.zones === z ? (z === 2 ? 'bg-teal-500 text-on-accent' : 'bg-amber-500 text-on-accent') : 'bg-white/10 hover:bg-white/20'}`}>
                  {z} โซน
                </button>
              ))}
            </Row>
          </>
        )}
      </>
    )
  }
  return null
}

export const budgetLine = () => `งบค่าคลาวด์ทั้งวัน ${BUDGET.toLocaleString()} บาท`
