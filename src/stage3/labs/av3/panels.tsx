/** AV Stage 3 panels: design the light (simulation), measure the real thing, run the show. */
import { useMemo, type MouseEvent } from 'react'
import { Btn, Fold, Section } from '../../../ui/common'
import { useDevice } from '../../link/device'
import { adcToLux } from '../../link/protocol'
import {
  AREA,
  BEAM_DEG,
  FIXTURE_COLORS,
  grid,
  heatColor,
  K,
  luxAt,
  METER,
  metrics,
  mixColor,
  modelError,
  POWERS,
  preRollFor,
  reportItems,
  SHOW_LIMIT_MS,
  SPEC,
  STAGE,
  TRUSS,
  type Fixture,
} from './sim'
import { MAX_FIXTURES, useAv3 } from './state'

/** 20 SVG units per metre; the back of the stage is at the top, the audience and truss at the bottom */
const PX = 20
const sx = (x: number) => x * PX
const sy = (y: number) => (STAGE.d - y) * PX

function Swatch({ color, size = 'h-6 w-6', label }: { color: string; size?: string; label: string }) {
  return <span role="img" aria-label={label} className={`inline-block shrink-0 rounded-md border border-white/25 ${size}`} style={{ background: color }} />
}

function OkMark({ ok }: { ok: boolean }) {
  return <span className={ok ? 'font-bold text-emerald-300' : 'font-bold text-rose-300'}>{ok ? '✓ ผ่าน' : '✗ ยังไม่ผ่าน'}</span>
}

function Heatmap({ fixtures }: { fixtures: Fixture[] }) {
  const probe = useAv3((s) => s.probe)
  const setProbe = useAv3((s) => s.setProbe)
  const g = useMemo(() => grid(fixtures), [fixtures])
  const cw = STAGE.w / STAGE.nx
  const ch = STAGE.d / STAGE.ny
  const W = STAGE.w * PX
  const H = (STAGE.d - TRUSS.y) * PX + 8
  const onClick = (e: MouseEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    const x = ((e.clientX - r.left) / r.width) * W
    const y = ((e.clientY - r.top) / r.height) * H
    if (y > STAGE.d * PX) return
    setProbe({ x: Math.round((x / PX) * 10) / 10, y: Math.round((STAGE.d - y / PX) * 10) / 10 })
  }
  const probeLux = probe ? Math.round(luxAt(fixtures, probe.x, probe.y)) : null
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full cursor-crosshair touch-manipulation rounded-xl" role="img" aria-label="แผนที่ความสว่างบนเวที มองจากด้านบน" onClick={onClick}>
        {g.map((row, j) => row.map((v, i) => <rect key={`${i}-${j}`} x={i * cw * PX} y={sy((j + 1) * ch)} width={cw * PX + 0.3} height={ch * PX + 0.3} fill={heatColor(v)} />))}
        <rect x={sx(AREA.x0)} y={sy(AREA.y1)} width={(AREA.x1 - AREA.x0) * PX} height={(AREA.y1 - AREA.y0) * PX} fill="none" stroke="#f0abfc" strokeWidth={0.8} strokeDasharray="3 2" />
        <text x={sx(AREA.x0) + 2} y={sy(AREA.y1) + 6} fontSize={5} fill="#f5d0fe">
          พื้นที่แสดง
        </text>
        {/* the light meter spot */}
        <circle cx={sx(METER.x)} cy={sy(METER.y)} r={2.6} fill="none" stroke="#22d3ee" strokeWidth={1} />
        {/* truss and fixtures */}
        <line x1={0} x2={W} y1={sy(TRUSS.y)} y2={sy(TRUSS.y)} stroke="#94a3b8" strokeWidth={1.5} />
        {fixtures.map((f) => (
          <g key={f.id}>
            <line x1={sx(f.x)} y1={sy(TRUSS.y)} x2={sx(f.aimX)} y2={sy(f.aimY)} stroke={f.color} strokeWidth={0.6} strokeDasharray="2 1.5" opacity={0.8} />
            <circle cx={sx(f.x)} cy={sy(TRUSS.y)} r={3} fill={f.color} stroke="#0b1224" strokeWidth={0.8} />
          </g>
        ))}
        {probe && (
          <g>
            <circle cx={sx(probe.x)} cy={sy(probe.y)} r={2} fill="#fff" stroke="#000" strokeWidth={0.6} />
          </g>
        )}
      </svg>
      <div className="mt-1 flex items-center gap-2 text-[11px] text-slate-400">
        <span>0</span>
        <span className="h-2 flex-1 rounded-full" style={{ background: `linear-gradient(90deg, ${[0, 150, 300, 450, 600].map((v) => heatColor(v)).join(',')})` }} />
        <span>600+ lux</span>
      </div>
      <p className="mt-1 text-xs text-slate-300">แตะบนแผนที่เพื่ออ่านค่าความสว่าง · วงฟ้า = จุดวางเครื่องวัดแสง · ด้านล่าง = ราวแขวนไฟ (สูง 6 เมตร)</p>
      {probe && probeLux !== null && (
        <p className="mt-1 rounded-lg bg-ink-800/70 px-2 py-1 font-mono text-sm text-fuchsia-100">
          📍 ตรงนี้สว่าง ≈ {probeLux} lux
        </p>
      )}
    </div>
  )
}

function FixtureCard({ f, n }: { f: Fixture; n: number }) {
  const update = useAv3((s) => s.updateFixture)
  const remove = useAv3((s) => s.removeFixture)
  return (
    <li className="rounded-xl border border-white/10 p-2">
      <div className="flex flex-wrap items-center gap-2">
        <Swatch color={f.color} label={`สีไฟ ${f.color}`} />
        <span className="text-sm font-semibold text-white">ไฟดวงที่ {n}</span>
        <span className="flex-1" />
        {POWERS.map((p) => (
          <Btn key={p} variant={f.power === p ? 'primary' : 'soft'} className="!px-2" onClick={() => update(f.id, { power: p })}>
            {p} W
          </Btn>
        ))}
        <Btn className="!px-2" onClick={() => remove(f.id)} aria-label={`เอาไฟดวงที่ ${n} ออก`}>
          ✕
        </Btn>
      </div>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <label className="text-xs text-slate-300">
          ตำแหน่งบนราว {f.x.toFixed(1)} ม.
          <input type="range" min={0} max={STAGE.w} step={0.1} value={f.x} onChange={(e) => update(f.id, { x: Number(e.target.value), aimX: Number(e.target.value) })} className="w-full accent-fuchsia-400" />
        </label>
        <label className="text-xs text-slate-300">
          เล็งลึกเข้าไป {f.aimY.toFixed(1)} ม.
          <input type="range" min={0} max={STAGE.d} step={0.1} value={f.aimY} onChange={(e) => update(f.id, { aimY: Number(e.target.value) })} className="w-full accent-fuchsia-400" />
        </label>
      </div>
      <div className="mt-1 flex flex-wrap gap-1.5">
        {FIXTURE_COLORS.map((c) => (
          <button key={c} className={`h-9 w-9 rounded-lg border ${f.color === c ? 'border-white ring-2 ring-fuchsia-300' : 'border-white/20'}`} style={{ background: c }} onClick={() => update(f.id, { color: c })} aria-label={`เปลี่ยนสีเป็น ${c}`} />
        ))}
      </div>
    </li>
  )
}

export function DesignPanel() {
  const fixtures = useAv3((s) => s.fixtures)
  const evalPass = useAv3((s) => s.evalPass)
  const { addFixture, spread, allPower, evaluate } = useAv3.getState()
  const m = useMemo(() => metrics(fixtures), [fixtures])
  const rows: Array<[string, string, string, boolean]> = [
    ['ความสว่างเฉลี่ย', `${Math.round(m.avg)} lux`, `≥ ${SPEC.avg}`, m.ok.avg],
    ['ความสม่ำเสมอ (ต่ำสุด ÷ เฉลี่ย)', m.uni.toFixed(2), `≥ ${SPEC.uni}`, m.ok.uni],
    ['กำลังไฟรวม', `${m.power} W`, `≤ ${SPEC.power}`, m.ok.power],
  ]
  return (
    <div className="space-y-3">
      <Section title="🗺️ แผนที่ความสว่างบนเวที">
        <Heatmap fixtures={fixtures} />
      </Section>
      <Section title="📋 เทียบกับสเปก" right={m.pass ? <span className="text-xs font-bold text-emerald-300">ผ่านครบ ✓</span> : undefined}>
        {fixtures.length === 0 ? (
          <p className="text-sm text-slate-300">ยังไม่มีไฟ เพิ่มไฟเวทีด้านล่างก่อน</p>
        ) : (
          <table className="w-full text-sm">
            <tbody>
              {rows.map(([name, val, spec, ok]) => (
                <tr key={name} className="border-b border-white/5">
                  <td className="py-1 text-slate-300">{name}</td>
                  <td className="py-1 text-right font-mono text-white">{val}</td>
                  <td className="py-1 pl-2 text-right text-xs text-slate-400">{spec}</td>
                  <td className="py-1 pl-2 text-right">{ok ? '✅' : '❌'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <div className="mt-2 flex flex-wrap gap-2">
          <Btn disabled={fixtures.length === 0} onClick={spread}>
            ↔ กระจายไฟให้ทั่ว
          </Btn>
          <Btn disabled={fixtures.length === 0} onClick={() => allPower(200)}>
            ⚡ 200 W ทุกดวง
          </Btn>
          <Btn variant={evalPass ? 'success' : 'primary'} disabled={fixtures.length === 0} onClick={evaluate}>
            {evalPass ? '✅ ประเมินผ่านแล้ว' : '🧾 ประเมินกับสเปก'}
          </Btn>
        </div>
      </Section>
      <Section
        title={`💡 ไฟเวที (${fixtures.length}/${MAX_FIXTURES})`}
        right={
          <Btn variant="primary" disabled={fixtures.length >= MAX_FIXTURES} onClick={addFixture}>
            ➕ เพิ่มไฟ
          </Btn>
        }
      >
        {fixtures.length === 0 && <p className="text-sm text-slate-300">กด "เพิ่มไฟ" เพื่อแขวนไฟดวงแรกบนราว</p>}
        <ul className="space-y-2">
          {fixtures.map((f, i) => (
            <FixtureCard key={f.id} f={f} n={i + 1} />
          ))}
        </ul>
        {fixtures.length > 0 && (
          <p className="mt-2 flex items-center gap-2 text-xs text-slate-300">
            สีที่ผสมกันบนเวที <Swatch color={m.mix} size="h-5 w-5" label={`สีผสม ${m.mix}`} /> <span className="font-mono">{m.mix}</span>
          </p>
        )}
      </Section>
      <Fold summary="🧮 แบบจำลองคำนวณอย่างไร">
        <ul className="list-disc space-y-1 pl-4 text-sm text-slate-200">
          <li>ความสว่าง (lux) = ความเข้มแสง × cos(มุมตกกระทบ) ÷ ระยะทาง²</li>
          <li>{`ความเข้มแสง = กำลังไฟ × ${K} cd/W และลดลงนอกแนวลำแสง (มุมลำแสง ${BEAM_DEG}°)`}</li>
          <li>ไฟอยู่ไกลขึ้น 2 เท่า สว่างลดเหลือ 1/4 (กฎกำลังสองผกผัน) แต่ลำแสงกว้างขึ้น</li>
          <li>เวทีถูกแบ่งเป็นตาราง 16 × 8 จุด แล้วคิดค่าเฉลี่ยและค่าต่ำสุดเฉพาะในพื้นที่แสดง 6 × 3 เมตร</li>
        </ul>
      </Fold>
    </div>
  )
}

export function MeasurePanel() {
  const fixtures = useAv3((s) => s.fixtures)
  const confirmed = useAv3((s) => s.confirmed)
  const meas = useAv3((s) => s.meas)
  const measuring = useAv3((s) => s.measuring)
  const k = useAv3((s) => s.k)
  const { sendMix, measure, doCalibrate } = useAv3.getState()
  const kit = useDevice((s) => s.state)
  const mix = mixColor(fixtures)
  const onStrip = kit.rgb === mix && fixtures.length > 0
  const m = useMemo(() => metrics(fixtures), [fixtures])
  const top = meas ? Math.max(meas.lux, meas.predicted, 1) : 1
  return (
    <div className="space-y-3">
      <Section title="1. ส่งสีของแบบไปที่แถบไฟจริง">
        <div className="flex items-center gap-3 text-sm text-slate-200">
          <span className="flex items-center gap-1">
            แบบ <Swatch color={mix} label={`สีของแบบ ${mix}`} />
          </span>
          <span aria-hidden>→</span>
          <span className="flex items-center gap-1">
            แถบไฟจริง <Swatch color={kit.rgb} label={`สีแถบไฟจริง ${kit.rgb}`} />
          </span>
          {onStrip && <span className="text-emerald-300">✓ บอร์ดยืนยันแล้ว</span>}
        </div>
        <Btn variant="primary" className="mt-2" disabled={fixtures.length === 0} onClick={sendMix}>
          🌈 ส่งสีไปที่แถบไฟ
        </Btn>
      </Section>
      <Section title="2. วัดแสงด้วยเซนเซอร์ LDR">
        <p className="text-sm text-slate-300">
          LDR ตอนนี้ <span className="font-mono text-white">{kit.light}</span> (≈ {adcToLux(kit.light)} lux)
        </p>
        <Btn variant="primary" className="mt-2" disabled={measuring || confirmed.length === 0} onClick={measure}>
          {measuring ? '⏳ กำลังวัด…' : '📏 วัดแสง'}
        </Btn>
        {confirmed.length === 0 && <p className="mt-1 text-xs text-amber-200">ส่งสีไปที่แถบไฟก่อน แล้วค่อยวัด</p>}
      </Section>
      <Section title="3. เทียบแบบจำลองกับของจริง">
        {!meas ? (
          <p className="text-sm text-slate-300">ยังไม่ได้วัด</p>
        ) : (
          <div className="space-y-2 text-sm">
            {(
              [
                ['แบบจำลองทำนาย', meas.predicted, 'bg-fuchsia-400'],
                ['วัดได้จริง', meas.lux, 'bg-cyan-400'],
              ] as Array<[string, number, string]>
            ).map(([name, v, bar]) => (
              <div key={name}>
                <div className="flex justify-between text-slate-300">
                  <span>{name}</span>
                  <span className="font-mono text-white">{v} lux</span>
                </div>
                <div className="h-3 overflow-hidden rounded-full bg-white/10">
                  <div className={`h-full rounded-full ${bar}`} style={{ width: `${(v / top) * 100}%` }} />
                </div>
              </div>
            ))}
            <p className="text-xs text-slate-300">{`แบบจำลองคลาดจากของจริง ${modelError(meas.lux, meas.predicted)}%`}</p>
            <Btn variant={k !== null ? 'success' : 'primary'} onClick={doCalibrate}>
              🧮 คำนวณตัวปรับเทียบ k
            </Btn>
            {k !== null && (
              <div className="rounded-lg bg-emerald-500/15 p-2 text-emerald-50">
                <p className="font-mono">{`k = ${meas.lux} ÷ ${meas.predicted} = ${k}`}</p>
                <p className="text-xs">{`แบบจำลองหลังปรับเทียบ: ความสว่างเฉลี่ยบนเวทีจริง ≈ ${Math.round(m.avg * k)} lux`}</p>
              </div>
            )}
          </div>
        )}
      </Section>
      <Fold summary="🤔 ทำไมแบบจำลองต้องปรับเทียบ">
        <ul className="list-disc space-y-1 pl-4 text-sm text-slate-200">
          <li>แบบจำลองไม่รู้ทุกอย่าง เช่น หลอดจริงสว่างไม่เท่าสเปก แสงสะท้อนจากผนัง หรือแสงในห้อง</li>
          <li>วัดของจริงที่จุดเดียว แล้วหา k = ค่าวัด ÷ ค่าทำนาย ใช้คูณผลจำลองทั้งเวที</li>
          <li>k ใกล้ 1 = แบบจำลองแม่น · ห่างจาก 1 มาก = ต้องหาสาเหตุก่อนเชื่อแบบจำลอง</li>
        </ul>
      </Fold>
    </div>
  )
}

const REPORT_TH: Record<keyof ReturnType<typeof reportItems>, string> = {
  avg: `ความสว่างเฉลี่ย ≥ ${SPEC.avg} lux`,
  uni: `ความสม่ำเสมอ ≥ ${SPEC.uni}`,
  power: `กำลังไฟรวม ≤ ${SPEC.power} W`,
  calibrated: 'ปรับเทียบแบบจำลองกับของจริงแล้ว',
  show: 'โชว์ทดสอบบนแถบไฟจริงผ่าน',
  preRoll: 'ตั้งเวลาส่งล่วงหน้าเผื่อ latency แล้ว',
}

export function ShowPanel() {
  const s = useAv3()
  const kit = useDevice((x) => x.state)
  const items = reportItems(s.fixtures, s.k, s.showPassed, s.preRoll, s.show?.max ?? null)
  const suggest = preRollFor(s.show)
  return (
    <div className="space-y-3">
      <Section
        title={`🎬 คิวไฟ (${s.cues.length})`}
        right={
          <Btn variant="primary" disabled={s.running || s.cues.length >= 8} onClick={() => s.addCue()}>
            ➕ เพิ่มคิว
          </Btn>
        }
      >
        {s.cues.length === 0 && <p className="text-sm text-slate-300">ยังไม่มีคิว กด "เพิ่มคิว" (แต่ละคิว = สีไฟ + เวลาค้าง)</p>}
        <ol className="space-y-1.5">
          {s.cues.map((c, i) => {
            const run = s.runs.find((r) => r.id === c.id)
            return (
              <li key={c.id} className={`flex items-center gap-2 rounded-xl border p-1.5 text-sm ${s.playing === i ? 'border-fuchsia-300 bg-fuchsia-500/15' : 'border-white/10'}`}>
                <span className="w-6 text-center font-mono text-slate-400">{i + 1}</span>
                <Swatch color={c.color} label={`สี ${c.color}`} />
                <span className="text-slate-200">{`ค้าง ${(c.hold / 1000).toFixed(1)} วินาที`}</span>
                <span className="flex-1 text-right font-mono text-xs">{run ? (run.ok ? <span className="text-emerald-300">{`${run.latency} ms`}</span> : <span className="text-rose-300">ไม่ตอบ</span>) : null}</span>
                <Btn className="!px-2" disabled={s.running} onClick={() => s.removeCue(c.id)} aria-label={`ลบคิวที่ ${i + 1}`}>
                  ✕
                </Btn>
              </li>
            )
          })}
        </ol>
        <Btn variant="primary" className="mt-2 w-full" disabled={s.running || s.cues.length === 0} onClick={() => void s.runShow()}>
          {s.running ? `▶ กำลังเล่นคิวที่ ${s.playing + 1}…` : '▶ เล่นโชว์บนแถบไฟจริง'}
        </Btn>
        <p className="mt-1 flex items-center gap-2 text-xs text-slate-300">
          แถบไฟจริงตอนนี้ <Swatch color={kit.rgb} size="h-4 w-4" label={`สีแถบไฟจริง ${kit.rgb}`} />
        </p>
        {s.show && !s.running && (
          <p className={`mt-2 rounded-lg p-2 text-sm ${s.show.pass ? 'bg-emerald-500/15 text-emerald-50' : 'bg-rose-500/15 text-rose-50'}`}>
            {s.show.pass
              ? `✅ ผ่าน! เล่น ${s.show.ran} คิว เวลาตอบกลับเฉลี่ย ${s.show.avg} ms (เกณฑ์ < ${SHOW_LIMIT_MS} ms)`
              : `❌ ยังไม่ผ่าน: บอร์ดยืนยัน ${s.show.ran} คิว เฉลี่ย ${s.show.avg ?? '—'} ms (ต้องอย่างน้อย 3 คิว และ < ${SHOW_LIMIT_MS} ms)`}
          </p>
        )}
      </Section>
      <Section title="⏱ ส่งคำสั่งล่วงหน้า (pre-roll)">
        <p className="text-sm text-slate-300">คำสั่งใช้เวลาเดินทางไปถึงบอร์ด จึงต้องส่งก่อนจังหวะเพลงเล็กน้อย ไฟจะได้เปลี่ยนตรงจังหวะพอดี</p>
        <label className="mt-2 block text-xs text-slate-300">
          {`ส่งล่วงหน้า ${s.preRoll} ms`}
          <input type="range" min={0} max={1500} step={50} value={s.preRoll} onChange={(e) => s.setPreRoll(Number(e.target.value))} className="w-full accent-fuchsia-400" />
        </label>
        <Btn disabled={!s.show} onClick={() => s.setPreRoll(suggest)}>
          {`ตั้งตามที่วัดได้ (${suggest} ms)`}
        </Btn>
      </Section>
      <Section title="📨 รายงานประเมินระบบ">
        <ul className="space-y-1 text-sm">
          {(Object.keys(items) as Array<keyof typeof items>).map((key) => (
            <li key={key} className="flex items-center justify-between gap-2">
              <span className="text-slate-200">{REPORT_TH[key]}</span>
              <OkMark ok={items[key]} />
            </li>
          ))}
        </ul>
        <Btn variant={s.reported ? 'success' : 'primary'} className="mt-2 w-full" onClick={s.submitReport}>
          {s.reported ? '✅ ส่งรายงานแล้ว' : '📨 ส่งรายงานประเมิน'}
        </Btn>
        {s.reportTried && !s.reported && <p className="mt-1 text-xs text-amber-200">ยังมีข้อที่ไม่ผ่าน แก้ให้ครบก่อนส่ง</p>}
      </Section>
      <Fold summary="📡 latency คืออะไร">
        <ul className="list-disc space-y-1 pl-4 text-sm text-slate-200">
          <li>latency = เวลาตั้งแต่เว็บส่งคำสั่ง จนบอร์ดตอบกลับว่าทำแล้ว</li>
          <li>USB เร็วมาก (ไม่กี่ ms) · คลาวด์ช้ากว่า (ราว 0.2–0.6 วินาที) เพราะต้องผ่านอินเทอร์เน็ตไปกลับ</li>
          <li>งานโชว์จริงใช้ระบบเวลา (timecode) และส่งคิวล่วงหน้า ไฟ เสียง และภาพจึงตรงกัน</li>
        </ul>
      </Fold>
    </div>
  )
}
