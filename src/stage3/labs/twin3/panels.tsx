/** Digital Twin Stage 3 panels: control the twin, safety, and the pick-and-place program. */
import { useEffect, useState } from 'react'
import { Btn, Fold, Section } from '../../../ui/common'
import { Spark } from '../../framework/Spark'
import { useDevice } from '../../link/device'
import { PASS_ERR, potToAngle, programMs, RAMP_MAX, RAMP_MIN, SG90_SPEED, syncError, TOL, ZONE } from './twin'
import { REASON_TH, useTwin3, useTwinLive, WHY_TH } from './state'

const sec = (ms: number) => (ms / 1000).toFixed(2)
const range = 'w-full accent-teal-400'

/** top view of the arm like a protractor: 0° right, 90° up, 180° left */
function ArmSvg({ sim, real, warn }: { sim: number; real: number; warn: number | null }) {
  const cx = 100
  const cy = 100
  const R = 82
  const pt = (deg: number, r: number) => {
    const a = (deg * Math.PI) / 180
    return [cx + r * Math.cos(a), cy - r * Math.sin(a)] as const
  }
  const [z1x, z1y] = pt(ZONE.from, R)
  const [z2x, z2y] = pt(ZONE.to, R)
  const [rx, ry] = pt(real, 70)
  const [sx, sy] = pt(warn ?? sim, 70)
  return (
    <svg viewBox="0 0 200 112" className="mx-auto w-full max-w-xs" role="img" aria-label={`แฝด ${Math.round(sim)}° · แขนจริง ${Math.round(real)}°`}>
      <path d={`M${cx - R} ${cy} A${R} ${R} 0 0 1 ${cx + R} ${cy}`} fill="none" stroke="currentColor" strokeWidth={1.5} className="text-white/20" />
      <path d={`M${cx} ${cy} L${z1x.toFixed(1)} ${z1y.toFixed(1)} A${R} ${R} 0 0 0 ${z2x.toFixed(1)} ${z2y.toFixed(1)} Z`} fill="#f43f5e" opacity={0.25} />
      {[0, 90, 180].map((d) => {
        const [x, y] = pt(d, R + 9)
        return (
          <text key={d} x={x} y={Math.min(y + 3, 110)} textAnchor="middle" fontSize={8} fill="#94a3b8">
            {d}°
          </text>
        )
      })}
      <line x1={cx} y1={cy} x2={sx} y2={sy} stroke={warn !== null ? '#f43f5e' : '#2dd4bf'} strokeWidth={6} strokeDasharray="7 5" strokeLinecap="round" opacity={0.9} />
      <line x1={cx} y1={cy} x2={rx} y2={ry} stroke="#f59e0b" strokeWidth={4} strokeLinecap="round" />
      <circle cx={cx} cy={cy} r={6} fill="#475569" />
    </svg>
  )
}

function Tile({ label, value, tone }: { label: string; value: string; tone: string }) {
  return (
    <div className="rounded-xl bg-ink-800/70 p-2 text-center">
      <p className={`font-mono text-lg font-bold ${tone}`}>{value}</p>
      <p className="text-[11px] text-slate-300">{label}</p>
    </div>
  )
}

export function TwinPanel() {
  const lab = useTwin3()
  const m = useTwinLive((s) => s.m)
  const kit = useDevice((s) => s.state)
  const link = useDevice((s) => s.mode)
  const env = useDevice((s) => s.env)
  const setEnv = useDevice((s) => s.setEnv)
  const hist = useDevice((s) => s.history)
  const [pick, setPick] = useState(30)
  // redraw once the red "blocked" flash is over
  const [, redraw] = useState(0)
  useEffect(() => {
    if (!lab.lastBlock) return
    const t = setTimeout(() => redraw((x) => x + 1), 1600)
    return () => clearTimeout(t)
  }, [lab.lastBlock])
  const err = syncError(m.sim, kit.servo)
  const warn = lab.lastBlock && Date.now() - lab.lastBlock.at < 1500 ? lab.lastBlock.target : null
  const busy = m.run !== null
  return (
    <div className="space-y-3">
      <Section title="🦾 แฝดกับแขนจริง">
        <ArmSvg sim={m.sim} real={kit.servo} warn={warn} />
        <p className="mb-2 text-center text-[11px] text-slate-400">
          <span className="text-teal-300">- - แฝด</span> · <span className="text-amber-300">━ แขนจริง</span> · <span className="text-rose-300">■ โซนชั้นวาง</span>
        </p>
        <div className="grid grid-cols-3 gap-2">
          <Tile label="แฝด" value={`${Math.round(m.sim)}°`} tone="text-teal-200" />
          <Tile label="แขนจริง" value={`${Math.round(kit.servo)}°`} tone="text-amber-200" />
          <Tile label="ต่างกัน" value={`${Math.round(err)}°`} tone={err <= TOL ? 'text-emerald-300' : 'text-rose-300'} />
        </div>
        {m.frozen && <p className="mt-2 rounded-lg bg-rose-500/20 p-2 text-sm font-semibold text-rose-100">⛔ ม่านแสงถูกตัด แขนหยุดแล้ว ไม่รับคำสั่งจนกว่าจะปล่อย</p>}
      </Section>

      <Section title="ใครเป็นคนสั่งแขน">
        <div className="grid grid-cols-2 gap-2">
          <Btn variant={lab.mode === 'follow' ? 'primary' : 'soft'} onClick={() => lab.setMode('follow')}>
            🎛️ ลูกบิดสั่ง
          </Btn>
          <Btn variant={lab.mode === 'drive' ? 'primary' : 'soft'} onClick={() => lab.setMode('drive')}>
            🖥️ แฝดสั่ง
          </Btn>
        </div>
        {lab.mode === 'follow' ? (
          <div className="mt-2 space-y-2 text-sm">
            <p className="text-slate-300">หมุนลูกบิด → แฝดขยับ → แขนจริงหมุนตาม</p>
            <p className="font-semibold text-white">ลูกบิดชี้ {potToAngle(kit.pot)}°</p>
            {link === 'virtual' && (
              <label className="block text-xs text-slate-300">
                หมุนลูกบิด (จำลอง)
                <input type="range" min={0} max={4095} value={env.pot} onChange={(e) => setEnv({ pot: Number(e.target.value) })} className={range} />
              </label>
            )}
            {m.unsafe && <p className="rounded-lg bg-rose-500/15 p-2 text-rose-100">🛡️ ลูกบิดชี้เข้าโซนที่ไม่ปลอดภัย ระบบไม่ส่งมุมนี้ไปที่แขนจริง</p>}
          </div>
        ) : (
          <div className="mt-2 space-y-2">
            <label className="block text-sm text-slate-200">
              มุมเป้าหมาย <b className="font-mono">{pick}°</b>
              <input type="range" min={0} max={180} step={5} value={pick} onChange={(e) => setPick(Number(e.target.value))} className={range} />
            </label>
            <div className="flex flex-wrap gap-2">
              {[10, 30, 90, 110, 150].map((a) => (
                <Btn key={a} disabled={busy} onClick={() => setPick(a)} variant={pick === a ? 'ghost' : 'soft'}>
                  {a}°
                </Btn>
              ))}
            </div>
            <Btn variant="primary" className="w-full" disabled={busy} onClick={() => lab.command(pick)}>
              ▶ สั่งแขนไป {pick}°
            </Btn>
            {busy && <p className="text-xs text-slate-300">กำลังรันโปรแกรมอยู่ ดูในแท็บ 📋</p>}
          </div>
        )}
        {warn !== null && lab.lastBlock && <p className="mt-2 rounded-lg bg-rose-500/15 p-2 text-sm text-rose-100">🛑 บล็อก {lab.lastBlock.target}° แล้ว: {REASON_TH[lab.lastBlock.reason]}</p>}
      </Section>

      {lab.lastMove && (
        <Section title="⏱ แฝดทำนาย vs ของจริง">
          <div className="grid grid-cols-3 gap-2">
            <Tile label="แฝดทำนาย (วินาที)" value={sec(lab.lastMove.predictedMs)} tone="text-teal-200" />
            <Tile label="ของจริงใช้ (วินาที)" value={sec(lab.lastMove.measuredMs)} tone="text-amber-200" />
            <Tile label="ตามหลังแฝด (ms)" value={`${Math.round(lab.lastMove.lagMs)}`} tone="text-slate-100" />
          </div>
          <p className="mt-2 text-xs text-slate-300">ท่าล่าสุดไปที่ {lab.lastMove.to}° · แขนจริงถึงช้ากว่าแฝดเล็กน้อยเพราะคำสั่งต้องเดินทางและมอเตอร์ต้องหมุน</p>
        </Section>
      )}

      <Fold summary="📈 กราฟมุมแขนจริง">
        <Spark values={hist.slice(-80).map((h) => h.servo)} min={0} max={180} color="#2dd4bf" label="กราฟมุมเซอร์โวจริงล่าสุด" />
      </Fold>
    </div>
  )
}

function Toggle({ on, label, desc, set }: { on: boolean; label: string; desc: string; set: (v: boolean) => void }) {
  return (
    <label className="flex min-h-11 items-start justify-between gap-3 rounded-xl bg-ink-800/60 p-2">
      <span>
        <span className="block text-sm font-semibold text-white">{label}</span>
        <span className="block text-xs text-slate-300">{desc}</span>
      </span>
      <input type="checkbox" className="mt-1 h-6 w-6 shrink-0 accent-teal-400" checked={on} onChange={(e) => set(e.target.checked)} />
    </label>
  )
}

export function SafetyPanel() {
  const lab = useTwin3()
  const btn = useDevice((s) => s.state.btn)
  const press = (down: boolean) => useDevice.getState().press(down)
  return (
    <div className="space-y-3">
      <Section title="🛡️ ตรวจท่าบนแฝดก่อนส่ง">
        <Toggle on={lab.safety} label="ระบบตรวจท่า (จำลองก่อน)" desc="ท่าที่จะชนชั้นวาง (120–180°) หรือเกินขีดจำกัด จะไม่ถูกส่งไปที่แขนจริง" set={lab.setSafety} />
        <p className="mt-2 text-sm text-slate-200">
          บล็อกไปแล้ว <b>{lab.blocks}</b> ครั้ง
        </p>
        {lab.lastBlock && lab.lastBlock.reason !== 'interlock' && (
          <p className="text-xs text-slate-300">
            ล่าสุด: {lab.lastBlock.target}° · {REASON_TH[lab.lastBlock.reason]}
          </p>
        )}
      </Section>

      <Section title="🚨 ม่านแสงนิรภัย (Interlock)">
        <Toggle on={lab.interlock} label="หยุดแขนเมื่อม่านแสงถูกตัด" desc="มีคนยื่นมือเข้ามา → แขนหยุดทันที และไม่รับคำสั่งใหม่จนกว่าจะปล่อย" set={lab.setInterlock} />
        <p className={`mt-2 rounded-lg p-2 text-sm font-semibold ${btn ? 'bg-rose-500/20 text-rose-100' : 'bg-emerald-500/15 text-emerald-100'}`}>{btn ? '🔴 ม่านแสงถูกตัด!' : '🟢 ม่านแสงปกติ'}</p>
        <Btn
          className="mt-2 w-full"
          onPointerDown={() => press(true)}
          onPointerUp={() => press(false)}
          onPointerLeave={() => btn && press(false)}
          onKeyDown={(e) => (e.key === ' ' || e.key === 'Enter') && !e.repeat && press(true)}
          onKeyUp={(e) => (e.key === ' ' || e.key === 'Enter') && press(false)}
        >
          ✋ กดค้างเพื่อตัดม่านแสง
        </Btn>
        <p className="mt-2 text-xs text-slate-300">
          ตัดม่านแสงไปแล้ว {lab.trips} ครั้ง · ปฏิเสธคำสั่ง {lab.refused} ครั้ง
        </p>
        {lab.tripTested && <p className="mt-1 rounded-lg bg-emerald-500/15 p-2 text-sm text-emerald-100">✅ ทดสอบแล้ว: แขนหยุดกลางทางได้ทันที</p>}
      </Section>

      <Fold summary="⚙️ ขีดจำกัดมุม (Soft limit)">
        <label className="block text-xs text-slate-300">
          ต่ำสุด {lab.min}°
          <input type="range" min={0} max={170} step={5} value={lab.min} onChange={(e) => lab.setLimits(Number(e.target.value), lab.max)} className={range} />
        </label>
        <label className="mt-2 block text-xs text-slate-300">
          สูงสุด {lab.max}°
          <input type="range" min={10} max={180} step={5} value={lab.max} onChange={(e) => lab.setLimits(lab.min, Number(e.target.value))} className={range} />
        </label>
        <p className="mt-2 text-xs text-slate-400">ใช้ได้เมื่อเปิดระบบตรวจท่า โซนชั้นวางถูกห้ามเสมอ</p>
      </Fold>
    </div>
  )
}

export function ProgramPanel() {
  const lab = useTwin3()
  const m = useTwinLive((s) => s.m)
  const [add, setAdd] = useState(60)
  const run = m.run
  const predicted = programMs(m.sim, lab.waypoints, lab.ramp)
  const r = lab.result
  return (
    <div className="space-y-3">
      <Section title="📋 โปรแกรมหยิบ-วาง">
        {lab.waypoints.length === 0 ? (
          <p className="text-sm text-slate-300">ยังไม่มีท่า โหลดโปรแกรมตัวอย่างหรือเพิ่มท่าเอง</p>
        ) : (
          <ol className="flex flex-wrap gap-2">
            {lab.waypoints.map((w, i) => (
              <li key={`${i}-${w}`} className={`flex items-center gap-1 rounded-xl border py-1 pl-2 text-sm ${run && run.i === i ? 'border-teal-300 bg-teal-500/20 text-white' : 'border-white/10 text-slate-100'}`}>
                {`ท่า ${i + 1}: ${w}°`}
                <button className="h-9 w-9 rounded-lg text-xs text-slate-400 hover:bg-white/10 disabled:opacity-40" disabled={!!run} onClick={() => lab.removeWaypoint(i)} aria-label={`ลบท่า ${i + 1}`}>
                  ✕
                </button>
              </li>
            ))}
          </ol>
        )}
        <Btn variant="primary" className="mt-2 w-full" disabled={!!run} onClick={lab.loadPreset}>
          📥 โหลดโปรแกรม 20° → 100° → 20°
        </Btn>
        <Fold summary="➕ เพิ่มท่าเอง">
          <label className="block text-xs text-slate-300">
            มุม {add}°
            <input type="range" min={0} max={180} step={5} value={add} onChange={(e) => setAdd(Number(e.target.value))} className={range} />
          </label>
          <div className="mt-2 flex flex-wrap gap-2">
            <Btn disabled={!!run || lab.waypoints.length >= 8} onClick={() => lab.addWaypoint(add)}>
              ➕ เพิ่มท่า {add}°
            </Btn>
            <Btn disabled={!!run || lab.waypoints.length === 0} onClick={lab.clearWaypoints}>
              🗑 ล้างทั้งหมด
            </Btn>
          </div>
        </Fold>
      </Section>

      <Section title="🐢 ความเร็วหมุนของแฝด">
        <label className="block text-sm text-slate-200">
          <b className="font-mono">{lab.ramp}</b> °/วินาที
          <input type="range" min={RAMP_MIN} max={RAMP_MAX} step={10} value={lab.ramp} disabled={!!run} onChange={(e) => lab.setRamp(Number(e.target.value))} className={range} />
        </label>
        <p className="text-xs text-slate-400">เซอร์โว SG90 จริงหมุนได้เร็วสุดราว {SG90_SPEED} °/วินาที ถ้าตั้งเร็วกว่านี้ แฝดจะทำนายเวลาผิด</p>
      </Section>

      <Section title="🧪 จำลองก่อน แล้วค่อยรันจริง">
        <p className="mb-2 text-sm text-slate-200">
          แฝดทำนาย: <b className="font-mono text-teal-200">{lab.waypoints.length ? sec(predicted) : '—'}</b> วินาที
        </p>
        {run ? (
          <div className="space-y-2">
            <p className="text-sm font-semibold text-white">
              {run.dry ? '🧪 กำลังจำลองบนแฝด' : '▶ แขนจริงกำลังทำงาน'} · ท่า {run.i + 1}/{run.wps.length}
            </p>
            <Btn variant="danger" className="w-full" onClick={lab.stop}>
              ■ หยุด
            </Btn>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            <Btn disabled={!lab.waypoints.length || m.frozen} onClick={lab.dryRun}>
              🧪 จำลองบนแฝด
            </Btn>
            <Btn variant="primary" disabled={!lab.waypoints.length || m.frozen} onClick={lab.runProgram}>
              ▶ รันกับแขนจริง
            </Btn>
          </div>
        )}
        {lab.dry && (
          <p className={`mt-2 rounded-lg p-2 text-sm ${lab.dry.ok ? 'bg-teal-500/15 text-teal-100' : 'bg-rose-500/15 text-rose-100'}`}>
            {lab.dry.ok ? `🧪 จำลองผ่าน ใช้เวลา ${sec(lab.dry.measuredMs)} วินาที แขนจริงไม่ได้ขยับ` : `🧪 จำลองไม่ผ่าน: ${lab.dry.why ? WHY_TH[lab.dry.why] : ''}`}
          </p>
        )}
        {r && (
          <div className={`mt-2 rounded-xl p-2 text-sm ${r.ok ? 'bg-emerald-500/15 text-emerald-100' : 'bg-rose-500/15 text-rose-100'}`}>
            <p className="font-bold">{r.ok ? '✅ ผ่าน! แขนจริงทำตามโปรแกรมได้ และแฝดทำนายแม่น' : '❌ ยังไม่ผ่าน'}</p>
            <p>
              แฝดทำนาย {sec(r.predictedMs)} วินาที · ของจริงใช้ {sec(r.measuredMs)} วินาที
            </p>
            {r.err !== null && <p>คลาดเคลื่อน {Math.round(r.err * 100)}%</p>}
            {r.why && <p>{WHY_TH[r.why]}</p>}
            {!r.ok && !r.why && r.err !== null && <p>ผลทำนายคลาดเกิน {Math.round(PASS_ERR * 100)}% ลองลดความเร็วหมุนให้แขนจริงตามทัน</p>}
          </div>
        )}
      </Section>

      <Fold summary="🏁 ผ่านเมื่อไร?">
        <ul className="list-disc space-y-1 pl-4 text-sm text-slate-200">
          <li>แขนจริงไปถึงทุกท่า (ห่างไม่เกิน 3°)</li>
          <li>ไม่มีท่าไหนถูกระบบความปลอดภัยบล็อก</li>
          <li>เวลาที่แฝดทำนายคลาดจากของจริงน้อยกว่า 35%</li>
        </ul>
      </Fold>
    </div>
  )
}
