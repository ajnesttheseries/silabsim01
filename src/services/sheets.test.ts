/**
 * Google Sheets: the Apps Script (docs/google-sheets/Code.gs) runs here against a fake spreadsheet,
 * and the page's send queue runs against a fake network that can be offline.
 */
import { readFileSync } from 'node:fs'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ResultRecord } from './results'

// ---------- a tiny in-memory Google Sheet ----------
function fakeSpreadsheet() {
  const sheets = new Map<string, unknown[][]>()
  const sheet = (rows: unknown[][]) => ({
    appendRow: (r: unknown[]) => void rows.push(r),
    setFrozenRows: () => undefined,
    getLastRow: () => rows.length,
    getRange: (r: number, c: number, nr = 1, nc = 1) => ({
      setFontWeight: () => undefined,
      getValues: () => rows.slice(r - 1, r - 1 + nr).map((row) => row.slice(c - 1, c - 1 + nc)),
      setValues: (v: unknown[][]) => v.forEach((row, i) => (rows[r - 1 + i] = row)),
    }),
  })
  const ss = {
    getSheetByName: (n: string) => (sheets.has(n) ? sheet(sheets.get(n)!) : null),
    insertSheet: (n: string) => {
      sheets.set(n, [])
      return sheet(sheets.get(n)!)
    },
  }
  return { sheets, ss }
}

function loadScript() {
  const { sheets, ss } = fakeSpreadsheet()
  const code = readFileSync(new URL('../../docs/google-sheets/Code.gs', import.meta.url), 'utf8')
  const env = {
    SpreadsheetApp: { getActiveSpreadsheet: () => ss },
    LockService: { getScriptLock: () => ({ waitLock: () => undefined, releaseLock: () => undefined }) },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: (s: string) => ({ body: s, setMimeType() { return this } }) },
  }
  const api = new Function(...Object.keys(env), `${code}\nreturn { doPost, doGet }`)(...Object.values(env)) as {
    doPost: (e: { postData: { contents: string } }) => { body: string }
    doGet: () => { body: string }
  }
  const post = (o: unknown) => JSON.parse(api.doPost({ postData: { contents: JSON.stringify(o) } }).body) as { ok: boolean; error?: string }
  return { sheets, post, get: () => JSON.parse(api.doGet().body) }
}

const result = (over: Record<string, unknown> = {}) => ({ type: 'result', id: 'av-1', lab: 'av', labName: 'AV', nickname: 'มิว', school: 'โรงเรียนทดสอบ', startedAt: '2026-12-01T03:00:00Z', finishedAt: '2026-12-01T03:20:00Z', durationMin: 20, missionsPassed: 7, missionList: '0 1 2 3 4 5 6', quizScore: 4, quizTotal: 5, challenge: 'concert-show', autoScore: 4, hintsUsed: 1, guided: true, device: 'มือถือ', lang: 'th', ...over })

describe('Apps Script (Code.gs)', () => {
  it('answers GET without returning any data', () => {
    expect(loadScript().get()).toEqual({ ok: true, service: 'Virtual SI Lab results' })
  })

  it('creates the results tab with a header, then adds a row', () => {
    const s = loadScript()
    expect(s.post(result())).toEqual({ ok: true })
    const rows = s.sheets.get('ผลการเล่น')!
    expect(rows[0][0]).toBe('id')
    expect(rows).toHaveLength(2)
    expect(rows[1].slice(3, 9)).toEqual(['av', 'AV', 'มิว', 'โรงเรียนทดสอบ', 20, 7])
  })

  it('updates the same row when a result is sent again (no duplicates)', () => {
    const s = loadScript()
    s.post(result())
    s.post(result({ quizScore: 5 }))
    s.post(result({ id: 'av-2' }))
    const rows = s.sheets.get('ผลการเล่น')!
    expect(rows).toHaveLength(3)
    expect(rows[1][10]).toBe(5)
  })

  it('refuses unknown labs and stops text from becoming a formula', () => {
    const s = loadScript()
    expect(s.post(result({ lab: 'hack' })).ok).toBe(false)
    s.post(result({ nickname: '=IMPORTXML("http://x")', school: 'x'.repeat(500), durationMin: 99999 }))
    const row = s.sheets.get('ผลการเล่น')![1]
    expect(row[5]).toBe('\'=IMPORTXML("http://x")')
    expect(String(row[6])).toHaveLength(60)
    expect(row[7]).toBe(600)
  })

  it('saves the career quiz in its own tab', () => {
    const s = loadScript()
    expect(s.post({ type: 'quiz', id: 'q1', at: '2026-12-01T03:00:00Z', top: 'twin', ranked: 'twin > aiot', nickname: '', school: '', device: 'มือถือ', lang: 'th' }).ok).toBe(true)
    expect(s.post({ type: 'quiz', id: 'q2', top: 'nope' }).ok).toBe(false)
    expect(s.sheets.get('แบบทดสอบสายอาชีพ')![1].slice(2, 4)).toEqual(['twin', 'twin > aiot'])
  })
})

// ---------- the page side: queue and retry ----------
describe('send queue', () => {
  const URL_ = 'https://script.google.com/macros/s/AKfyTEST_123/exec'
  let store: Map<string, string>
  beforeEach(() => {
    store = new Map()
    vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) })
    vi.stubEnv('VITE_SHEETS_URL', URL_)
    vi.resetModules()
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
  })

  const rec: ResultRecord = { id: 'r1', lab: 'aiot3', nickname: 'ไม่ระบุชื่อ', school: '', startedAt: 0, finishedAt: 600000, durationS: 600, quizScore: 5, quizTotal: 5, missionsPassed: [0, 1, 2], challenge: 'virtual', autoScore: null, hintsUsed: 0 }

  it('is off without a valid Apps Script URL', async () => {
    const m = await import('./sheets')
    expect(m.isSheetsUrl('https://example.com/exec')).toBe(false)
    expect(m.isSheetsUrl(URL_)).toBe(true)
  })

  it('keeps results while offline and delivers them once, in order, when back online', async () => {
    const m = await import('./sheets')
    expect(m.sheetsEnabled).toBe(true)
    const offline = vi.fn(async () => {
      throw new TypeError('Failed to fetch')
    })
    expect(await m.sendToSheet(m.resultMsg(rec, { labName: 'AIoT 3', lang: 'th' }), offline as unknown as typeof fetch)).toBe('queued')
    // the same result saved again replaces the waiting copy
    expect(await m.sendToSheet(m.resultMsg({ ...rec, quizScore: 4 }, { labName: 'AIoT 3', lang: 'th' }), offline as unknown as typeof fetch)).toBe('queued')
    expect(await m.sendToSheet(m.quizMsg('q1', ['av', 'twin'], { nickname: '', school: '', lang: 'th' }), offline as unknown as typeof fetch)).toBe('queued')
    expect(JSON.parse(store.get('silab-sheets-queue-v1')!)).toHaveLength(2)

    const got: Array<Record<string, unknown>> = []
    const online = vi.fn(async (_u: string, init: { body: string }) => {
      got.push(JSON.parse(init.body))
      return new Response(JSON.stringify({ ok: true }), { status: 200 })
    })
    await m.flushSheets(online as unknown as typeof fetch)
    expect(got.map((g) => [g.type, g.id, g.quizScore ?? null])).toEqual([
      ['result', 'r1', 4],
      ['quiz', 'q1', null],
    ])
    expect(got[0]).toMatchObject({ lab: 'aiot3', missionsPassed: 3, durationMin: 10 })
    expect(JSON.parse(store.get('silab-sheets-queue-v1')!)).toHaveLength(0)
    expect(online.mock.calls[0][0]).toBe(URL_)
  })

  it('still sends after the page opened with nothing waiting (startup sync must not block later sends)', async () => {
    const m = await import('./sheets')
    const ok = vi.fn(async () => new Response(JSON.stringify({ ok: true }), { status: 200 }))
    await m.flushSheets(ok as unknown as typeof fetch) // empty queue, ends at once
    expect(await m.sendToSheet(m.resultMsg(rec, { labName: 'x', lang: 'th' }), ok as unknown as typeof fetch)).toBe('ok')
    expect(ok).toHaveBeenCalledTimes(1)
  })

  it('drops a message the script refuses, but keeps one the server failed on', async () => {
    const m = await import('./sheets')
    const refused = vi.fn(async () => new Response(JSON.stringify({ ok: false, error: 'unknown lab' }), { status: 200 }))
    expect(await m.sendToSheet(m.resultMsg(rec, { labName: 'x', lang: 'th' }), refused as unknown as typeof fetch)).toBe('ok')
    const down = vi.fn(async () => new Response('busy', { status: 503 }))
    expect(await m.sendToSheet(m.resultMsg({ ...rec, id: 'r2' }, { labName: 'x', lang: 'th' }), down as unknown as typeof fetch)).toBe('queued')
  })
})
