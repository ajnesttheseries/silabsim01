/** Platform Stage 3 (Security & Access): the IoT platform's trust layer — device keys, the gate, roles, attacks. */
import { useEffect } from 'react'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { injectAttack, onDeviceMessage, setGate, useDevice, type Source } from '../../link/device'
import { newKey, type Command, type DeviceMsg } from '../../link/protocol'
import { onS3Reset } from '../../registry'
import { ATTACKS, can, decide, fakeLine, floodLines, forgedLine, freshMemory, isDataMsg, isLeastPrivilege, LEAST_PRIVILEGE, type Attack, type BlockReason, type Perm, type Role, type SigStatus, type UserId } from './security'

export type Shield = 'requireSig' | 'replay' | 'rateLimit'
export type AttackResult = 'blocked' | 'passed' | 'weak' | 'skipped'
export type PenState = 'idle' | 'running' | 'pass' | 'fail'

export interface AuditEntry {
  id: number
  at: number
  who: string
  what: string
  ok: boolean
  why: string
  /** the same event repeated (merged so the log stays readable) */
  n: number
}

export interface LastAttack {
  kind: Attack
  result: AttackResult
  why: string
  at: number
}

export interface Plat3State {
  /** the demo device key (hex), '' = not registered */
  key: string
  requireSig: boolean
  replay: boolean
  rateLimit: boolean
  maxPerSec: number
  roles: Record<UserId, Role>
  actingAs: UserId
  /** genuine messages from the board accepted with a valid signature */
  verified: number
  lastVerifiedAt: number
  /** messages the gate rejected */
  blockedCount: number
  lastBlockAt: number
  /** signature status of the board's latest data message */
  lastSig: SigStatus
  /** milestones reached (latched for the guide) */
  done: string[]
  audit: AuditEntry[]
  /** the attacker laptop flashes until this time */
  attackUntil: number
  lastAttack: LastAttack | null
  /** result of the last access-control decision, for the access tab */
  aclMsg: { ok: boolean; text: string } | null
  /** an allowed operator fan command waiting for the board to confirm it */
  fanCmdAt: number
  pentest: PenState
  penResults: Partial<Record<Attack, AttackResult>>
  penFresh: boolean | null
  mark(m: string): void
  log(e: Omit<AuditEntry, 'id' | 'at' | 'n'>): void
  /** does the person acting now have this permission? (denied attempts are audited) */
  allowed(perm: Perm, what: string): boolean
  register(): void
  setShield(k: Shield, on: boolean): void
  setRole(u: UserId, r: Role): void
  leastPrivilege(): void
  actAs(u: UserId): void
  command(c: Command, as?: UserId): boolean
  clearAudit(): void
  reset(): void
}

export const USER_TH: Record<UserId, { th: string; icon: string }> = {
  student: { th: 'นักเรียน', icon: '🧑‍🎓' },
  teacher: { th: 'ครู', icon: '👩‍🏫' },
  admin: { th: 'ผู้ดูแล', icon: '🛠️' },
}
export const USERS = Object.keys(USER_TH) as UserId[]
export const ROLE_TH: Record<Role, string> = { viewer: 'ผู้ชม', operator: 'ผู้ควบคุม', admin: 'ผู้ดูแลระบบ' }
export const PERM_TH: Record<Perm, string> = { view: '👀 ดูข้อมูล', command: '✋ สั่งงาน', settings: '⚙️ ตั้งค่า' }
export const REASON_TH: Record<BlockReason, string> = {
  rate: 'ส่งถี่เกินกำหนด (จำกัดอัตรา)',
  unsigned: 'ไม่มีลายเซ็น',
  badsig: 'ลายเซ็นไม่ถูกต้อง (ปลอม)',
  replay: 'เลขลำดับซ้ำหรือย้อนหลัง (ส่งซ้ำ)',
}
export const SHIELD_TH: Record<Shield, { th: string; desc: string }> = {
  rateLimit: { th: 'จำกัดอัตรา', desc: 'ผู้ส่งรายเดียวส่งเกิน 10 ข้อความต่อวินาที → ตัดทิ้งก่อนตรวจอย่างอื่น' },
  requireSig: { th: 'ต้องมีลายเซ็นถูกต้อง', desc: 'ข้อมูลจากบอร์ดต้องเซ็นด้วยกุญแจที่ลงทะเบียนไว้ (HMAC-SHA256)' },
  replay: { th: 'กันส่งซ้ำ', desc: 'เลขลำดับ (seq) ต้องมากกว่าข้อความล่าสุดที่รับไว้' },
}
export const SHIELDS: Shield[] = ['rateLimit', 'requireSig', 'replay']
export const ATTACK_TH: Record<Attack, { icon: string; th: string; desc: string }> = {
  fake: { icon: '🌡️', th: 'ส่งค่าปลอม 99 °C', desc: 'ข้อมูลอุณหภูมิปลอม ไม่มีลายเซ็น' },
  forged: { icon: '✍️', th: 'ปลอมลายเซ็น', desc: 'ข้อมูลปลอมพร้อมลายเซ็นมั่ว ๆ เพราะไม่รู้กุญแจ' },
  replay: { icon: '🔁', th: 'ดักแล้วส่งซ้ำ', desc: 'เอาข้อความจริงที่ดักไว้มาส่งซ้ำอีกรอบ' },
  flood: { icon: '🌊', th: 'ถล่ม 50 ข้อความ', desc: 'ส่งรัว ๆ ให้ระบบทำงานไม่ทัน (DoS)' },
  unauth: { icon: '🚫', th: 'นักเรียนสั่งเปิดพัดลม', desc: 'คนที่ดูได้อย่างเดียวพยายามสั่งงาน' },
}

const WHO_BOARD = 'บอร์ด ESP32'
const WHO_ATTACKER = 'ผู้โจมตี'
const WHO_SYSTEM = 'ระบบ'
const MAX_AUDIT = 60

const cmdTh = (c: Command) => (c.relay === 1 ? 'เปิดพัดลม' : c.relay === 0 ? 'ปิดพัดลม' : c.led === 1 ? 'เปิดไฟ LED' : c.led === 0 ? 'ปิดไฟ LED' : 'สั่งงานบอร์ด')
const describe = (m: DeviceMsg) => (m.t === 's' ? (typeof m.temp === 'number' ? `ข้อมูลเซนเซอร์ (${m.temp} °C)` : 'ข้อมูลเซนเซอร์') : m.t === 'e' ? 'เหตุการณ์ปุ่มกด' : m.t === 'h' ? 'ข้อความทักทาย' : 'ตอบรับคำสั่ง')

const fresh = () => ({
  key: '',
  requireSig: false,
  replay: false,
  rateLimit: false,
  maxPerSec: 10,
  // an insecure default seen in real systems: everyone is an admin
  roles: { student: 'admin', teacher: 'admin', admin: 'admin' } as Record<UserId, Role>,
  actingAs: 'admin' as UserId,
  verified: 0,
  lastVerifiedAt: 0,
  blockedCount: 0,
  lastBlockAt: 0,
  lastSig: 'none' as SigStatus,
  done: [] as string[],
  audit: [] as AuditEntry[],
  attackUntil: 0,
  lastAttack: null as LastAttack | null,
  aclMsg: null as Plat3State['aclMsg'],
  fanCmdAt: 0,
  pentest: 'idle' as PenState,
  penResults: {} as Partial<Record<Attack, AttackResult>>,
  penFresh: null as boolean | null,
})
let aid = 0

export const usePlat3 = create<Plat3State>()(
  persist(
    (set, get) => ({
      ...fresh(),
      mark: (m) => set((s) => (s.done.includes(m) ? s : { done: [...s.done, m] })),
      log: (e) =>
        set((s) => {
          const now = Date.now()
          const last = s.audit[s.audit.length - 1]
          if (last && last.who === e.who && last.what === e.what && last.ok === e.ok && last.why === e.why && now - last.at < 5000) return { audit: [...s.audit.slice(0, -1), { ...last, at: now, n: last.n + 1 }] }
          return { audit: [...s.audit.slice(-(MAX_AUDIT - 1)), { ...e, id: ++aid, at: now, n: 1 }] }
        }),
      allowed: (perm, what) => {
        const s = get()
        const role = s.roles[s.actingAs]
        if (can(role, perm)) return true
        const text = `${USER_TH[s.actingAs].th} เป็น${ROLE_TH[role]} ทำ "${what}" ไม่ได้`
        s.log({ who: USER_TH[s.actingAs].th, what, ok: false, why: `ไม่มีสิทธิ์ (${ROLE_TH[role]})` })
        set({ aclMsg: { ok: false, text } })
        return false
      },
      register: () => {
        const s = get()
        if (!s.allowed('settings', 'ลงทะเบียนอุปกรณ์')) return
        const d = useDevice.getState()
        if (d.mode === 'cloud') {
          s.log({ who: WHO_SYSTEM, what: 'ลงทะเบียนอุปกรณ์', ok: false, why: 'ไม่ส่งกุญแจลับผ่านคลาวด์ ใช้ USB หรือบอร์ดจำลอง' })
          return
        }
        const key = newKey()
        set({ key })
        d.config({ t: 'cfg', key })
        s.mark('keySent')
        s.log({ who: USER_TH[s.actingAs].th, what: 'ลงทะเบียนอุปกรณ์ (ส่งกุญแจลับเข้าบอร์ด)', ok: true, why: d.mode === 'usb' ? 'ส่งทางสาย USB' : 'บอร์ดจำลอง' })
      },
      setShield: (k, on) => {
        const s = get()
        const what = on ? `เปิด "${SHIELD_TH[k].th}"` : `ปิด "${SHIELD_TH[k].th}"`
        if (!s.allowed('settings', what)) return
        set({ [k]: on } as Pick<Plat3State, Shield>)
        s.log({ who: USER_TH[s.actingAs].th, what, ok: true, why: 'ผู้ดูแลระบบตั้งค่าได้' })
      },
      setRole: (u, r) => {
        const s = get()
        if (u === 'admin' || s.roles[u] === r) return
        if (!s.allowed('settings', 'เปลี่ยนสิทธิ์ผู้ใช้')) return
        const roles = { ...s.roles, [u]: r }
        set({ roles })
        s.log({ who: USER_TH[s.actingAs].th, what: `ตั้ง ${USER_TH[u].th} เป็น${ROLE_TH[r]}`, ok: true, why: 'ผู้ดูแลระบบตั้งค่าได้' })
        if (isLeastPrivilege(roles)) s.mark('roles')
      },
      leastPrivilege: () => {
        get().actAs('admin')
        for (const u of USERS) get().setRole(u, LEAST_PRIVILEGE[u])
      },
      actAs: (actingAs) => set({ actingAs, aclMsg: null }),
      command: (c, as) => {
        const s = get()
        const who = as ?? s.actingAs
        const role = s.roles[who]
        const what = cmdTh(c)
        if (!can(role, 'command')) {
          s.log({ who: USER_TH[who].th, what, ok: false, why: `ไม่มีสิทธิ์ (${ROLE_TH[role]})` })
          set({ aclMsg: { ok: false, text: `ปฏิเสธ: ${USER_TH[who].th} เป็น${ROLE_TH[role]} สั่งงานไม่ได้` } })
          if (role === 'viewer') s.mark('viewerDenied')
          return false
        }
        useDevice.getState().send(c)
        s.log({ who: USER_TH[who].th, what, ok: true, why: `${ROLE_TH[role]} มีสิทธิ์สั่งงาน` })
        set({ aclMsg: { ok: true, text: `อนุญาต: ${USER_TH[who].th} (${ROLE_TH[role]}) ${what}` }, fanCmdAt: c.relay === 1 && role === 'operator' ? Date.now() : s.fanCmdAt })
        return true
      },
      clearAudit: () => set({ audit: [] }),
      reset: () => set(fresh()),
    }),
    {
      name: 'silab-plat3-lab',
      // the demo key is the only secret kept; the audit log and attack state are per visit
      partialize: (s) => ({
        key: s.key,
        requireSig: s.requireSig,
        replay: s.replay,
        rateLimit: s.rateLimit,
        maxPerSec: s.maxPerSec,
        roles: s.roles,
        actingAs: s.actingAs,
        verified: s.verified,
        blockedCount: s.blockedCount,
        done: s.done,
        pentest: s.pentest === 'running' ? 'idle' : s.pentest,
        penResults: s.pentest === 'running' ? {} : s.penResults,
        penFresh: s.penFresh,
      }),
    },
  ),
)

/** guide/panel helper: switch to the admin account, then change a setting */
export function adminSet(k: Shield, on: boolean) {
  usePlat3.getState().actAs('admin')
  usePlat3.getState().setShield(k, on)
}

// ---------- the gate and the simulated attacker ----------

const memory = freshMemory()
/** the attack the line being injected right now belongs to (the gate is called synchronously on inject) */
let tag: Attack | null = null
/** the latest genuine data line from the board, as a sniffer on the network would see it */
let captured: string | null = null
/** the latest genuine line seen from the board (for showing what a signature looks like) */
export const capturedLine = () => captured
interface RunStats {
  acc: number
  blk: number
  rate: number
  reason: BlockReason | null
}
const runStats: Partial<Record<Attack, RunStats>> = {}
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

function recordDecision(m: DeviceMsg, src: Source, kind: Attack | null, ok: boolean, reason: BlockReason | null, sig: SigStatus) {
  const now = Date.now()
  if (kind) {
    const st = (runStats[kind] ??= { acc: 0, blk: 0, rate: 0, reason: null })
    if (ok) st.acc++
    else {
      st.blk++
      if (reason === 'rate') st.rate++
      st.reason ??= reason
    }
  }
  const s = usePlat3.getState()
  if (!ok) {
    usePlat3.setState({ blockedCount: s.blockedCount + 1, lastBlockAt: now })
    if (kind !== 'flood') s.log({ who: src === 'attacker' ? WHO_ATTACKER : WHO_BOARD, what: describe(m), ok: false, why: reason ? REASON_TH[reason] : '' })
    return
  }
  if (src === 'device' && isDataMsg(m)) {
    const patch: Partial<Plat3State> = {}
    if (sig !== s.lastSig) patch.lastSig = sig
    if (sig === 'ok') {
      patch.verified = s.verified + 1
      patch.lastVerifiedAt = now
      if (s.verified === 0) s.log({ who: WHO_BOARD, what: 'ข้อความแรกที่มีลายเซ็นถูกต้อง', ok: true, why: 'กุญแจตรงกับที่ลงทะเบียน' })
      if (s.verified + 1 >= 3) s.mark('verified3')
    }
    usePlat3.setState(patch)
  }
  if (kind && kind !== 'flood') s.log({ who: WHO_ATTACKER, what: describe(m), ok: true, why: 'ไม่มีเกราะกั้น จึงผ่านเข้าไปได้!' })
}

function finish(kind: Attack, result: AttackResult, why: string) {
  const s = usePlat3.getState()
  usePlat3.setState({ lastAttack: { kind, result, why, at: Date.now() } })
  if (kind === 'fake' && result === 'passed') s.mark('fakeIn')
  if (kind === 'fake' && result === 'blocked' && s.requireSig) s.mark('fakeBlocked')
  if (kind === 'replay' && result === 'passed') s.mark('replayIn')
  if (kind === 'replay' && result === 'blocked') s.mark('replayBlocked')
  if (kind === 'flood' && result === 'blocked') s.mark('floodBlocked')
}

/** Run one simulated attack against our own board's pipeline and judge it from what the gate recorded. */
export async function runAttack(kind: Attack): Promise<AttackResult> {
  usePlat3.setState({ attackUntil: Date.now() + 1500 })
  if (kind === 'unauth') {
    const ok = usePlat3.getState().command({ t: 'c', relay: 1 }, 'student')
    const result: AttackResult = ok ? 'passed' : 'blocked'
    finish(kind, result, ok ? 'นักเรียนเปิดพัดลมได้ ทั้งที่ควรดูได้อย่างเดียว' : 'ระบบสิทธิ์ปฏิเสธ เพราะนักเรียนดูได้อย่างเดียว')
    return result
  }
  if (kind === 'replay' && !captured) {
    finish(kind, 'skipped', 'ยังไม่มีข้อความจริงให้ดัก รอให้บอร์ดออนไลน์ก่อน')
    return 'skipped'
  }
  const st: RunStats = { acc: 0, blk: 0, rate: 0, reason: null }
  runStats[kind] = st
  const inject = (line: string) => {
    tag = kind
    try {
      injectAttack(line)
    } finally {
      tag = null
    }
  }
  const next = memory.lastSeq + 1
  if (kind === 'fake') inject(fakeLine(next))
  else if (kind === 'forged') inject(forgedLine(next))
  else if (kind === 'replay') inject(captured!)
  else floodLines(50, next).forEach(inject)
  // signature checks are async: give every line time to get through the gate
  await sleep(450)
  let result: AttackResult
  let why: string
  if (st.acc > 0) {
    result = 'passed'
    why =
      kind === 'fake'
        ? 'โดนหลอก! แดชบอร์ดเชื่อว่าร้อน 99 °C'
        : kind === 'forged'
          ? 'ลายเซ็นปลอมผ่านเข้าไปได้ เพราะยังไม่ได้บังคับตรวจลายเซ็น'
          : kind === 'replay'
            ? 'ข้อความเก่าถูกรับซ้ำ ลายเซ็นถูกต้องเพราะเป็นของจริงที่ถูกดักมา'
            : `รับข้อความขยะไป ${st.acc} จาก 50 ข้อความ`
  } else if (kind === 'flood' && st.rate === 0) {
    result = 'weak'
    why = 'บล็อกได้ แต่ระบบต้องตรวจลายเซ็นทั้ง 50 ข้อความ เปิด "จำกัดอัตรา" เพื่อตัดตั้งแต่ต้นทาง'
  } else if (st.blk > 0) {
    result = 'blocked'
    why = kind === 'flood' ? `บล็อกทั้ง 50 ข้อความ (${st.rate} ข้อความถูกตัดด้วยการจำกัดอัตรา)` : `บล็อกได้: ${st.reason ? REASON_TH[st.reason] : ''}`
  } else {
    result = 'passed'
    why = 'ยังไม่มีด่านตรวจทำงาน'
  }
  if (kind === 'flood') usePlat3.getState().log({ who: WHO_ATTACKER, what: 'ถล่ม 50 ข้อความ', ok: result !== 'blocked' && result !== 'weak', why: `รับ ${st.acc} · บล็อก ${st.blk}` })
  finish(kind, result, why)
  return result
}

/** Penetration test: every attack in turn, then check the real board was still trusted the whole time. */
export async function runPentest() {
  if (usePlat3.getState().pentest === 'running') return
  usePlat3.setState({ pentest: 'running', penResults: {}, penFresh: null })
  usePlat3.getState().log({ who: WHO_SYSTEM, what: 'เริ่มทดสอบเจาะระบบ', ok: true, why: '5 การโจมตี' })
  const res: Partial<Record<Attack, AttackResult>> = {}
  for (const k of ATTACKS) {
    res[k] = await runAttack(k)
    usePlat3.setState({ penResults: { ...res } })
    await sleep(250)
  }
  const s = usePlat3.getState()
  const fresh = Date.now() - s.lastVerifiedAt < 5000
  const pass = fresh && ATTACKS.every((k) => res[k] === 'blocked')
  usePlat3.setState({ pentest: pass ? 'pass' : 'fail', penFresh: fresh, attackUntil: 0 })
  if (pass) s.mark('penPass')
  s.log({ who: WHO_SYSTEM, what: 'ผลทดสอบเจาะระบบ', ok: pass, why: pass ? 'กันได้ทั้ง 5 และบอร์ดจริงยังทำงาน' : 'ยังมีช่องโหว่' })
}

/** The platform while the lab is open: installs the gate, keeps the board registered, confirms commands. */
export function usePlat3Runtime() {
  useEffect(() => {
    setGate(async (raw, m, src) => {
      const kind = src === 'attacker' ? tag : null
      const s = usePlat3.getState()
      const r = await decide(raw, m, src, { rateLimit: s.rateLimit, maxPerSec: s.maxPerSec, requireSig: s.requireSig, replay: s.replay, key: s.key }, memory)
      recordDecision(m, src, kind, r.ok, r.reason, r.sig)
      return r.ok
    })
    const resendKey = () => {
      const s = usePlat3.getState()
      const d = useDevice.getState()
      // a fresh virtual board (or a rebooted real one) forgets its key: hand it back (never over the cloud)
      if (s.key && d.mode !== 'cloud' && d.status === 'online') d.config({ t: 'cfg', key: s.key })
    }
    resendKey()
    const off = onDeviceMessage((m, raw, src) => {
      if (src !== 'device') return
      if (m.t === 's') captured = raw
      if (m.t === 'h') resendKey()
    })
    const unsub = useDevice.subscribe((d) => {
      const s = usePlat3.getState()
      if (s.fanCmdAt && d.state.relay === 1 && d.lastAt > s.fanCmdAt) {
        usePlat3.setState({ fanCmdAt: 0 })
        s.mark('operatorFan')
      }
    })
    return () => {
      setGate(null)
      off()
      unsub()
    }
  }, [])
}

onS3Reset('plat3', () => usePlat3.getState().reset())
