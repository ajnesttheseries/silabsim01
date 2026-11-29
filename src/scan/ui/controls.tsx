/**
 * Controls for one part of the scan studio. Used in the card that pops up when a part
 * is tapped and in the side panels: "tap the part, press the button". Each control
 * appears from the mission that introduces it onward.
 */
import type { ReactNode } from 'react'
import { Btn } from '../../ui/common'
import type { DeviceId } from '../engine/missions'
import { BACKDROP_TH, DETAIL, LIGHT_TH, PHOTOS_GOOD, reconstruct, stepDeg, TEXTURE, type Backdrop, type Detail, type Lighting, type TextureRes } from '../engine/scan'
import { useScan } from '../store'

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

function Choice<T extends string | number>({ value, options, onSet, good }: { value: T; options: Array<[T, string]>; onSet: (v: T) => void; good: (v: T) => boolean }) {
  return (
    <>
      {options.map(([v, th]) => (
        <button key={String(v)} onClick={() => onSet(v)} aria-pressed={value === v} className={`min-h-11 rounded-xl px-3 text-sm font-bold ${value === v ? (good(v) ? 'bg-teal-500 text-on-accent' : 'bg-amber-500 text-on-accent') : 'bg-white/10 hover:bg-white/20'}`}>
          {th}
        </button>
      ))}
    </>
  )
}

/** The rebuilt model at a glance. */
export function ModelStats() {
  const c = useScan((s) => s.cfg)
  const r = reconstruct(c)
  const line = (ok: boolean, text: string) => (
    <li className={ok ? 'text-emerald-200' : 'text-amber-200'}>
      {ok ? '✅' : '⚠️'} {text}
    </li>
  )
  return (
    <ul className="space-y-1 rounded-xl bg-ink-800/70 p-2 text-xs">
      {line(r.coverage >= 0.99, `ครบ ${Math.round(r.coverage * 100)}% ของผิว${r.holes.length ? ` · รูโหว่: ${r.holes.join(', ')}` : ''}`)}
      {line(r.lostPhotos === 0, r.lostPhotos ? `${r.lostPhotos} รูปต่อไม่ติด (รูปห่างกัน ${Math.round(stepDeg(c))}°)` : `รูปทุกรูปต่อกันติด (ห่างกัน ${Math.round(stepDeg(c))}°)`)}
      {line(!r.textureIssue, r.textureIssue ?? 'สีสะอาด เหมือนของจริง')}
      {line(!r.junk, r.junk ? 'มีของบนโต๊ะลอยติดมา' : 'ไม่มีขยะรอบโมเดล')}
      {line(r.smoothOnPhone && r.detailKept, `${r.tris.toLocaleString()} สามเหลี่ยม · ${r.fileMb} MB${!r.detailKept ? ' · รายละเอียดหาย' : !r.smoothOnPhone ? ' · หนักเกินมือถือ' : ''}`)}
    </ul>
  )
}

export function DeviceControls({ d, mission }: { d: DeviceId; mission: number }) {
  const s = useScan()
  const c = s.cfg
  const r = reconstruct(c)
  if (d === 'phone')
    return mission >= 2 ? (
      <>
        <Row label="ถ่ายกี่ระดับรอบรองเท้า" ok={c.rings >= 3}>
          <Choice
            value={c.rings}
            onSet={(v) => s.set({ rings: v })}
            good={(v) => v >= 3}
            options={[
              [1, '1 ระดับ (กลาง)'],
              [2, '2 ระดับ (+ต่ำ)'],
              [3, '3 ระดับ (+บน)'],
            ]}
          />
        </Row>
        <Row label={`รูปต่อระดับ (ห่างกัน ${Math.round(stepDeg(c))}° · ควร ${PHOTOS_GOOD} รูปขึ้นไป)`} ok={r.lostPhotos === 0}>
          <Choice
            value={c.photosPerRing}
            onSet={(v) => s.set({ photosPerRing: v })}
            good={(v) => v >= PHOTOS_GOOD}
            options={[
              [8, '8'],
              [16, '16'],
              [24, '24'],
              [36, '36'],
            ]}
          />
        </Row>
      </>
    ) : null
  if (d === 'lights')
    return mission >= 3 ? (
      <Row label="แสงตอนถ่าย" ok={c.lighting === 'softbox'}>
        <Choice<Lighting> value={c.lighting} onSet={(v) => s.set({ lighting: v })} good={(v) => v === 'softbox'} options={(['flash', 'sun', 'softbox'] as Lighting[]).map((l) => [l, LIGHT_TH[l]])} />
      </Row>
    ) : null
  if (d === 'turntable')
    return mission >= 3 ? (
      <Row label="วางรองเท้าที่ไหน" ok={c.backdrop === 'plain'}>
        <Choice<Backdrop> value={c.backdrop} onSet={(v) => s.set({ backdrop: v })} good={(v) => v === 'plain'} options={(['cluttered', 'plain'] as Backdrop[]).map((b) => [b, BACKDROP_TH[b]])} />
      </Row>
    ) : null
  if (d === 'pc')
    return mission >= 4 ? (
      <>
        <Row label="ความละเอียดโมเดล (จำนวนสามเหลี่ยม)" ok={r.detailKept && c.detail !== 'raw'}>
          <Choice<Detail> value={c.detail} onSet={(v) => s.set({ detail: v })} good={(v) => v === 'medium'} options={(['raw', 'medium', 'low'] as Detail[]).map((x) => [x, `${DETAIL[x].th} ${(DETAIL[x].tris / 1000).toLocaleString()}k`])} />
        </Row>
        <Row label="ขนาดภาพสี (Texture)" ok={c.texture !== '4k'}>
          <Choice<TextureRes> value={c.texture} onSet={(v) => s.set({ texture: v })} good={(v) => v !== '4k'} options={(['4k', '2k', '1k'] as TextureRes[]).map((x) => [x, `${TEXTURE[x].th} · ${TEXTURE[x].mb} MB`])} />
        </Row>
        <ModelStats />
      </>
    ) : (
      <p className="text-sm text-slate-300">คอมพิวเตอร์สร้างโมเดลให้อัตโนมัติทุกครั้งที่ถ่ายใหม่ (ตั้งค่าขนาดได้ในภารกิจที่ 4)</p>
    )
  if (d === 'marker')
    return mission >= 5 ? (
      <Row label="ป้ายวัดขนาดข้างรองเท้า" ok={c.scaleMarker}>
        <Choice<string> value={c.scaleMarker ? 'on' : 'off'} onSet={(v) => s.set({ scaleMarker: v === 'on' })} good={(v) => v === 'on'} options={[['on', '📏 วางป้าย'], ['off', 'ไม่วาง']]} />
      </Row>
    ) : null
  if (d === 'customer')
    return mission >= 5 ? (
      <Btn variant="primary" onClick={s.runTest}>
        ▶ จำลองลูกค้า 5 คน
      </Btn>
    ) : null
  if (d === 'twin') return <ModelStats />
  return null
}
