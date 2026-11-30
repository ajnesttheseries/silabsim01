/** Integrator Stage 3 panels: build flows, the outside services, and the debug log. */
import { Btn, Fold, Section } from '../../../ui/common'
import { isService, OUTS, PROCS, TRIGGERS, validFlow, type Flow, type NodeType } from './flow'
import { NODE_DESC, NODE_ICON, NODE_TH, nodeName, pressButton, useInt3 } from './state'

const W = 84
const H = 32
const GAP = 20
const ROW = 38
const COLORS = ['#ff0000', '#ffaa00', '#0066ff']
const time = (at: number) => new Date(at).toLocaleTimeString('en-GB', { hour12: false })

type Box = { t: NodeType | null; label: string; kind: 'trigger' | 'proc' | 'out' | 'svc' }
const FILL: Record<Box['kind'], string> = { trigger: '#78350f', proc: '#0c4a6e', out: '#064e3b', svc: '#4c1d95' }
const STROKE: Record<Box['kind'], string> = { trigger: '#fbbf24', proc: '#38bdf8', out: '#34d399', svc: '#a78bfa' }

/** One flow as a left-to-right chain; the outputs fan out in the last column. */
function FlowChain({ flow, title }: { flow: Flow; title: string }) {
  const chain: Box[] = [
    { t: flow.trigger, label: flow.trigger ? `${NODE_ICON[flow.trigger]} ${NODE_TH[flow.trigger]}` : 'เริ่มเมื่อ?', kind: 'trigger' },
    ...flow.steps.map((s): Box => ({ t: s.type, label: s.type === 'switch' ? `🔀 ${s.op ?? '>'} ${s.value ?? 0}` : nodeName(s.type), kind: 'proc' })),
  ]
  const outs: Box[] = flow.outs.length ? flow.outs.map((o) => ({ t: o.type, label: nodeName(o.type), kind: isService(o.type) ? 'svc' : 'out' })) : [{ t: null, label: 'ส่งไปที่?', kind: 'out' }]
  const rows = outs.length
  const height = rows * ROW + 4
  const width = (chain.length + 1) * (W + GAP) - GAP + 4
  const midY = height / 2
  const x = (i: number) => 2 + i * (W + GAP)
  const outX = x(chain.length)
  const outY = (j: number) => 2 + j * ROW + (ROW - H) / 2
  const node = (b: Box, bx: number, by: number, key: string) => (
    <g key={key}>
      <rect x={bx} y={by} width={W} height={H} rx={8} fill={b.t ? FILL[b.kind] : 'transparent'} stroke={STROKE[b.kind]} strokeWidth={1.5} strokeDasharray={b.t ? undefined : '4 3'} />
      <text x={bx + W / 2} y={by + H / 2 + 4} textAnchor="middle" fontSize={11} fill="#f8fafc">
        {b.label}
      </text>
    </g>
  )
  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full" style={{ maxHeight: height * 1.2 }} role="img" aria-label={title}>
      {chain.slice(1).map((_, i) => (
        <line key={`l${i}`} x1={x(i) + W} y1={midY} x2={x(i + 1)} y2={midY} stroke="#94a3b8" strokeWidth={1.5} />
      ))}
      {outs.map((_, j) => (
        <path key={`o${j}`} d={`M${x(chain.length - 1) + W} ${midY} C${outX - GAP / 2} ${midY} ${outX - GAP / 2} ${outY(j) + H / 2} ${outX} ${outY(j) + H / 2}`} fill="none" stroke="#94a3b8" strokeWidth={1.5} />
      ))}
      {chain.map((b, i) => node(b, x(i), midY - H / 2, `c${i}`))}
      {outs.map((b, j) => node(b, outX, outY(j), `out${j}`))}
    </svg>
  )
}

function PaletteRow({ label, types, has }: { label: string; types: NodeType[]; has: (t: NodeType) => boolean }) {
  const tap = useInt3((s) => s.tap)
  return (
    <div>
      <p className="mb-1 text-xs font-semibold text-slate-300">{label}</p>
      <div className="flex flex-wrap gap-2">
        {types.map((t) => (
          <Btn key={t} variant={has(t) ? 'primary' : 'soft'} aria-pressed={has(t)} title={NODE_DESC[t]} onClick={() => tap(t)}>
            {nodeName(t)}
          </Btn>
        ))}
      </div>
    </div>
  )
}

export function FlowPanel() {
  const draft = useInt3((s) => s.draft)
  const flows = useInt3((s) => s.flows)
  const { deploy, clearDraft, setSwitch, setColor, edit, removeFlow } = useInt3.getState()
  const sw = draft.steps.find((s) => s.type === 'switch')
  const rgb = draft.outs.find((o) => o.type === 'rgb')
  const ok = validFlow(draft)
  const sel = 'min-h-11 rounded-xl border border-white/15 bg-ink-900/70 px-2 text-sm text-white'
  return (
    <div className="space-y-3">
      <Section title="🧩 สร้าง Flow (แตะโหนดเพื่อใส่/เอาออก)">
        <div className="space-y-2">
          <PaletteRow label="1. เริ่มเมื่อ" types={TRIGGERS} has={(t) => draft.trigger === t} />
          <PaletteRow label="2. ประมวลผล (ไม่ใส่ก็ได้)" types={PROCS} has={(t) => draft.steps.some((s) => s.type === t)} />
          <PaletteRow label="3. ส่งไปที่ (เลือกได้หลายอัน)" types={OUTS} has={(t) => draft.outs.some((o) => o.type === t)} />
        </div>
        <div className="mt-3 rounded-xl bg-ink-800/70 p-2">
          <FlowChain flow={draft} title="Flow ที่กำลังสร้าง" />
        </div>
        {sw && (
          <div className="mt-2 flex items-center gap-2 text-sm">
            <span>🔀 ส่งต่อเมื่อค่า</span>
            <select className={sel} value={sw.op ?? '>'} onChange={(e) => setSwitch(e.target.value as '>' | '<', sw.value ?? 0)} aria-label="เงื่อนไข">
              <option value=">">มากกว่า</option>
              <option value="<">น้อยกว่า</option>
            </select>
            <input className={`${sel} w-24`} type="number" step={0.1} value={sw.value ?? 0} onChange={(e) => setSwitch(sw.op ?? '>', Number(e.target.value))} aria-label="ค่าเกณฑ์" />
          </div>
        )}
        {rgb && (
          <div className="mt-2 flex items-center gap-2 text-sm">
            <span>🌈 สีไฟ</span>
            {COLORS.map((c) => (
              <button key={c} className={`h-11 w-11 rounded-xl border-2 ${rgb.color === c ? 'border-white' : 'border-white/20'}`} style={{ background: c }} onClick={() => setColor(c)} aria-label={`สี ${c}`} aria-pressed={rgb.color === c} />
            ))}
          </div>
        )}
        <div className="mt-3 flex gap-2">
          <Btn variant="primary" className="flex-1" disabled={!ok} onClick={deploy}>
            🚀 Deploy
          </Btn>
          <Btn onClick={clearDraft}>ล้าง</Btn>
        </div>
        {!ok && <p className="mt-1 text-xs text-slate-400">ต้องมีจุดเริ่ม 1 อัน และปลายทางอย่างน้อย 1 อัน</p>}
      </Section>
      <Section
        title={`🚀 Flow ที่ทำงานอยู่ (${flows.length})`}
        right={
          <Btn className="!min-h-10 text-xs" onClick={pressButton}>
            🔘 กดปุ่มบนบอร์ด
          </Btn>
        }
      >
        {flows.length === 0 && <p className="text-sm text-slate-300">ยังไม่มี สร้างด้านบนแล้วกด Deploy</p>}
        <ul className="space-y-2">
          {flows.map((f, i) => (
            <li key={f.id} className="rounded-xl border border-amber-400/30 p-2">
              <FlowChain flow={f} title={`Flow ${i + 1}`} />
              <div className="mt-1 flex justify-end gap-2">
                <Btn className="!min-h-10 text-xs" onClick={() => edit(f.id)}>
                  ✏️ แก้ไข
                </Btn>
                <Btn className="!min-h-10 text-xs" onClick={() => removeFlow(f.id)} aria-label={`ลบ Flow ${i + 1}`}>
                  🗑
                </Btn>
              </div>
            </li>
          ))}
        </ul>
      </Section>
      <Fold summary="📘 แต่ละโหนดทำอะไร">
        <ul className="space-y-1 text-sm text-slate-200">
          {[...TRIGGERS, ...PROCS, ...OUTS].map((t) => (
            <li key={t}>
              <b>{nodeName(t)}</b> — {NODE_DESC[t]}
            </li>
          ))}
        </ul>
      </Fold>
    </div>
  )
}

const SCENARIOS = ['กดเรียกตอนระบบปกติ', 'กดเรียกตอน API ล่ม', 'API กลับมา แล้วกดเรียกอีกครั้ง']

export function ServicesPanel() {
  const apiDown = useInt3((s) => s.apiDown)
  const queue = useInt3((s) => s.queue)
  const chat = useInt3((s) => s.chat)
  const db = useInt3((s) => s.db)
  const stats = useInt3((s) => s.stats)
  const test = useInt3((s) => s.test)
  const testStep = useInt3((s) => s.testStep)
  const testNotes = useInt3((s) => s.testNotes)
  const { setApiDown, runTest } = useInt3.getState()
  const row = (r: (typeof db)[number]) => (
    <tr key={r.id} className="border-t border-white/5">
      <td className="py-1 pr-2">{time(r.at)}</td>
      <td className="pr-2">{r.topic}</td>
      <td>
        {r.payload}
        {r.late && ' ⏳'}
      </td>
    </tr>
  )
  const table = (rows: typeof db) => (
    <table className="w-full font-mono text-xs text-slate-200">
      <thead>
        <tr className="text-left text-slate-400">
          <th className="pr-2 font-semibold">เวลา</th>
          <th className="pr-2 font-semibold">topic</th>
          <th className="font-semibold">payload</th>
        </tr>
      </thead>
      <tbody>{rows.map(row)}</tbody>
    </table>
  )
  return (
    <div className="space-y-3">
      <Section title="🌐 บริการภายนอก (แชท + ฐานข้อมูล)">
        <p className={`mb-2 rounded-lg p-2 text-sm ${apiDown ? 'bg-rose-500/15 text-rose-100' : 'bg-emerald-500/15 text-emerald-100'}`}>{apiDown ? '⛔ API ล่ม: ส่งแชทและบันทึกไม่ได้' : '✅ API ทำงานปกติ'}</p>
        <Btn variant={apiDown ? 'success' : 'danger'} className="w-full" onClick={() => setApiDown(!apiDown)}>
          {apiDown ? '✅ ทำให้ API กลับมา' : '⛔ ทำให้ API ล่ม'}
        </Btn>
        {queue.length > 0 && <p className="mt-2 text-sm text-amber-200">{`⏳ ข้อความรอในคิว ${queue.length} รายการ · ส่งเองเมื่อ API กลับมา`}</p>}
      </Section>
      <Section title={`💬 แชทพยาบาล (${stats.notify})`}>
        {chat.length === 0 ? (
          <p className="text-sm text-slate-300">ยังไม่มีข้อความ</p>
        ) : (
          <ul className="space-y-1 text-sm">
            {chat
              .slice(-5)
              .reverse()
              .map((m) => (
                <li key={m.id} className="rounded-lg bg-ink-800/70 px-2 py-1">
                  <span className="text-xs text-slate-400">{time(m.at)} </span>
                  {m.text}
                  {m.late && <span className="text-xs text-amber-200"> · ส่งช้าจากคิว</span>}
                </li>
              ))}
          </ul>
        )}
      </Section>
      <Section title={`🗄️ ฐานข้อมูล call_log (${stats.db} แถว)`}>
        {db.length === 0 ? <p className="text-sm text-slate-300">ยังไม่มีแถว</p> : table(db.slice(-5).reverse())}
        {db.length > 5 && (
          <div className="mt-2">
            <Fold summary="ดูทั้งหมด">
              <div className="max-h-48 overflow-y-auto scroll-thin">{table([...db].reverse())}</div>
            </Fold>
          </div>
        )}
      </Section>
      <Section title="🧪 ทดสอบระบบเรียกพยาบาล">
        <ol className="mb-2 space-y-1 text-sm">
          {SCENARIOS.map((s, i) => (
            <li key={s} className={testStep === i + 1 ? 'font-semibold text-white' : 'text-slate-300'}>
              {test === 'pass' ? '✅' : testStep === i + 1 ? '▶' : testStep > i + 1 ? '✔' : '⬜'} {i + 1}. {s}
            </li>
          ))}
        </ol>
        <Btn variant="primary" className="w-full" disabled={test === 'running'} onClick={runTest}>
          {test === 'running' ? 'กำลังทดสอบ…' : '🧪 เริ่มทดสอบ'}
        </Btn>
        {test === 'pass' && <p className="mt-2 rounded-lg bg-emerald-500/15 p-2 text-sm text-emerald-100">✅ ผ่าน! ทุกการเรียกถึงพยาบาลและถูกบันทึกครบ แม้ API ล่ม</p>}
        {test === 'fail' && (
          <div className="mt-2 rounded-lg bg-rose-500/15 p-2 text-sm text-rose-100">
            <p className="font-semibold">❌ ยังไม่ผ่าน</p>
            <ul className="list-disc pl-4">
              {testNotes.map((n) => (
                <li key={n}>{n}</li>
              ))}
            </ul>
          </div>
        )}
      </Section>
    </div>
  )
}

const LEVEL: Record<string, string> = { msg: 'text-slate-200', debug: 'text-cyan-200', warn: 'text-amber-200', error: 'text-rose-300', info: 'text-emerald-200' }

export function DebugPanel() {
  const debug = useInt3((s) => s.debug)
  const clear = useInt3((s) => s.clearDebug)
  return (
    <Section
      title="🐞 Debug: ข้อความที่วิ่งใน Flow"
      right={
        <Btn className="!min-h-10 text-xs" onClick={clear}>
          ล้าง
        </Btn>
      }
    >
      {debug.length === 0 ? (
        <p className="text-sm text-slate-300">ยังไม่มีข้อความ Deploy Flow แล้วกดปุ่มหรือรอเซนเซอร์</p>
      ) : (
        <ul className="space-y-1 font-mono text-xs">
          {[...debug].reverse().map((d) => (
            <li key={d.id} className={`rounded-lg bg-ink-800/70 px-2 py-1 ${LEVEL[d.level]}`}>
              <span className="text-slate-400">
                {time(d.at)} {d.flow}
              </span>
              <span className="block break-all">{d.text}</span>
            </li>
          ))}
        </ul>
      )}
    </Section>
  )
}
