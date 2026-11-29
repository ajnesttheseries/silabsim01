/**
 * Controls for one part of the streamer room. Used in the card that pops up when a part
 * is tapped and in the side panels: "tap the part, press the button". Each control
 * appears from the mission that introduces it onward.
 */
import type { ReactNode } from 'react'
import { Btn } from '../../ui/common'
import type { DeviceId } from '../engine/missions'
import { FACE_MAX, FACE_MIN, faceLight, faceOk, IDLE_MUSIC_MIN, musicWhileTalking, PHASE_TH, PHASES, QUALITIES, QUALITY, TALK_MUSIC_MAX, UPLOAD_MBPS, type Background } from '../engine/stream'
import { useStream } from '../store'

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

function Stepper({ value, onSet, min, max, step = 10 }: { value: number; onSet: (v: number) => void; min: number; max: number; step?: number }) {
  return (
    <>
      <button className="min-h-11 min-w-11 rounded-xl bg-white/10 text-lg font-bold disabled:opacity-40" disabled={value <= min} onClick={() => onSet(Math.max(min, value - step))} aria-label="ลด">
        −
      </button>
      <span className="min-w-12 text-center font-mono text-2xl font-extrabold">{value}</span>
      <button className="min-h-11 min-w-11 rounded-xl bg-white/10 text-lg font-bold disabled:opacity-40" disabled={value >= max} onClick={() => onSet(Math.min(max, value + step))} aria-label="เพิ่ม">
        ＋
      </button>
    </>
  )
}

/** Face brightness through the afternoon, under a cloud and in the evening. */
export function FaceMeter() {
  const c = useStream((s) => s.cfg)
  return (
    <div className="grid grid-cols-3 gap-1.5">
      {PHASES.map((p) => {
        const f = faceLight(c, p)
        const ok = faceOk(f)
        return (
          <div key={p} className={`rounded-lg p-1.5 text-center ${ok ? 'bg-emerald-900/40' : 'bg-amber-900/40'}`}>
            <p className="text-[11px] text-slate-300">{PHASE_TH[p]}</p>
            <p className={`font-mono text-lg font-extrabold ${ok ? 'text-emerald-300' : 'text-amber-300'}`}>{Math.round(f)}</p>
            <p className="text-[10px] text-slate-400">{ok ? 'พอดี' : f < FACE_MIN ? 'มืดไป' : 'จ้าไป'}</p>
          </div>
        )
      })}
      <p className="col-span-3 text-[11px] text-slate-400">ความสว่างหน้าที่พอดี {FACE_MIN}–{FACE_MAX}</p>
    </div>
  )
}

export function DeviceControls({ d, mission }: { d: DeviceId; mission: number }) {
  const s = useStream()
  const c = s.cfg
  if (d === 'sensor' || d === 'ring')
    return mission >= 2 ? (
      <>
        <Row label="เซนเซอร์แสงปรับไฟวงแหวนอัตโนมัติ" ok={c.autoLight}>
          <Toggle on={c.autoLight} onSet={(v) => s.set({ autoLight: v })} yes="💡 ปรับอัตโนมัติ" no="ตั้งเอง" />
        </Row>
        {!c.autoLight && (
          <Row label="ความสว่างไฟวงแหวน (ตั้งเอง)">
            <Stepper value={c.light} onSet={(v) => s.set({ light: v })} min={0} max={100} />
          </Row>
        )}
        <FaceMeter />
      </>
    ) : null
  if (d === 'mic')
    return mission >= 3 ? (
      <Row label="AI ตัดเสียงรบกวน (พัดลม คีย์บอร์ด รถ)" ok={c.noiseAI}>
        <Toggle on={c.noiseAI} onSet={(v) => s.set({ noiseAI: v })} yes="🎙️ เปิด AI" no="ปิด" />
      </Row>
    ) : null
  if (d === 'pc')
    return mission >= 3 ? (
      <>
        <Row label={`ลดเพลงอัตโนมัติตอนพูด (ตอนพูดเพลงดัง ${musicWhileTalking(c)})`} ok={musicWhileTalking(c) <= TALK_MUSIC_MAX}>
          <Toggle on={c.ducking} onSet={(v) => s.set({ ducking: v })} yes="🎚️ เปิด" no="ปิด" />
        </Row>
        <Row label={`ความดังเพลงพื้นหลัง (ตอนไม่พูดควร ${IDLE_MUSIC_MIN} ขึ้นไป)`} ok={c.music >= IDLE_MUSIC_MIN}>
          <Stepper value={c.music} onSet={(v) => s.set({ music: v })} min={0} max={100} />
        </Row>
      </>
    ) : null
  if (d === 'camera')
    return mission >= 4 ? (
      <Row label="กล้อง AI ตามใบหน้า" ok={c.autoFrame}>
        <Toggle on={c.autoFrame} onSet={(v) => s.set({ autoFrame: v })} yes="🎯 เปิด" no="ตั้งนิ่ง" />
      </Row>
    ) : null
  if (d === 'poster')
    return mission >= 4 ? (
      <Row label="ฉากหลังที่คนดูเห็น" ok={c.background === 'blur' || (c.background === 'virtual' && faceOk(faceLight(c, 'evening')))}>
        {(
          [
            ['none', 'ห้องจริง'],
            ['blur', '🌫️ เบลอ'],
            ['virtual', '🌌 ฉากเสมือน'],
          ] as Array<[Background, string]>
        ).map(([b, th]) => (
          <button key={b} onClick={() => s.set({ background: b })} aria-pressed={c.background === b} className={`min-h-11 rounded-xl px-3 text-sm font-bold ${c.background === b ? (b === 'none' ? 'bg-amber-500 text-on-accent' : 'bg-teal-500 text-on-accent') : 'bg-white/10 hover:bg-white/20'}`}>
            {th}
          </button>
        ))}
      </Row>
    ) : null
  if (d === 'router')
    return mission >= 5 ? (
      <>
        <Row label="ปรับความชัดอัตโนมัติตามความเร็วเน็ต" ok={c.adaptive}>
          <Toggle on={c.adaptive} onSet={(v) => s.set({ adaptive: v })} yes="📶 เปิด" no="ล็อกความชัด" />
        </Row>
        <Row label={`ความชัดสูงสุด (เน็ตบ้านส่งได้ ${UPLOAD_MBPS} Mbps)`}>
          {QUALITIES.map((q) => (
            <button key={q} onClick={() => s.set({ quality: q })} aria-pressed={c.quality === q} className={`min-h-11 rounded-xl px-2 text-xs font-bold ${c.quality === q ? 'bg-fuchsia-500 text-on-accent' : 'bg-white/10 hover:bg-white/20'}`}>
              {QUALITY[q].th} · {QUALITY[q].mbps} Mbps
            </button>
          ))}
        </Row>
      </>
    ) : (
      <p className="text-sm text-slate-300">เน็ตบ้านส่งไลฟ์ได้ {UPLOAD_MBPS} Mbps (ตั้งค่าได้ในภารกิจที่ 5)</p>
    )
  if (d === 'preview')
    return mission >= 5 ? (
      <Btn variant="primary" onClick={s.runTest}>
        ▶ จำลองไลฟ์ 1 ชั่วโมง
      </Btn>
    ) : null
  return null
}
