/**
 * System Integrator stage 2 (AI Integration) — an AI photo-sticker booth at the mall.
 * The work is wiring AI into a real system: face detection and people counting pick
 * the frame, smile detection fires the shutter in sync with the flash, a fallback
 * keeps the booth working when the AI is unsure, and payment and privacy are
 * connected end to end. A simple, explainable model — pure TypeScript.
 */

export interface BoothCfg {
  /** AI finds faces in the camera image */
  faceAI: boolean
  /** AI counts people and picks the frame (1–2 tall, 3+ wide) */
  autoLayout: boolean
  /** AI watches for smiles and fires the shutter */
  smileShutter: boolean
  /** the flash fires exactly when the shutter opens (trigger signal) */
  flashSync: boolean
  /** if the AI cannot see faces, fall back to a 3-2-1 countdown */
  fallback: boolean
  /** the screen tells people what to do ("ขยับเข้ามาอีกนิด") */
  coach: boolean
  /** QR payment starts the booth automatically */
  payLink: boolean
  /** photos on the server are deleted automatically after 24 hours */
  autoDelete: boolean
}

export const defaultBooth = (): BoothCfg => ({ faceAI: false, autoLayout: false, smileShutter: false, flashSync: false, fallback: false, coach: false, payLink: false, autoDelete: false })
export const solutionBooth = (): BoothCfg => ({ faceAI: true, autoLayout: true, smileShutter: true, flashSync: true, fallback: true, coach: true, payLink: true, autoDelete: true })

export interface Customer {
  id: string
  th: string
  people: number
  /** AI cannot find the faces (masks, hats pulled down) */
  hidden?: boolean
  icon: string
}
export const CUSTOMERS: Customer[] = [
  { id: 'pay', th: 'คู่รักสแกน QR จ่าย 100 บาท', people: 2, icon: '💳' },
  { id: 'group', th: 'แก๊งเพื่อน 4 คนเบียดกันเข้าตู้', people: 4, icon: '👯' },
  { id: 'smile', th: 'ครอบครัวรอจังหวะยิ้มพร้อมกัน', people: 3, icon: '😁' },
  { id: 'mask', th: 'น้องใส่หน้ากากการ์ตูนเข้ามาถ่าย', people: 1, hidden: true, icon: '🎭' },
  { id: 'privacy', th: 'นักเรียนสแกน QR เอารูปลงมือถือ', people: 2, icon: '📲' },
]

export interface Checkpoint {
  id: string
  th: string
  pass: boolean
  note: string
}

/** What the AI sees for a customer: face boxes found, whether the frame fits everyone. */
export function aiSees(c: BoothCfg, cu: Customer) {
  const found = c.faceAI && !cu.hidden ? cu.people : 0
  const layout = c.autoLayout && c.faceAI ? (cu.people >= 3 ? 'wide' : 'tall') : 'tall'
  const everyoneInFrame = layout === 'wide' || cu.people <= 2
  return { found, layout, everyoneInFrame }
}

/** Saturday at the mall: five kinds of customers. */
export function runSaturday(c: BoothCfg) {
  const checkpoints: Checkpoint[] = [
    {
      id: 'pay',
      th: 'จ่ายเงินด้วย QR แล้วตู้เริ่มถ่ายเอง ไม่ต้องเรียกพนักงาน',
      pass: c.payLink,
      note: c.payLink ? 'ระบบจ่ายเงินส่งสัญญาณ "จ่ายแล้ว" ให้ตู้เริ่มทันที ✓' : 'จ่ายเงินแล้วแต่ตู้ไม่รู้ ต้องรอพนักงานมากดเริ่มให้',
    },
    {
      id: 'group',
      th: 'แก๊งเพื่อน 4 คนอยู่ในรูปครบทุกคน',
      pass: c.faceAI && c.autoLayout,
      note: !c.faceAI ? 'กล้องไม่รู้ว่ามีกี่คน ใช้กรอบแนวตั้งเดิม เพื่อน 2 คนหลุดขอบ' : !c.autoLayout ? 'AI เห็น 4 หน้า แต่ระบบไม่ได้เอาจำนวนคนไปเลือกกรอบ เพื่อน 2 คนหลุดขอบ' : 'AI นับได้ 4 คน ระบบเปลี่ยนเป็นกรอบแนวนอนให้ทุกคนอยู่ในรูป ✓',
    },
    {
      id: 'smile',
      th: 'ถ่ายตอนทุกคนยิ้ม รูปสว่าง ไม่เบลอ',
      pass: c.faceAI && c.smileShutter && c.flashSync,
      note: !c.faceAI || !c.smileShutter ? 'ตู้นับถอยหลังแล้วถ่ายเลย ได้รูปคุณพ่อหลับตา น้องกำลังหันไปมา' : !c.flashSync ? 'AI กดชัตเตอร์ตอนทุกคนยิ้ม แต่แฟลชไม่ได้ต่อสัญญาณ ยิงไม่ตรงจังหวะ รูปมืดและเบลอ' : 'AI รอจนทุกคนยิ้ม แล้วส่งสัญญาณให้แฟลชกับชัตเตอร์พร้อมกัน ✓',
    },
    {
      id: 'mask',
      th: 'น้องใส่หน้ากากการ์ตูน AI หาหน้าไม่เจอ ตู้ยังถ่ายได้',
      pass: c.fallback && c.coach,
      note: !c.fallback ? 'AI หาหน้าไม่เจอ ตู้รอยิ้มไปเรื่อย ๆ ไม่ถ่ายสักที น้องร้องไห้' : !c.coach ? 'ตู้สลับไปนับถอยหลังเองแต่ไม่บอก น้องไม่รู้ว่าต้องโพสท่าตอนไหน' : 'AI ไม่มั่นใจ ระบบสลับไปนับถอยหลัง 3-2-1 และขึ้นจอบอกให้โพสท่า ✓',
    },
    {
      id: 'privacy',
      th: 'ได้ QR โหลดรูปลงมือถือ และรูปบนเซิร์ฟเวอร์ถูกลบเองใน 24 ชั่วโมง',
      pass: c.autoDelete,
      note: c.autoDelete ? 'โหลดรูปผ่าน QR ได้ 24 ชั่วโมง แล้วระบบลบทิ้งเอง ตามหลักคุ้มครองข้อมูลส่วนบุคคล ✓' : 'รูปหน้าลูกค้าทุกคนค้างอยู่บนเซิร์ฟเวอร์ไม่มีวันลบ เสี่ยงข้อมูลรั่วและผิดหลัก PDPA',
    },
  ]
  return { checkpoints, score: checkpoints.filter((x) => x.pass).length, total: checkpoints.length }
}
