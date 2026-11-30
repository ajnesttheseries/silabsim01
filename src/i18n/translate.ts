/**
 * Thai → English translation. Thai is the source text everywhere in the app; English
 * comes from dictionaries in ./en/*.json (loaded only when English is chosen).
 * Keys are normalised exactly like scripts/i18n-extract.mjs: trimmed, single spaces,
 * numbers → {n}, template expressions → {x}. English values may use {n}/{x} in the
 * same order, or {1},{2}… to reorder slots.
 */
const THAI = /[฀-๿]/
const NUM = /\d[\d,.]*/g

export const hasThai = (s: string) => THAI.test(s)

/** same rule as the extractor: a trailing , or . after a number stays outside {n} */
export function normalizeKey(s: string) {
  return s.replace(/\s+/g, ' ').trim().replace(NUM, (m) => (/\d$/.test(m) ? '{n}' : '{n}' + m.slice(-1)))
}
const numsOf = (s: string) => (s.match(NUM) ?? []).map((m) => (/\d$/.test(m) ? m : m.slice(0, -1)))

let dict: Map<string, string> | null = null
let patterns: Array<{ re: RegExp; en: string; kinds: Array<'n' | 'x'> }> = []
const memo = new Map<string, string>()
/** Thai strings shown on screen that have no English yet (for finding gaps while testing) */
export const missing = new Set<string>()
// dev only (stripped from production builds): `__i18nMissing` in the console lists gaps
if (import.meta.env.DEV) (globalThis as Record<string, unknown>).__i18nMissing = missing

export const englishReady = () => !!dict

export function setDictionary(entries: Record<string, string>) {
  dict = new Map(Object.entries(entries).filter(([, v]) => !!v))
  memo.clear()
  const esc = (s: string) => s.replace(/[.*+?^$()|[\]\\]/g, '\\$&')
  patterns = [...dict.entries()]
    .filter(([k]) => k.includes('{x}') || k.includes('{n}'))
    .map(([k, en]) => {
      const kinds: Array<'n' | 'x'> = []
      const src = esc(k).replace(/\\?\{(n|x)\\?\}/g, (_, t: 'n' | 'x') => {
        kinds.push(t)
        return t === 'n' ? '(\\d[\\d,.]*?)' : '(.+?)'
      })
      return { re: new RegExp(`^${src}$`), en, kinds, lit: k.replace(/\{[nx]\}/g, '').length }
    })
    // the most specific pattern (most literal text) wins
    .sort((a, b) => b.lit - a.lit)
}

function fill(en: string, values: string[]) {
  let i = 0
  return en.replace(/\{(n|x|\d+)\}/g, (m, t: string) => {
    if (/^\d+$/.test(t)) return values[Number(t) - 1] ?? m
    return values[i++] ?? m
  })
}

function core(s: string): string | null {
  if (!dict) return null
  const key = normalizeKey(s)
  const hit = dict.get(key)
  if (hit !== undefined) return fill(hit, numsOf(s.replace(/\s+/g, ' ').trim()))
  const flat = s.replace(/\s+/g, ' ').trim()
  for (const p of patterns) {
    const m = p.re.exec(flat)
    if (!m) continue
    const vals = m.slice(1).map((v, i) => (p.kinds[i] === 'x' ? translate(v) : v))
    return fill(p.en, vals)
  }
  // compound lines: translate each part
  for (const sep of [' · ', ' — ', ' → ', ' | ', ': ', ', ']) {
    if (!flat.includes(sep)) continue
    const parts = flat.split(sep)
    const tr = parts.map((x) => (hasThai(x) ? (core(x) ?? x) : x))
    if (tr.some((x, i) => x !== parts[i])) return tr.join(sep)
  }
  return null
}

/** Translate one piece of text (keeps the surrounding spaces). Returns it unchanged when there is no English. */
export function translate(s: string): string {
  if (!dict || !s || !hasThai(s)) return s
  const cached = memo.get(s)
  if (cached !== undefined) return cached
  const out = core(s)
  // ", which…" must not keep the space Thai put before the clause
  const lead = out !== null && /^[,.;:!?]/.test(out) ? '' : s.match(/^\s*/)![0]
  const trail = s.match(/\s*$/)![0]
  const res = out === null ? s : lead + out + trail
  if (out === null) missing.add(normalizeKey(s))
  memo.set(s, res)
  return res
}

/** Load every English dictionary (split per lab so each stays small to edit). */
export async function loadEnglish() {
  if (dict) return
  const mods = import.meta.glob<{ default: Record<string, string> }>('./en/*.json')
  const parts = await Promise.all(Object.values(mods).map((load) => load()))
  setDictionary(Object.assign({}, ...parts.map((p) => p.default)))
}
