/**
 * Platform Stage 3 security logic, kept free of React and stores so it can be unit-tested:
 * the gate decision (rate limit -> signature -> replay), the role-based access check,
 * and the simulated attacker's lines.
 */
import type { Source } from '../../link/device'
import { verifyLine, type DeviceMsg } from '../../link/protocol'

// ---------- the gate (authentication of devices and their data) ----------

export interface GateSettings {
  /** block a sender that sends more than `maxPerSec` messages in one second */
  rateLimit: boolean
  maxPerSec: number
  /** state/event lines must carry a valid HMAC signature made with the registered key */
  requireSig: boolean
  /** state/event lines must carry a seq greater than the last accepted one */
  replay: boolean
  /** the registered device key (hex), '' = none yet */
  key: string
}

/**
 * What the gate remembers between messages. It is mutated in place on purpose:
 * many lines can be in flight at once (a flood), so the rate-limit count must be
 * taken synchronously when each line arrives, and the seq check-and-update must
 * happen together after the signature check.
 */
export interface GateMemory {
  /** highest seq accepted so far */
  lastSeq: number
  /** arrival times (ms) in the last second, per sender */
  recent: Partial<Record<Source, number[]>>
}

export type BlockReason = 'rate' | 'unsigned' | 'badsig' | 'replay'
export type SigStatus = 'ok' | 'bad' | 'unsigned' | 'none'

export interface GateResult {
  ok: boolean
  reason: BlockReason | null
  /** signature check result ('none' = not a signed kind of message, or not checked) */
  sig: SigStatus
  seq: number | null
}

export const freshMemory = (): GateMemory => ({ lastSeq: 0, recent: {} })

/** state and event lines carry data, so they are the ones that are signed and numbered */
export const isDataMsg = (m: DeviceMsg) => m.t === 's' || m.t === 'e'

export async function decide(raw: string, m: DeviceMsg, src: Source, s: GateSettings, mem: GateMemory, now = Date.now()): Promise<GateResult> {
  // 1) rate limit: counted on arrival (before any await) for every line, so switching it on mid-flood works at once
  const times = (mem.recent[src] ?? []).filter((t) => now - t < 1000)
  times.push(now)
  mem.recent[src] = times
  if (s.rateLimit && times.length > s.maxPerSec) return { ok: false, reason: 'rate', sig: 'none', seq: null }

  // a board that says hello has just (re)started, so its counter starts again
  if (m.t === 'h' && src === 'device') mem.lastSeq = 0
  if (!isDataMsg(m)) return { ok: true, reason: null, sig: 'none', seq: null }
  // the broker's Last Will ("board went offline") is published by the broker, so it can never be signed;
  // it carries no data and only marks the board offline until its next (signed) reading, so let it through
  if (m.t === 'e' && m.ev === 'off' && src === 'device') return { ok: true, reason: null, sig: 'none', seq: null }

  // 2) signature: always checked once a key exists (to count verified messages), enforced only when switched on
  let sig: SigStatus
  if (s.key) sig = await verifyLine(s.key, raw)
  else sig = /,"sig":"[0-9a-f]{16}"\}\s*$/.test(raw) ? 'bad' : 'unsigned'
  if (s.requireSig && sig !== 'ok') return { ok: false, reason: sig === 'unsigned' ? 'unsigned' : 'badsig', sig, seq: null }

  // 3) replay: the number must move forward (check and update together, after the last await)
  const seq = typeof m.seq === 'number' && Number.isFinite(m.seq) ? m.seq : null
  if (s.replay && (seq === null || seq <= mem.lastSeq)) return { ok: false, reason: 'replay', sig, seq }
  if (seq !== null && seq > mem.lastSeq) mem.lastSeq = seq
  return { ok: true, reason: null, sig, seq }
}

// ---------- access control (authorization of people) ----------

export type Role = 'viewer' | 'operator' | 'admin'
export type Perm = 'view' | 'command' | 'settings'
export type UserId = 'student' | 'teacher' | 'admin'

export const ROLE_PERMS: Record<Role, Perm[]> = {
  viewer: ['view'],
  operator: ['view', 'command'],
  admin: ['view', 'command', 'settings'],
}

export const can = (role: Role, perm: Perm) => ROLE_PERMS[role].includes(perm)

/** each person gets only what their job needs */
export const LEAST_PRIVILEGE: Record<UserId, Role> = { student: 'viewer', teacher: 'operator', admin: 'admin' }

export const isLeastPrivilege = (roles: Record<UserId, Role>) => (Object.keys(LEAST_PRIVILEGE) as UserId[]).every((u) => roles[u] === LEAST_PRIVILEGE[u])

// ---------- the simulated attacker (only ever fed into this page's own pipeline) ----------

export type Attack = 'fake' | 'forged' | 'replay' | 'flood' | 'unauth'
export const ATTACKS: Attack[] = ['fake', 'forged', 'replay', 'flood', 'unauth']

const randHex16 = () => {
  const b = new Uint8Array(8)
  crypto.getRandomValues(b)
  return [...b].map((x) => x.toString(16).padStart(2, '0')).join('')
}

/** a made-up reading with no signature (a clever attacker even guesses the next seq) */
export const fakeLine = (seq: number) => JSON.stringify({ t: 's', seq, temp: 99, hum: 5 })

/** a made-up reading with a random "signature" (the attacker does not know the key) */
export function forgedLine(seq: number, sig = randHex16()) {
  const json = JSON.stringify({ t: 's', seq, temp: 99, hum: 5 })
  return json.slice(0, -1) + `,"sig":"${sig}"}`
}

/** many junk readings at once */
export const floodLines = (n: number, seq: number) => Array.from({ length: n }, (_, i) => JSON.stringify({ t: 's', seq: seq + i, temp: Math.round((Math.sin(i) + 1) * 30), hum: 50 }))
