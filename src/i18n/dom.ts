/**
 * Live page translation: when English is on, every Thai text node and label attribute
 * on screen is swapped for its English version, and swapped back when Thai is chosen.
 * React keeps rendering Thai; this layer follows its updates with a MutationObserver.
 * Canvas text (3D labels, holograms, certificates) is translated by patching fillText.
 */
import { hasThai, translate } from './translate'

const ATTRS = ['aria-label', 'placeholder', 'title', 'alt'] as const
let lang: 'th' | 'en' = 'th'
const original = new WeakMap<Text, string>()
const written = new WeakMap<Text, string>()
const attrOriginal = new WeakMap<Element, Record<string, string>>()
let observer: MutationObserver | null = null

const skip = (n: Node) => {
  const el = n.nodeType === 1 ? (n as Element) : n.parentElement
  return !el || !!el.closest('[data-no-tr], script, style, textarea, code')
}

function onText(node: Text) {
  const v = node.nodeValue ?? ''
  if (written.get(node) === v) return // our own write
  original.set(node, v)
  if (lang !== 'en' || !hasThai(v) || skip(node)) return
  let t = translate(v)
  if (t !== v) {
    // Thai needs no space between a word and a neighbouring <b>…</b>; English does
    const THAI_EDGE = /[฀-๿]/
    const prev = node.previousSibling?.textContent ?? ''
    const next = node.nextSibling?.textContent ?? ''
    if (THAI_EDGE.test(v[0]) && /^[\w"(]/.test(t) && prev && !/[\s("'/]$/.test(prev)) t = ' ' + t
    if (THAI_EDGE.test(v[v.length - 1]) && /[\w")]$/.test(t) && next && !/^[\s.,;:!?)"'/]/.test(next)) t = t + ' '
    written.set(node, t)
    node.nodeValue = t
  }
}

function onAttrs(el: Element) {
  if (skip(el)) return
  for (const a of ATTRS) {
    const v = el.getAttribute(a)
    if (v === null) continue
    const rec = attrOriginal.get(el) ?? {}
    const mine = rec[`w:${a}`]
    if (mine === v) continue
    rec[a] = v
    attrOriginal.set(el, rec)
    if (lang === 'en' && hasThai(v)) {
      const t = translate(v)
      if (t !== v) {
        rec[`w:${a}`] = t
        el.setAttribute(a, t)
      }
    }
  }
}

function walk(root: Node, fn: (t: Text) => void, fe: (e: Element) => void) {
  if (root.nodeType === 3) return fn(root as Text)
  if (root.nodeType !== 1) return
  fe(root as Element)
  const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT)
  for (let n = tw.nextNode(); n; n = tw.nextNode()) {
    if (n.nodeType === 3) fn(n as Text)
    else fe(n as Element)
  }
}

/** Apply the current language to the whole page. */
export function applyLanguage(next: 'th' | 'en') {
  lang = next
  document.documentElement.lang = next
  document.title = next === 'en' ? 'Virtual SI Lab — Virtual Engineering Labs' : 'Virtual SI Lab — ห้องปฏิบัติการวิศวกรรมเสมือนจริง'
  walk(
    document.body,
    (t) => {
      if (next === 'en') {
        if (!original.has(t)) original.set(t, t.nodeValue ?? '')
        onText(t)
      } else {
        const o = original.get(t)
        if (o !== undefined && written.get(t) === t.nodeValue) {
          written.delete(t)
          t.nodeValue = o
        }
      }
    },
    (e) => {
      if (next === 'en') onAttrs(e)
      else {
        const rec = attrOriginal.get(e)
        if (!rec) return
        for (const a of ATTRS) if (rec[a] !== undefined && e.getAttribute(a) === rec[`w:${a}`]) e.setAttribute(a, rec[a])
        attrOriginal.delete(e)
      }
    },
  )
  if (!observer) {
    observer = new MutationObserver((ms) => {
      for (const m of ms) {
        if (m.type === 'characterData') onText(m.target as Text)
        else if (m.type === 'attributes') onAttrs(m.target as Element)
        else m.addedNodes.forEach((n) => walk(n, onText, onAttrs))
      }
    })
    observer.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: [...ATTRS] })
  }
}

/** Canvas text goes through the same dictionary (3D signs, holograms, certificates). */
let patched = false
export function patchCanvasText() {
  if (patched || typeof CanvasRenderingContext2D === 'undefined') return
  patched = true
  const p = CanvasRenderingContext2D.prototype
  const fill = p.fillText
  const stroke = p.strokeText
  const measure = p.measureText
  const tr = (s: unknown) => (lang === 'en' ? translate(String(s)) : String(s))
  p.fillText = function (text: string, x: number, y: number, max?: number) {
    return max === undefined ? fill.call(this, tr(text), x, y) : fill.call(this, tr(text), x, y, max)
  }
  p.strokeText = function (text: string, x: number, y: number, max?: number) {
    return max === undefined ? stroke.call(this, tr(text), x, y) : stroke.call(this, tr(text), x, y, max)
  }
  p.measureText = function (text: string) {
    return measure.call(this, tr(text))
  }
}

export const currentLang = () => lang
