/**
 * Result storage. localStorage is always used; Supabase is used in addition when
 * VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY are set at build time.
 */
import type { SupabaseClient } from '@supabase/supabase-js'
import { resultMsg, sendToSheet, sheetsEnabled } from './sheets'

export type LabId = 'aiot' | 'av' | 'twin' | 'integrator' | 'platform' | 'voice' | 'stream' | 'scan' | 'booth' | 'clips' | 'aiot3' | 'av3' | 'twin3' | 'int3' | 'plat3'
export const LAB_TH: Record<LabId, string> = { aiot: 'AIoT & สมองกลฝังตัว', av: 'ภาพ เสียง และแสงอัจฉริยะ', twin: 'ดิจิทัลทวิน', integrator: 'บูรณาการระบบอัจฉริยะ', platform: 'แพลตฟอร์มดิจิทัล', voice: 'AIoT ด่าน 2 Edge AI', stream: 'AV ด่าน 2 เซนเซอร์และ AI', scan: 'ดิจิทัลทวิน ด่าน 2 โมเดล 3 มิติ', booth: 'บูรณาการระบบ ด่าน 2 AI', clips: 'แพลตฟอร์ม ด่าน 2 AI แพลตฟอร์ม', aiot3: 'AIoT ด่าน 3 ควบคุมและคลาวด์', av3: 'AV ด่าน 3 จำลองและประเมิน', twin3: 'ดิจิทัลทวิน ด่าน 3 จำลองและควบคุม', int3: 'บูรณาการระบบ ด่าน 3 ซอฟต์แวร์', plat3: 'แพลตฟอร์ม ด่าน 3 ความปลอดภัย' }

export interface ResultRecord {
  id: string
  /** which career lab (older records without it are AIoT) */
  lab?: LabId
  nickname: string
  school: string
  startedAt: number
  finishedAt: number
  durationS: number
  quizScore: number | null
  quizTotal: number
  missionsPassed: number[]
  challenge: string | null
  autoScore: number | null
  hintsUsed: number
  /** used guided step-by-step mode for at least one mission */
  guided?: boolean
  /** still playing: an automatic progress update, not a finished stage */
  inProgress?: boolean
}

const KEY = 'aiot-lab-results-v1'
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anon = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined
export const supabaseEnabled = !!(url && anon)
export const STAFF_PIN = (import.meta.env.VITE_STAFF_PIN as string | undefined) || '2468'
const TABLE = 'lab_results'

let client: Promise<SupabaseClient> | null = null
function sb() {
  if (!supabaseEnabled) return null
  client ??= import('@supabase/supabase-js').then((m) => m.createClient(url!, anon!))
  return client
}

export function loadLocalResults(): ResultRecord[] {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? (JSON.parse(raw) as ResultRecord[]) : []
  } catch {
    return []
  }
}

export async function saveResult(r: ResultRecord, opts: { keepLocal?: boolean } = {}): Promise<{ local: boolean; remote: 'ok' | 'off' | 'error' | 'queued'; error?: string }> {
  let local = false
  // automatic progress updates go to the Sheet only; this device's list keeps saved and finished plays
  if (opts.keepLocal !== false) try {
    const list = loadLocalResults().filter((x) => x.id !== r.id)
    list.push(r)
    localStorage.setItem(KEY, JSON.stringify(list.slice(-500)))
    local = true
  } catch {
    local = false
  }
  // Google Sheet (if set up): queued and retried until delivered
  let sheet: 'ok' | 'queued' | 'off' = 'off'
  if (sheetsEnabled) {
    const lang = typeof document === 'undefined' ? 'th' : document.documentElement.lang || 'th'
    sheet = await sendToSheet(resultMsg(r, { labName: LAB_TH[r.lab ?? 'aiot'], lang })).catch(() => 'queued' as const)
  }
  const c = sb()
  if (!c) return { local, remote: sheet }
  try {
    const { error } = await (await c).from(TABLE).upsert({
      id: r.id,
      lab: r.lab ?? 'aiot',
      nickname: r.nickname,
      school: r.school,
      started_at: new Date(r.startedAt).toISOString(),
      finished_at: new Date(r.finishedAt).toISOString(),
      duration_s: r.durationS,
      quiz_score: r.quizScore,
      quiz_total: r.quizTotal,
      missions_passed: r.missionsPassed,
      challenge: r.challenge,
      auto_score: r.autoScore,
      hints_used: r.hintsUsed,
      guided: r.guided ?? false,
    })
    if (error) return { local, remote: 'error', error: error.message }
    return { local, remote: 'ok' }
  } catch (e) {
    return { local, remote: 'error', error: String(e) }
  }
}

export async function fetchRemoteResults(): Promise<ResultRecord[] | { error: string }> {
  const c = sb()
  if (!c) return { error: 'off' }
  const { data, error } = await (await c).from(TABLE).select('*').order('finished_at', { ascending: false }).limit(1000)
  if (error) return { error: error.message }
  return (data ?? []).map((d: Record<string, unknown>) => ({
    id: String(d.id),
    lab: (d.lab as LabId) ?? 'aiot',
    nickname: String(d.nickname ?? ''),
    school: String(d.school ?? ''),
    startedAt: Date.parse(String(d.started_at)),
    finishedAt: Date.parse(String(d.finished_at)),
    durationS: Number(d.duration_s ?? 0),
    quizScore: d.quiz_score == null ? null : Number(d.quiz_score),
    quizTotal: Number(d.quiz_total ?? 5),
    missionsPassed: (d.missions_passed as number[]) ?? [],
    challenge: (d.challenge as string) ?? null,
    autoScore: d.auto_score == null ? null : Number(d.auto_score),
    hintsUsed: Number(d.hints_used ?? 0),
    guided: Boolean(d.guided),
  }))
}
