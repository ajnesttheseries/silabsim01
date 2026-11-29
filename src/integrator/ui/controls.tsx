/**
 * Controls for one device. Used in the card that pops up when a part is tapped in
 * the scene and in the side panels, so a student only ever needs "tap the part,
 * press the button". By default only the controls for the current mission show.
 */
import type { ReactNode } from 'react'
import { Btn } from '../../ui/common'
import { DEVICE_INFO } from '../engine/missions'
import { CAN_KBPS, ESTOP_RESULT, ESTOP_TH, FUSE_OPTIONS, hex, JOINT_MAP, JOINT_TH, JOINTS, KBPS_OPTIONS, POWER_SPEC, SENSORS, type DeviceId, type EstopWiring, type JointId, type PowerDev, type Rail } from '../engine/system'
import { useInt } from '../store'

const isJoint = (d: DeviceId): d is JointId => (JOINTS as string[]).includes(d)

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

function Choice<T extends string | number>({ value, options, onPick, label, good }: { value: T | null; options: readonly T[]; onPick: (v: T) => void; label: (v: T) => string; good?: T }) {
  return (
    <>
      {options.map((o) => (
        <button
          key={String(o)}
          onClick={() => onPick(o)}
          aria-pressed={value === o}
          className={`min-h-11 min-w-14 rounded-xl px-3 text-sm font-bold ${value === o ? (good === undefined || o === good ? 'bg-teal-500 text-on-accent' : 'bg-amber-500 text-on-accent') : 'bg-white/10 text-slate-100 hover:bg-white/20'}`}
        >
          {label(o)}
        </button>
      ))}
    </>
  )
}

function RailRow({ dev }: { dev: PowerDev }) {
  const rail = useInt((s) => s.cfg.rails[dev])
  const setRail = useInt((s) => s.setRail)
  const st = useInt((s) => s.st.power.devs.find((d) => d.dev === dev)!)
  return (
    <Row label={`ต่อไฟ ${POWER_SPEC[dev].nameTh} (ต้องการ ${POWER_SPEC[dev].need})`} ok={st.state === 'ok'}>
      <Choice<Rail> value={rail} options={['5V', '12V', '24V']} onPick={(r) => setRail(dev, r)} label={(r) => r} good={POWER_SPEC[dev].need} />
      {st.state !== 'ok' && st.state !== 'none' && <p className="w-full text-xs text-amber-200">{st.message}</p>}
    </Row>
  )
}

function JointRows({ j, mission }: { j: JointId; mission: number }) {
  const nd = useInt((s) => s.cfg.nodes[j])
  const s = useInt()
  const all = mission >= 5
  return (
    <>
      {(mission === 2 || all) && <RailRow dev="servos" />}
      {(mission === 3 || all) && (
        <>
          <Row label={`ID ของ${JOINT_TH[j]} (ตารางกำหนด = ${JOINT_MAP[j]})`} ok={nd.id === JOINT_MAP[j]}>
            <button className="min-h-11 min-w-11 rounded-xl bg-white/10 text-lg font-bold" onClick={() => s.setNodeId(j, nd.id - 1)} aria-label="ลด ID">
              −
            </button>
            <span className="min-w-10 text-center font-mono text-2xl font-extrabold">{nd.id}</span>
            <button className="min-h-11 min-w-11 rounded-xl bg-white/10 text-lg font-bold" onClick={() => s.setNodeId(j, nd.id + 1)} aria-label="เพิ่ม ID">
              ＋
            </button>
            {nd.id !== JOINT_MAP[j] && (
              <Btn variant="primary" onClick={() => s.setNodeId(j, JOINT_MAP[j])}>
                ตั้ง ID = {JOINT_MAP[j]}
              </Btn>
            )}
          </Row>
          <Row label="ความเร็วบัส (ทุกตัวต้องเท่ากัน)" ok={nd.kbps === CAN_KBPS}>
            <Choice value={nd.kbps} options={KBPS_OPTIONS} onPick={(k) => s.setKbps(j, k)} label={(k) => `${k}`} good={CAN_KBPS} />
            <span className="text-xs text-slate-400">kbps</span>
          </Row>
          <Row label={j === 'kneeL' ? 'ตัวต้านทานปลายสาย 120 Ω (ตัวนี้คือปลายสาย)' : 'ตัวต้านทานปลายสาย 120 Ω (ตัวนี้อยู่กลางสาย)'} ok={nd.term === (j === 'kneeL')}>
            <Choice<'on' | 'off'> value={nd.term ? 'on' : 'off'} options={['on', 'off']} onPick={(v) => s.setTerm(j, v === 'on')} label={(v) => (v === 'on' ? 'เปิด' : 'ปิด')} good={j === 'kneeL' ? 'on' : 'off'} />
          </Row>
        </>
      )}
    </>
  )
}

/** The controls for one device; `mission` limits them to what the current mission needs. */
export function DeviceControls({ d, mission }: { d: DeviceId; mission: number }) {
  const s = useInt()
  const all = mission >= 5
  if (isJoint(d)) return <JointRows j={d} mission={mission} />
  if (d === 'controller')
    return (
      <>
        {(mission === 2 || all) && <RailRow dev="controller" />}
        {(mission === 3 || all) && (
          <Row label="ตัวต้านทานปลายสาย CAN 120 Ω (บอร์ดคือปลายสายข้างแรก)" ok={s.cfg.ctrlTerm}>
            <Choice<'on' | 'off'> value={s.cfg.ctrlTerm ? 'on' : 'off'} options={['on', 'off']} onPick={(v) => s.setTerm('ctrl', v === 'on')} label={(v) => (v === 'on' ? 'เปิด' : 'ปิด')} good="on" />
          </Row>
        )}
        {(mission === 4 || all) && (
          <Row label="ตัวต้านทาน pull-up ของบัส I2C" ok={s.cfg.pullup}>
            <Choice<'on' | 'off'> value={s.cfg.pullup ? 'on' : 'off'} options={['on', 'off']} onPick={(v) => s.setPullup(v === 'on')} label={(v) => (v === 'on' ? 'เปิด' : 'ปิด')} good="on" />
          </Row>
        )}
      </>
    )
  if (d === 'camera') return mission === 2 || all ? <RailRow dev="camera" /> : null
  if (d === 'powerBoard')
    return (
      <>
        {(mission === 2 || all) && (
          <Row label="ฟิวส์ราง 12V (มอเตอร์ใช้ 7.2 A · สายทนได้ 12 A)" ok={s.st.power.fuse.state === 'ok'}>
            <Choice value={s.cfg.fuse} options={FUSE_OPTIONS} onPick={(a) => s.setFuse(a)} label={(a) => `${a} A`} good={10} />
            {s.st.power.fuse.state !== 'ok' && s.st.power.fuse.state !== 'none' && <p className="w-full text-xs text-amber-200">{s.st.power.fuse.message}</p>}
          </Row>
        )}
        {all && (
          <Row label="ให้มอเตอร์ออกตัวทีละตัว (กันไฟตก)" ok={s.cfg.softStart}>
            <Choice<'on' | 'off'> value={s.cfg.softStart ? 'on' : 'off'} options={['on', 'off']} onPick={(v) => s.setSoftStart(v === 'on')} label={(v) => (v === 'on' ? 'เปิด' : 'ปิด')} good="on" />
          </Row>
        )}
      </>
    )
  if (d === 'imuHead')
    return mission === 4 || all ? (
      <Row label={`จัมเปอร์ที่อยู่ I2C (ตอนนี้ ${hex(s.cfg.headJumper ? 0x69 : 0x68)} · ตัวที่ลำตัวใช้ 0x68)`} ok={s.cfg.headJumper}>
        <Choice<'on' | 'off'> value={s.cfg.headJumper ? 'on' : 'off'} options={['on', 'off']} onPick={(v) => s.setJumper(v === 'on')} label={(v) => (v === 'on' ? 'ต่อจัมเปอร์ (0x69)' : 'ถอด (0x68)')} good="on" />
      </Row>
    ) : null
  if (d === 'estop')
    return all ? (
      <>
        <Row label="ต่อปุ่มหยุดฉุกเฉินให้ตัดไฟที่ไหน?" ok={s.cfg.estop === 'servoRail'}>
          <div className="grid w-full gap-1.5">
            {(['servoRail', 'main', 'logicRail'] as EstopWiring[]).map((w) => (
              <button key={w} onClick={() => s.setEstop(w)} aria-pressed={s.cfg.estop === w} className={`min-h-11 rounded-xl px-3 text-left text-sm font-semibold ${s.cfg.estop === w ? (ESTOP_RESULT[w].ok ? 'bg-teal-500 text-on-accent' : 'bg-amber-500 text-on-accent') : 'bg-white/10 hover:bg-white/20'}`}>
                {ESTOP_TH[w]}
              </button>
            ))}
          </div>
          {s.cfg.estop && <p className="w-full text-xs text-slate-300">{ESTOP_RESULT[s.cfg.estop].text}</p>}
        </Row>
        <Btn variant="danger" onClick={() => s.playDemo('estop')}>
          🛑 ลองกดปุ่มหยุดฉุกเฉิน
        </Btn>
      </>
    ) : null
  if (d === 'touch')
    return all ? (
      <Btn variant="primary" onClick={() => s.playDemo('wave')}>
        👋 ลองแตะมือหุ่น
      </Btn>
    ) : null
  if (d in SENSORS) return null
  return null
}

/** Short status line shown under a device name. */
export function DeviceStatus({ d }: { d: DeviceId }) {
  const st = useInt((s) => s.st)
  if (isJoint(d)) {
    const n = st.can.nodes.find((x) => x.joint === d)!
    return <p className={`text-xs ${n.state === 'ok' && n.mapped ? 'text-emerald-200' : 'text-slate-300'}`}>{n.state === 'ok' && n.mapped ? '✅' : '○'} {n.message}</p>
  }
  if (d in SENSORS) {
    const x = st.i2c.sensors.find((s) => s.sensor === d)!
    return <p className={`text-xs ${x.state === 'ok' ? 'text-emerald-200' : 'text-slate-300'}`}>{x.state === 'ok' ? '✅' : '○'} {x.message}</p>
  }
  if (d === 'controller' || d === 'camera') {
    // problems are explained next to the voltage buttons; here only the good news
    const x = st.power.devs.find((p) => p.dev === d)!
    return x.state === 'ok' ? <p className="text-xs text-emerald-200">✅ {x.message}</p> : null
  }
  return null
}

export function deviceTitle(d: DeviceId) {
  return DEVICE_INFO[d].nameTh
}
