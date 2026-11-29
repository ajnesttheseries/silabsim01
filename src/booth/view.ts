/** What the photo booth shows right now: idle, or a replay of Saturday at the mall. */
import { aiSees, CUSTOMERS, type Customer } from './engine/booth'
import { REPLAY_MS, useBooth } from './store'

export interface BoothView {
  customer: Customer
  /** 0–1 within this customer's turn */
  t: number
  found: number
  layout: 'tall' | 'wide'
  everyoneInFrame: boolean
  /** smile level per person (0–100) */
  smiles: number[]
  /** the moment the flash fires */
  flash: boolean
  /** countdown shown on screen (fallback), or null */
  countdown: number | null
  coachMsg: string | null
  ok: boolean | null
  replay: boolean
  label: string
}

/** an idle "customer" so the AI view always has something to show */
const PREVIEW: Customer = { id: 'preview', th: 'ทดลองยืนหน้ากล้อง', people: 3, icon: '🙂' }

export function boothView(s: ReturnType<typeof useBooth.getState>, now: number): BoothView {
  const c = s.cfg
  const r = s.replayAt !== null && s.testResults ? (now - s.replayAt) / REPLAY_MS : null
  const replay = r !== null && r >= 0 && r < 1 && !!s.testResults
  const i = replay ? Math.min(CUSTOMERS.length - 1, Math.floor(r! * CUSTOMERS.length)) : -1
  const customer = replay ? CUSTOMERS[i] : PREVIEW
  const t = replay ? r! * CUSTOMERS.length - i : ((now / 4000) % 1)
  const seen = aiSees(c, customer)
  // smiles grow during the turn; the father (2nd person) blinks unless the AI waits for everyone
  const smiles = Array.from({ length: customer.people }, (_, k) => Math.round(Math.min(100, Math.max(0, (t - 0.1 - k * 0.05) * 160))))
  const shotAt = c.faceAI && c.smileShutter && !customer.hidden ? 0.75 : 0.6
  const flash = (c.flashSync ? Math.abs(t - shotAt) < 0.04 : Math.abs(t - shotAt - 0.12) < 0.04) && (customer.id !== 'pay' || c.payLink || !replay)
  const stuck = customer.hidden && !c.fallback
  const countdown = customer.hidden && c.fallback && t > 0.3 && t < shotAt ? Math.max(1, 3 - Math.floor(((t - 0.3) / (shotAt - 0.3)) * 3)) : null
  const coachMsg = customer.hidden ? (c.coach && c.fallback ? 'ไม่เห็นหน้า จะนับถอยหลังให้ โพสท่าเลย!' : null) : !seen.everyoneInFrame && c.coach ? 'ขยับเข้ามาอีกนิด' : c.coach && c.smileShutter ? 'ยิ้มพร้อมกันนะ 😁' : null
  const cp = replay ? s.testResults!.checkpoints.find((x) => x.id === customer.id) : null
  const reacted = replay && t > 0.8
  return {
    customer,
    t,
    found: seen.found,
    layout: seen.layout as 'tall' | 'wide',
    everyoneInFrame: seen.everyoneInFrame,
    smiles,
    flash: flash && !stuck,
    countdown,
    coachMsg,
    ok: reacted && cp ? cp.pass : null,
    replay,
    label: replay ? `${customer.icon} ${customer.th}${reacted && cp ? (cp.pass ? ' → ✓' : ' → ✗') : ''}` : `AI หาหน้า ${c.faceAI ? 'เปิด' : 'ปิด'} · ยิ้มแล้วถ่าย ${c.smileShutter ? 'เปิด' : 'ปิด'} · แฟลชต่อสัญญาณ ${c.flashSync ? 'แล้ว' : 'ยัง'}`,
  }
}
