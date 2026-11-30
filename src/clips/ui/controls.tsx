/**
 * Controls for one part of NOVA Clips. Used in the card that pops up when a part is tapped
 * and in the side panels: "tap the part, press the button". Each control appears from the
 * mission that introduces it onward.
 */
import type { ReactNode } from 'react'
import { Btn } from '../../ui/common'
import { evaluate, REC_TH, type ClipsCfg, type Recommender } from '../engine/clips'
import type { DeviceId } from '../engine/missions'
import { useClips } from '../store'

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

type Flag = Exclude<keyof ClipsCfg, 'recommender'>
function Switch({ k, label, yes, from, mission }: { k: Flag; label: string; yes: string; from: number; mission: number }) {
  const s = useClips()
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
  const s = useClips()
  const c = s.cfg
  const r = evaluate(c)
  if (d === 'data')
    return (
      <>
        <Switch k="events" label="เก็บข้อมูลการดู (ดูจบ เลื่อนผ่าน กดถูกใจ)" yes="📥 เปิด" from={2} mission={mission} />
        <Switch k="anonymize" label="ตัดชื่อและเบอร์โทรออกจากข้อมูล" yes="🕶️ ตัดออก" from={2} mission={mission} />
      </>
    )
  if (d === 'dashboard') return <Switch k="dashboard" label="แดชบอร์ดให้ทีมอ่าน" yes="📊 เปิด" from={2} mission={mission} />
  if (d === 'ai')
    return mission >= 3 ? (
      <>
        <Row label={`วิธีเลือกคลิป (ดูเฉลี่ย ${r.minutes} นาที/วัน)`} ok={c.recommender === 'personal' && r.aiHasData}>
          {(['latest', 'popular', 'personal'] as Recommender[]).map((x) => (
            <button key={x} onClick={() => s.set({ recommender: x })} aria-pressed={c.recommender === x} className={`min-h-11 rounded-xl px-3 text-sm font-bold ${c.recommender === x ? (x === 'personal' ? 'bg-teal-500 text-on-accent' : 'bg-amber-500 text-on-accent') : 'bg-white/10 hover:bg-white/20'}`}>
              {REC_TH[x]}
            </button>
          ))}
        </Row>
        {c.recommender === 'personal' && !r.aiHasData && <p className="text-xs text-amber-200">⚠️ ยังไม่ได้เก็บข้อมูลการดู AI จึงไม่รู้ว่าใครชอบอะไร</p>}
        <Switch k="diversity" label={`ผสมเรื่องใหม่ ๆ (ตอนนี้คลิปแนวเดียว ${Math.round(r.sameTopic * 100)}%)`} yes="🌈 เปิด" from={3} mission={mission} />
        <Switch k="coldStart" label="ผู้ใช้ใหม่เริ่มจากคลิปยอดนิยม" yes="🆕 เปิด" from={5} mission={mission} />
      </>
    ) : null
  if (d === 'moderation') return <Switch k="moderation" label="AI ตรวจคลิปก่อนเผยแพร่" yes="🛡️ เปิด" from={4} mission={mission} />
  if (d === 'reviewer') return <Switch k="humanReview" label="ส่งคลิปที่ AI ไม่แน่ใจให้คนตรวจ" yes="🧑‍💼 เปิด" from={4} mission={mission} />
  if (d === 'feed')
    return mission >= 5 ? (
      <Btn variant="primary" onClick={s.runTest}>
        ▶ จำลองสัปดาห์สอบ
      </Btn>
    ) : null
  return null
}
