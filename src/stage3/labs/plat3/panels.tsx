/** Platform Stage 3 panels: devices (registration), access (roles), attack test, audit log. */
import { useEffect, useState } from 'react'
import { Btn, Fold, Section } from '../../../ui/common'
import { isLive, useDevice } from '../../link/device'
import { splitSig } from '../../link/protocol'
import { ATTACKS, can, ROLE_PERMS, type Attack, type Role, type UserId } from './security'
import { ATTACK_TH, capturedLine, PERM_TH, ROLE_TH, runAttack, runPentest, SHIELD_TH, SHIELDS, USER_TH, USERS, usePlat3, type AttackResult, type Shield } from './state'

const fmtTime = (t: number) => new Date(t).toLocaleTimeString('th-TH', { hour12: false })

function useNow(ms = 1000) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms)
    return () => clearInterval(t)
  }, [ms])
  return now
}

function Stat({ label, value, tone = 'text-white' }: { label: string; value: string | number; tone?: string }) {
  return (
    <div className="rounded-xl bg-ink-800/70 p-2 text-center">
      <p className={`font-mono text-2xl font-bold ${tone}`}>{value}</p>
      <p className="text-[11px] text-slate-300">{label}</p>
    </div>
  )
}

/** live temperature as the platform sees it (shows the fake 99 when the attack gets through) */
function LiveTemp() {
  const temp = useDevice((s) => s.state.temp)
  const hot = temp !== null && temp > 60
  return <Stat label="อุณหภูมิที่แดชบอร์ดเห็นตอนนี้" value={temp === null ? '—' : `${temp.toFixed(1)} °C`} tone={hot ? 'text-rose-300' : 'text-cyan-100'} />
}

export function DevicesPanel() {
  const key = usePlat3((s) => s.key)
  const verified = usePlat3((s) => s.verified)
  const lastSig = usePlat3((s) => s.lastSig)
  const register = () => {
    usePlat3.getState().actAs('admin')
    usePlat3.getState().register()
  }
  const mode = useDevice((s) => s.mode)
  const hello = useDevice((s) => s.hello)
  const lastAt = useDevice((s) => s.lastAt)
  const now = useNow()
  const live = isLive(lastAt, now)
  const sig = lastSig === 'ok' ? '✅ ลายเซ็นถูกต้อง' : lastSig === 'bad' ? '❌ ลายเซ็นไม่ตรง' : lastSig === 'unsigned' ? '⚪ ยังไม่มีลายเซ็น' : '—'
  return (
    <div className="space-y-3">
      <Section title="📟 บอร์ดของเรา">
        <p className="text-sm text-slate-200">
          {live ? '🟢 ออนไลน์' : '⚪ ยังไม่ออนไลน์'} · {mode === 'virtual' ? 'บอร์ดจำลอง' : mode === 'usb' ? 'ESP32 ผ่าน USB' : 'ESP32 ผ่านคลาวด์'}
          {hello && <span className="font-mono text-xs text-slate-400"> · {hello.id}</span>}
        </p>
        <p className="mt-1 text-sm text-slate-200">ข้อความล่าสุด: {sig}</p>
      </Section>
      <Section title="🔑 ลงทะเบียนด้วยกุญแจลับ">
        <p className="mb-2 text-sm text-slate-200">{key ? `กุญแจ: ${key.slice(0, 4)}•••••••• (ลงทะเบียนแล้ว)` : 'ยังไม่ได้ลงทะเบียน'}</p>
        <Btn variant="primary" className="w-full" disabled={mode === 'cloud'} onClick={register}>
          {key ? '🔑 สร้างกุญแจใหม่แล้วส่งเข้าบอร์ด' : '🔑 สร้างกุญแจแล้วส่งเข้าบอร์ด'}
        </Btn>
        {mode === 'cloud' && <p className="mt-2 rounded-lg bg-amber-500/15 p-2 text-xs text-amber-100">โหมดคลาวด์ส่งกุญแจไม่ได้ (กันกุญแจรั่วระหว่างทาง) ให้ต่อบอร์ดทาง USB หรือใช้บอร์ดจำลองเพื่อลงทะเบียน</p>}
      </Section>
      <div className="grid grid-cols-2 gap-2">
        <Stat label="ข้อความจริงที่ตรวจผ่าน" value={verified} tone="text-emerald-300" />
        <LiveTemp />
      </div>
      <Fold summary="✍️ ลายเซ็นหน้าตาเป็นอย่างไร">
        <SignedSample />
      </Fold>
    </div>
  )
}

/** one real line from the board, so students can see the signature on the end */
function SignedSample() {
  useNow(1000)
  const sample = capturedLine()
  const parts = sample ? splitSig(sample) : null
  return (
    <div className="space-y-2 text-sm text-slate-200">
      <p>บอร์ดเอาข้อความกับกุญแจลับไปคำนวณ HMAC-SHA256 แล้วแนบผล 16 ตัวอักษรแรกไว้ท้ายข้อความ แพลตฟอร์มคำนวณซ้ำด้วยกุญแจเดียวกัน ถ้าตรงกันแปลว่าของจริงและไม่ถูกแก้</p>
      {parts?.sig ? (
        <p className="break-all rounded-lg bg-ink-800/70 p-2 font-mono text-xs">
          <span className="text-slate-300">{parts.payload.slice(0, -1)}</span>
          <span className="font-bold text-emerald-300">,"sig":"{parts.sig}"</span>
          <span className="text-slate-300">{'}'}</span>
        </p>
      ) : (
        <p className="text-xs text-slate-400">ยังไม่มีข้อความที่มีลายเซ็น ลงทะเบียนบอร์ดก่อน</p>
      )}
    </div>
  )
}

export function AccessPanel() {
  const roles = usePlat3((s) => s.roles)
  const acting = usePlat3((s) => s.actingAs)
  const aclMsg = usePlat3((s) => s.aclMsg)
  const relay = useDevice((s) => s.state.relay)
  const { actAs, setRole, leastPrivilege, command } = usePlat3.getState()
  const isAdmin = can(roles[acting], 'settings')
  return (
    <div className="space-y-3">
      <Section title="🎭 ตอนนี้ใช้งานในชื่อ">
        <div className="grid grid-cols-3 gap-2">
          {USERS.map((u) => (
            <Btn key={u} variant={acting === u ? 'primary' : 'soft'} onClick={() => actAs(u)} aria-pressed={acting === u}>
              {USER_TH[u].icon} {USER_TH[u].th}
            </Btn>
          ))}
        </div>
      </Section>
      <Section title="🎛️ ลองสั่งงานบอร์ด">
        <Btn variant={relay ? 'success' : 'primary'} className="w-full" onClick={() => command({ t: 'c', relay: relay ? 0 : 1 })}>
          🌀 {relay ? 'ปิดพัดลม' : 'เปิดพัดลม'} (ในชื่อ{USER_TH[acting].th})
        </Btn>
        {aclMsg && <p className={`mt-2 rounded-lg p-2 text-sm ${aclMsg.ok ? 'bg-emerald-500/15 text-emerald-100' : 'bg-rose-500/15 text-rose-100'}`}>{aclMsg.ok ? '✅' : '⛔'} {aclMsg.text}</p>}
      </Section>
      <Section title="👥 สิทธิ์ของแต่ละคน">
        <ul className="space-y-2">
          {USERS.map((u) => (
            <li key={u} className="rounded-xl bg-ink-800/60 p-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-white">
                  {USER_TH[u].icon} {USER_TH[u].th}
                </span>
                <select
                  className="min-h-11 rounded-xl border border-white/15 bg-ink-900/70 px-2 text-sm text-white disabled:opacity-50"
                  value={roles[u]}
                  disabled={u === 'admin'}
                  onChange={(e) => setRole(u as UserId, e.target.value as Role)}
                  aria-label={`บทบาทของ${USER_TH[u].th}`}
                >
                  {(Object.keys(ROLE_TH) as Role[]).map((r) => (
                    <option key={r} value={r}>
                      {ROLE_TH[r]}
                    </option>
                  ))}
                </select>
              </div>
              <p className="mt-1 text-xs text-slate-300">{ROLE_PERMS[roles[u]].map((p) => PERM_TH[p]).join(' · ')}</p>
            </li>
          ))}
        </ul>
        <Btn className="mt-2 w-full" onClick={leastPrivilege}>
          ✨ ใช้หลักสิทธิ์น้อยที่สุด
        </Btn>
        {!isAdmin && <p className="mt-2 text-xs text-amber-200">เปลี่ยนสิทธิ์ได้เฉพาะผู้ดูแลระบบ (ลองเปลี่ยนดู ระบบจะปฏิเสธและจดบันทึก)</p>}
      </Section>
    </div>
  )
}

const RESULT_TH: Record<AttackResult, { th: string; cls: string }> = {
  blocked: { th: '🛡️ บล็อกได้', cls: 'bg-emerald-500/15 text-emerald-100' },
  passed: { th: '😱 โดนหลอก! ผ่านเข้าไปได้', cls: 'bg-rose-500/15 text-rose-100' },
  weak: { th: '⚠️ บล็อกได้แต่ยังไม่ดีพอ', cls: 'bg-amber-500/15 text-amber-100' },
  skipped: { th: '⏸ ยังทดสอบไม่ได้', cls: 'bg-white/10 text-slate-200' },
}

function ShieldToggle({ k }: { k: Shield }) {
  const on = usePlat3((s) => s[k])
  return (
    <label className="flex min-h-11 items-start justify-between gap-3 rounded-xl bg-ink-800/60 p-2">
      <span>
        <span className="block text-sm font-semibold text-white">{SHIELD_TH[k].th}</span>
        <span className="block text-xs text-slate-300">{SHIELD_TH[k].desc}</span>
      </span>
      <input type="checkbox" className="mt-1 h-6 w-6 shrink-0 accent-indigo-400" checked={on} onChange={(e) => usePlat3.getState().setShield(k, e.target.checked)} />
    </label>
  )
}

export function AttackPanel() {
  const last = usePlat3((s) => s.lastAttack)
  const pentest = usePlat3((s) => s.pentest)
  const penResults = usePlat3((s) => s.penResults)
  const penFresh = usePlat3((s) => s.penFresh)
  const acting = usePlat3((s) => s.actingAs)
  const roles = usePlat3((s) => s.roles)
  const [busy, setBusy] = useState(false)
  const attack = async (k: Attack) => {
    setBusy(true)
    try {
      await runAttack(k)
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="space-y-3">
      <Section title="🛡️ เกราะ 3 ชั้น (ตรวจตามลำดับ)">
        <div className="space-y-2">
          {SHIELDS.map((k) => (
            <ShieldToggle key={k} k={k} />
          ))}
        </div>
        {!can(roles[acting], 'settings') && (
          <p className="mt-2 text-xs text-amber-200">
            ตอนนี้เป็น{USER_TH[acting].th} ซึ่งตั้งค่าไม่ได้{' '}
            <button className="min-h-11 underline" onClick={() => usePlat3.getState().actAs('admin')}>
              สลับเป็นผู้ดูแล
            </button>
          </p>
        )}
      </Section>
      <Section title="🕵️ ลองโจมตีระบบของเราเอง">
        <div className="grid grid-cols-2 gap-2">
          {ATTACKS.map((k) => (
            <Btn key={k} variant="danger" className="flex-col !items-start text-left" disabled={busy || pentest === 'running'} onClick={() => void attack(k)}>
              <span>
                {ATTACK_TH[k].icon} {ATTACK_TH[k].th}
              </span>
              <span className="text-[11px] font-normal">{ATTACK_TH[k].desc}</span>
            </Btn>
          ))}
        </div>
        {last && (
          <div className={`mt-2 rounded-lg p-2 text-sm ${RESULT_TH[last.result].cls}`}>
            <p className="font-bold">
              {ATTACK_TH[last.kind].icon} {ATTACK_TH[last.kind].th}: {RESULT_TH[last.result].th}
            </p>
            <p className="text-xs">{last.why}</p>
          </div>
        )}
        <div className="mt-2">
          <LiveTemp />
        </div>
      </Section>
      <Section title="🧪 ทดสอบเจาะระบบ (ภารกิจท้าทาย)">
        <Btn variant="primary" className="w-full" disabled={busy || pentest === 'running'} onClick={() => void runPentest()}>
          {pentest === 'running' ? 'กำลังโจมตี…' : '🧪 ปล่อยการโจมตีทั้ง 5 แบบ'}
        </Btn>
        {Object.keys(penResults).length > 0 && (
          <ul className="mt-2 space-y-1 text-sm">
            {ATTACKS.filter((k) => penResults[k]).map((k) => (
              <li key={k} className={`rounded-lg px-2 py-1 ${RESULT_TH[penResults[k]!].cls}`}>
                {ATTACK_TH[k].icon} {ATTACK_TH[k].th}: {RESULT_TH[penResults[k]!].th}
              </li>
            ))}
            {penFresh !== null && <li className={`rounded-lg px-2 py-1 ${penFresh ? RESULT_TH.blocked.cls : RESULT_TH.passed.cls}`}>{penFresh ? '📟 บอร์ดจริงยังส่งข้อมูลที่เซ็นถูกต้องเข้ามาได้' : '📟 บอร์ดจริงไม่ได้ส่งข้อมูลที่เซ็นถูกต้องใน 5 วินาทีล่าสุด'}</li>}
          </ul>
        )}
        {pentest === 'pass' && <p className="mt-2 rounded-lg bg-emerald-500/15 p-2 text-sm font-bold text-emerald-100">🏆 ผ่าน! กันได้ทุกการโจมตี และระบบยังใช้งานได้</p>}
        {pentest === 'fail' && <p className="mt-2 rounded-lg bg-rose-500/15 p-2 text-sm text-rose-100">ยังมีช่องโหว่ ดูว่าข้อไหนผ่านเข้ามาได้ เปิดเกราะหรือแก้สิทธิ์ให้ถูก แล้วทดสอบใหม่</p>}
      </Section>
    </div>
  )
}

export function AuditPanel() {
  const audit = usePlat3((s) => s.audit)
  const verified = usePlat3((s) => s.verified)
  const blocked = usePlat3((s) => s.blockedCount)
  const penPassed = usePlat3((s) => s.done.includes('penPass'))
  useEffect(() => {
    if (penPassed) usePlat3.getState().mark('auditAfterPen')
  }, [penPassed])
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2">
        <Stat label="ข้อความจริงที่ตรวจผ่าน" value={verified} tone="text-emerald-300" />
        <Stat label="ข้อความที่ถูกบล็อก" value={blocked} tone="text-rose-300" />
      </div>
      <Section title={`📜 บันทึกเหตุการณ์ (${audit.length})`} right={audit.length > 0 && <Btn onClick={() => usePlat3.getState().clearAudit()}>ล้าง</Btn>}>
        {audit.length === 0 ? (
          <p className="text-sm text-slate-300">ยังไม่มีเหตุการณ์</p>
        ) : (
          <ul className="space-y-1">
            {[...audit].reverse().map((e) => (
              <li key={e.id} className={`rounded-lg px-2 py-1 text-xs ${e.ok ? 'bg-ink-800/70 text-slate-200' : 'bg-rose-500/10 text-rose-100'}`}>
                <span className="font-mono text-slate-400">{fmtTime(e.at)}</span> {e.ok ? '✅' : '⛔'} <b>{e.who}</b> · {e.what}
                {e.n > 1 && <span className="text-slate-400"> ×{e.n}</span>}
                <span className="block text-[11px] opacity-80">{e.why}</span>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </div>
  )
}
