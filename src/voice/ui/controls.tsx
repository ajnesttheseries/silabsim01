/**
 * Controls for one part of the voice lamp. Used in the card that pops up when a part
 * is tapped and in the side panels: "tap the part, press the button". Each control
 * appears from the mission that introduces it onward.
 */
import type { ReactNode } from 'react'
import { Btn } from '../../ui/common'
import type { DeviceId } from '../engine/missions'
import { BACKGROUND_TH, BOARD_KB, CLIPS_GOOD, CLIPS_MAX, CLOUD_MS, MODELS, SPEAKER_TH, staleModel, type Background, type ModelSize, type Speaker } from '../engine/voice'
import { useVoice } from '../store'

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

function Clips({ n, onSet, label }: { n: number; onSet: (v: number) => void; label: string }) {
  return (
    <Row label={`${label}: ${n}/${CLIPS_GOOD} คลิป`} ok={n >= CLIPS_GOOD}>
      <Stepper value={n} onSet={onSet} min={0} max={CLIPS_MAX} step={10} />
      {n < CLIPS_GOOD && (
        <Btn variant="primary" onClick={() => onSet(CLIPS_GOOD)}>
          🎙️ อัดให้ครบ {CLIPS_GOOD}
        </Btn>
      )}
    </Row>
  )
}

/** which speaker groups / background sounds each mission introduces */
const SPEAKER_FROM: Record<Speaker, number> = { kid: 2, adult: 2, elder: 5 }
const BG_FROM: Record<Background, number> = { tv: 2, chat: 2, music: 4 }

export function DeviceControls({ d, mission }: { d: DeviceId; mission: number }) {
  const s = useVoice()
  const c = s.cfg
  const stale = staleModel(c, s.trained)
  if (d === 'mic')
    return mission >= 2 ? (
      <>
        {(Object.keys(SPEAKER_FROM) as Speaker[])
          .filter((w) => mission >= SPEAKER_FROM[w])
          .map((w) => (
            <Clips key={w} label={`🗣️ ${SPEAKER_TH[w]} พูด "เฮ้ไบต์ เปิดไฟ"`} n={c.rec[w]} onSet={(v) => s.setRec(w, v)} />
          ))}
      </>
    ) : null
  if (d === 'tv')
    return mission >= 2 ? (
      <>
        {(Object.keys(BG_FROM) as Background[])
          .filter((b) => mission >= BG_FROM[b])
          .map((b) => (
            <Clips key={b} label={`🔇 ${BACKGROUND_TH[b]} (ไม่ใช่คำสั่ง)`} n={c.bg[b]} onSet={(v) => s.setBg(b, v)} />
          ))}
      </>
    ) : null
  if (d === 'laptop')
    return mission >= 3 ? (
      <>
        <Row label={`ขนาดโมเดล (บอร์ดมีที่ ${BOARD_KB} KB)`} ok={MODELS[c.model].kb <= BOARD_KB && c.model !== 'tiny'}>
          {(Object.keys(MODELS) as ModelSize[]).map((m) => (
            <button key={m} onClick={() => s.set({ model: m })} aria-pressed={c.model === m} className={`min-h-11 rounded-xl px-3 text-sm font-bold ${c.model === m ? (MODELS[m].kb > BOARD_KB ? 'bg-amber-500 text-on-accent' : 'bg-teal-500 text-on-accent') : 'bg-white/10 hover:bg-white/20'}`}>
              {MODELS[m].th} · {MODELS[m].kb.toLocaleString()} KB
            </button>
          ))}
        </Row>
        <Row label="จำนวนรอบฝึก (พอดีอยู่ที่ราว 15–40)" ok={c.epochs >= 15 && c.epochs <= 40}>
          <Stepper value={c.epochs} onSet={(v) => s.set({ epochs: v })} min={5} max={60} step={5} />
        </Row>
        {mission >= 5 && (
          <Row label="ผสมเสียงรบกวนลงในข้อมูลฝึก (Data augmentation)" ok={c.noiseAug}>
            <button onClick={() => s.set({ noiseAug: true })} aria-pressed={c.noiseAug} className={`min-h-11 rounded-xl px-3 text-sm font-bold ${c.noiseAug ? 'bg-teal-500 text-on-accent' : 'bg-white/10 hover:bg-white/20'}`}>
              🔊 เปิด
            </button>
            <button onClick={() => s.set({ noiseAug: false })} aria-pressed={!c.noiseAug} className={`min-h-11 rounded-xl px-3 text-sm font-bold ${!c.noiseAug ? 'bg-slate-500 text-on-danger' : 'bg-white/10 hover:bg-white/20'}`}>
              ปิด
            </button>
          </Row>
        )}
        <Row label={stale ? (s.trained ? 'ข้อมูลเปลี่ยนแล้ว ต้องฝึกใหม่' : 'ยังไม่ได้ฝึก') : 'AI ฝึกกับข้อมูลล่าสุดแล้ว'} ok={!stale}>
          <Btn variant="primary" onClick={s.train}>
            🧠 ฝึก AI
          </Btn>
        </Row>
      </>
    ) : null
  if (d === 'board')
    return mission >= 4 ? (
      <>
        <Row label="ความมั่นใจก่อนเปิดไฟ (พอดีอยู่ที่ราว 0.7–0.85)" ok={c.threshold >= 0.7 && c.threshold <= 0.85}>
          <Stepper value={c.threshold} onSet={(v) => s.set({ threshold: v })} min={0.5} max={0.95} step={0.05} fmt={(v) => v.toFixed(2)} />
        </Row>
        {mission >= 5 && (
          <Row label="AI ทำงานที่ไหน" ok={c.deploy === 'edge'}>
            <button onClick={() => s.set({ deploy: 'edge' })} aria-pressed={c.deploy === 'edge'} className={`min-h-11 rounded-xl px-3 text-sm font-bold ${c.deploy === 'edge' ? 'bg-teal-500 text-on-accent' : 'bg-white/10 hover:bg-white/20'}`}>
              📟 บนบอร์ด (Edge)
            </button>
            <button onClick={() => s.set({ deploy: 'cloud' })} aria-pressed={c.deploy === 'cloud'} className={`min-h-11 rounded-xl px-3 text-sm font-bold ${c.deploy === 'cloud' ? 'bg-amber-500 text-on-accent' : 'bg-white/10 hover:bg-white/20'}`}>
              ☁️ บนคลาวด์
            </button>
          </Row>
        )}
      </>
    ) : (
      <p className="text-sm text-slate-300">🔒 ตั้งค่าได้ในภารกิจที่ 4</p>
    )
  if (d === 'router') return <p className="text-sm text-slate-300">ถ้าใช้ AI บนคลาวด์ เสียงต้องเดินทางผ่าน Wi-Fi ขึ้นไป ใช้เวลาราว {CLOUD_MS} ms และใช้ไม่ได้เมื่อเน็ตล่ม</p>
  if (d === 'screen')
    return mission >= 5 ? (
      <Btn variant="primary" onClick={s.runTest}>
        ▶ จำลองหนึ่งวัน
      </Btn>
    ) : null
  return null
}
