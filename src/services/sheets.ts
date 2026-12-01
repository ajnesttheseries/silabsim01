/**
 * Sends results to the department's Google Sheet (an Apps Script web app, see docs/google-sheets/).
 * Write-only: the page can add rows but never read them, so players cannot see each other's data.
 * Every message carries an id and the script upserts by id, so a resend never makes a duplicate row.
 * Messages wait in a small queue in localStorage until they are delivered (booths lose Wi-Fi).
 */
import { SHEETS_URL } from '../content'
import type { ResultRecord } from './results'

const URL_ = ((import.meta.env.VITE_SHEETS_URL as string | undefined) || SHEETS_URL || '').trim()
export const isSheetsUrl = (u: string) => /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(u)
export const sheetsEnabled = isSheetsUrl(URL_)

export type SheetMsg =
  | ({ type: 'result' } & Record<string, string | number | boolean | null>)
  | ({ type: 'quiz' } & Record<string, string | number | boolean | null>)

const QKEY = 'silab-sheets-queue-v1'
const MAX_QUEUE = 200

const device = () => (typeof window === 'undefined' ? '' : window.innerWidth < 768 ? 'มือถือ' : window.innerWidth < 1100 ? 'แท็บเล็ต' : 'คอมพิวเตอร์')

/** one row of the "ผลการเล่น" sheet */
export function resultMsg(r: ResultRecord, extra: { labName: string; lang: string }): SheetMsg {
  return {
    type: 'result',
    id: r.id,
    lab: r.lab ?? 'aiot',
    labName: extra.labName,
    nickname: r.nickname,
    school: r.school,
    startedAt: new Date(r.startedAt).toISOString(),
    // still playing: leave the finish time empty in the sheet
    finishedAt: r.inProgress ? '' : new Date(r.finishedAt).toISOString(),
    durationMin: Math.round((r.durationS / 60) * 10) / 10,
    missionsPassed: r.missionsPassed.length,
    missionList: r.missionsPassed.join(' '),
    quizScore: r.quizScore,
    quizTotal: r.quizTotal,
    challenge: r.challenge,
    autoScore: r.autoScore,
    hintsUsed: r.hintsUsed,
    guided: r.guided ?? false,
    device: device(),
    lang: extra.lang,
  }
}

/** one row of the "แบบทดสอบสายอาชีพ" sheet */
export function quizMsg(id: string, ranked: string[], who: { nickname: string; school: string; lang: string }): SheetMsg {
  return { type: 'quiz', id, at: new Date().toISOString(), top: ranked[0] ?? '', ranked: ranked.join(' > '), nickname: who.nickname, school: who.school, device: device(), lang: who.lang }
}

function readQueue(): SheetMsg[] {
  try {
    return JSON.parse(localStorage.getItem(QKEY) ?? '[]') as SheetMsg[]
  } catch {
    return []
  }
}
function writeQueue(q: SheetMsg[]) {
  try {
    localStorage.setItem(QKEY, JSON.stringify(q.slice(-MAX_QUEUE)))
  } catch {
    /* storage full or blocked: the row is simply not kept for later */
  }
}

let flushing: Promise<void> | null = null
/** try to deliver everything waiting; stops at the first network failure and keeps the rest */
export function flushSheets(post: typeof fetch = fetch): Promise<void> {
  if (!sheetsEnabled) return Promise.resolve()
  if (flushing) return flushing
  const run = (async () => {
    for (;;) {
      const q = readQueue()
      if (!q.length) return
      const msg = q[0]
      try {
        // a plain-text body keeps this a "simple" request (no CORS preflight, which Apps Script cannot answer);
        // a request that hangs is given up after 15 s so it cannot block the queue
        const res = await post(URL_, { method: 'POST', body: JSON.stringify(msg), redirect: 'follow', signal: AbortSignal.timeout(15000) })
        const body = (await res.json().catch(() => null)) as { ok?: boolean } | null
        if (!res.ok || !body) return // server trouble: try again later
        // delivered, or refused as invalid (retrying would never help): either way it leaves the queue
      } catch {
        return // offline or timed out
      }
      writeQueue(readQueue().filter((m) => m.id !== msg.id || m.type !== msg.type))
    }
  })()
  flushing = run
  // cleared after this assignment (a run that ends at once must not leave a finished promise behind)
  void run.finally(() => {
    if (flushing === run) flushing = null
  })
  return run
}

/** queue a message (replacing an older copy with the same id) and try to send it now */
export async function sendToSheet(msg: SheetMsg, post: typeof fetch = fetch): Promise<'ok' | 'queued' | 'off'> {
  if (!sheetsEnabled) return 'off'
  writeQueue([...readQueue().filter((m) => m.id !== msg.id || m.type !== msg.type), msg])
  await flushSheets(post)
  return readQueue().some((m) => m.id === msg.id && m.type === msg.type) ? 'queued' : 'ok'
}

/** send whatever is still waiting when the page opens and whenever the connection comes back */
export function startSheetsSync() {
  if (!sheetsEnabled || typeof window === 'undefined') return
  void flushSheets()
  window.addEventListener('online', () => void flushSheets())
}
