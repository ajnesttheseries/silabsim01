// Collect every Thai string in src/ into translation keys, grouped by folder.
// Usage: node scripts/i18n-extract.mjs            -> prints counts of untranslated keys per group
//        node scripts/i18n-extract.mjs <group>    -> writes scripts/i18n-todo/<group>.json (keys still to translate)
// Keys use the same normalisation as src/i18n/normalize.ts: trimmed, single spaces,
// digits -> {n}, template expressions -> {x}.
import { readFileSync, readdirSync, statSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { join, relative, sep } from 'node:path'

const SRC = 'src'
const THAI = /[฀-๿]/
// the home page (Landing + ui/landing/*) is bilingual inline, so it needs no dictionary
const SKIP = [/\.test\.ts$/, /[\\/]i18n[\\/]/, /Landing\.tsx$/, /[\\/]ui[\\/]landing[\\/]/]

function walk(d, out = []) {
  for (const f of readdirSync(d)) {
    const p = join(d, f)
    if (statSync(p).isDirectory()) walk(p, out)
    else if (/\.(ts|tsx)$/.test(f) && !SKIP.some((r) => r.test(p))) out.push(p)
  }
  return out
}

export function normalize(s) {
  return s.replace(/\s+/g, ' ').trim().replace(/\d[\d,.]*/g, (m) => (/\d$/.test(m) ? '{n}' : '{n}' + m.slice(-1)))
}

/** replace ${...} (with nested braces) by {x} */
function templ(body) {
  let out = ''
  for (let i = 0; i < body.length; i++) {
    if (body[i] === '$' && body[i + 1] === '{') {
      let depth = 1
      i += 2
      for (; i < body.length && depth; i++) {
        if (body[i] === '{') depth++
        else if (body[i] === '}') depth--
      }
      i--
      out += '{x}'
    } else out += body[i]
  }
  return out
}

function extract(text) {
  const keys = new Set()
  const add = (s) => {
    if (!THAI.test(s)) return
    const k = normalize(s)
    if (k) keys.add(k)
  }
  // string literals
  for (const m of text.matchAll(/'((?:[^'\\\n]|\\.)*)'/g)) add(m[1].replace(/\\'/g, "'"))
  for (const m of text.matchAll(/"((?:[^"\\\n]|\\.)*)"/g)) add(m[1].replace(/\\"/g, '"'))
  // template literals (single level)
  for (const m of text.matchAll(/`((?:[^`\\]|\\.)*)`/g)) {
    const t = templ(m[1])
    add(t)
    // pieces between expressions also appear on their own when rendered as separate text
  }
  // JSX text segments: between > or } and < or {
  // (JSX text may contain quotation marks, e.g. สร้าง "ร่างแฝด" ของ …)
  for (const m of text.matchAll(/[>}]([^<>{}`]*[฀-๿][^<>{}`]*)(?=[<{])/g)) if (!/[=;]|\)\s*$/.test(m[1])) add(m[1])
  return keys
}

const files = walk(SRC)
const groups = new Map()
const seen = new Set()
for (const f of files) {
  const rel = relative(SRC, f).split(sep)
  const group = rel.length > 1 ? rel[0] : 'root'
  const keys = extract(readFileSync(f, 'utf8'))
  if (!groups.has(group)) groups.set(group, new Set())
  for (const k of keys) {
    if (seen.has(k)) continue
    seen.add(k)
    groups.get(group).add(k)
  }
}

// already translated keys
const done = new Set()
const enDir = join(SRC, 'i18n', 'en')
if (existsSync(enDir)) for (const f of readdirSync(enDir)) if (f.endsWith('.json')) for (const k of Object.keys(JSON.parse(readFileSync(join(enDir, f), 'utf8')))) done.add(k)

const want = process.argv[2]
if (!want) {
  let total = 0
  for (const [g, ks] of groups) {
    const todo = [...ks].filter((k) => !done.has(k)).length
    total += todo
    console.log(`${g}: ${todo} / ${ks.size}`)
  }
  console.log(`TOTAL untranslated: ${total} (translated: ${done.size})`)
} else {
  const ks = [...(groups.get(want) ?? [])].filter((k) => !done.has(k))
  mkdirSync('scripts/i18n-todo', { recursive: true })
  writeFileSync(`scripts/i18n-todo/${want}.json`, JSON.stringify(ks, null, 0).replace(/","/g, '",\n"'))
  console.log(`${want}: ${ks.length} keys -> scripts/i18n-todo/${want}.json`)
}
