/**
 * Digital Twin stage 2 (3D Modeling) — scanning a real sneaker into a 3D model
 * from phone photos (photogrammetry), for an online shop with 3D view and AR.
 * A simple, explainable model — pure TypeScript so it can be unit-tested.
 */

export type Lighting = 'flash' | 'sun' | 'softbox'
export type Backdrop = 'cluttered' | 'plain'
export type Detail = 'raw' | 'medium' | 'low'
export type TextureRes = '4k' | '2k' | '1k'

export const LIGHT_TH: Record<Lighting, string> = { flash: 'แฟลชมือถือ', sun: 'แดดจากหน้าต่าง', softbox: 'ไฟซอฟต์บ็อกซ์ 2 ดวง' }
export const BACKDROP_TH: Record<Backdrop, string> = { cluttered: 'โต๊ะรก ๆ', plain: 'แท่นหมุนพื้นเรียบ' }
/** triangles in the model at each level of detail */
export const DETAIL: Record<Detail, { th: string; tris: number }> = {
  raw: { th: 'ละเอียดเต็ม', tris: 1_000_000 },
  medium: { th: 'กลาง', tris: 150_000 },
  low: { th: 'หยาบ', tris: 20_000 },
}
export const TEXTURE: Record<TextureRes, { th: string; mb: number }> = { '4k': { th: '4K', mb: 16 }, '2k': { th: '2K', mb: 4 }, '1k': { th: '1K', mb: 1 } }

/** photos per ring needed so each photo overlaps its neighbour enough for the AI to match them */
export const PHOTOS_GOOD = 24
export const RINGS_FULL = 3
/** a phone opens a model smoothly up to this size and triangle count */
export const PHONE_MB = 15
export const PHONE_TRIS = 150_000
/** fewer triangles than this and the laces and logo melt into blobs */
export const DETAIL_TRIS = 100_000

export interface ScanCfg {
  /** circles of photos around the shoe: low (sole), middle, top */
  rings: number
  photosPerRing: number
  lighting: Lighting
  backdrop: Backdrop
  detail: Detail
  texture: TextureRes
  /** a printed scale marker next to the shoe, so the model knows its real size */
  scaleMarker: boolean
}

export const defaultScan = (): ScanCfg => ({ rings: 1, photosPerRing: 8, lighting: 'flash', backdrop: 'cluttered', detail: 'raw', texture: '4k', scaleMarker: false })
export const solutionScan = (): ScanCfg => ({ rings: 3, photosPerRing: 24, lighting: 'softbox', backdrop: 'plain', detail: 'medium', texture: '2k', scaleMarker: true })

export const photoCount = (c: ScanCfg) => c.rings * c.photosPerRing
/** degrees between neighbouring photos on a ring */
export const stepDeg = (c: ScanCfg) => 360 / c.photosPerRing
/** share of each photo that also appears in the next one */
export const overlap = (c: ScanCfg) => Math.max(0, Math.min(0.9, 1 - stepDeg(c) / 50))

export interface ScanResult {
  /** share of the surface rebuilt (holes = 1 - coverage) */
  coverage: number
  /** photos the AI could not place because they overlap too little */
  lostPhotos: number
  /** where the holes are */
  holes: string[]
  /** glare or hard shadows baked into the colours */
  textureIssue: string | null
  /** stray bits of the table floating around the model */
  junk: boolean
  tris: number
  fileMb: number
  smoothOnPhone: boolean
  detailKept: boolean
  trueSize: boolean
}

export function reconstruct(c: ScanCfg): ScanResult {
  const ov = overlap(c)
  const aligned = ov >= 0.6 ? 1 : ov >= 0.4 ? 0.75 : 0.45
  const lostPhotos = Math.round(photoCount(c) * (1 - aligned))
  const holes: string[] = []
  if (c.rings < 3) holes.push('ด้านบนและช่องใส่เท้า')
  if (c.rings < 2) holes.push('พื้นรองเท้าด้านข้าง')
  if (aligned < 1) holes.push('รอยแหว่งตรงช่วงที่รูปต่อกันไม่ติด')
  const coverage = Math.max(0, (Math.min(c.rings, 3) / 3) * aligned)
  const textureIssue = c.lighting === 'flash' ? 'แสงแฟลชสะท้อนเป็นจุดขาวติดบนผิวรองเท้า' : c.lighting === 'sun' ? 'เงาแดดแข็ง ๆ ติดอยู่บนโมเดล หมุนไปทางไหนก็มีเงาเดิม' : null
  const tris = DETAIL[c.detail].tris
  const fileMb = Math.round((tris / 1_000_000) * 40 + TEXTURE[c.texture].mb)
  return {
    coverage,
    lostPhotos,
    holes,
    textureIssue,
    junk: c.backdrop === 'cluttered',
    tris,
    fileMb,
    smoothOnPhone: fileMb <= PHONE_MB && tris <= PHONE_TRIS,
    detailKept: tris >= DETAIL_TRIS,
    trueSize: c.scaleMarker,
  }
}

export interface Checkpoint {
  id: string
  th: string
  pass: boolean
  note: string
}

/** Five customers open the shoe in the shop's app. */
export function runShop(c: ScanCfg) {
  const r = reconstruct(c)
  const checkpoints: Checkpoint[] = [
    {
      id: 'spin',
      th: 'ลูกค้าหมุนดูรอบรองเท้า ไม่มีรูโหว่',
      pass: r.coverage >= 0.99,
      note: r.coverage >= 0.99 ? `ครบทุกด้าน จากรูป ${photoCount(c)} รูป ✓` : `มีรูโหว่: ${r.holes.join(' · ')}`,
    },
    {
      id: 'color',
      th: 'สีและลายเหมือนของจริง ไม่มีแสงสะท้อนหรือเงาติด',
      pass: !r.textureIssue,
      note: r.textureIssue ?? 'แสงนุ่มรอบด้าน สีที่ได้คือสีจริงของรองเท้า ✓',
    },
    {
      id: 'clean',
      th: 'รอบ ๆ โมเดลสะอาด ไม่มีเศษของบนโต๊ะลอยติดมา',
      pass: !r.junk,
      note: r.junk ? 'AI แยกรองเท้าออกจากของบนโต๊ะไม่ได้ มีปากกาและแก้วน้ำลอยติดมาด้วย' : 'แท่นหมุนพื้นเรียบ AI ตัดฉากหลังออกได้หมด ✓',
    },
    {
      id: 'phone',
      th: `เปิดบนมือถือได้ลื่น (ไม่เกิน ${PHONE_MB} MB) และเห็นเชือกผูกกับโลโก้ชัด`,
      pass: r.smoothOnPhone && r.detailKept,
      note: !r.detailKept ? `เหลือ ${r.tris.toLocaleString()} สามเหลี่ยม เชือกผูกและโลโก้หลอมเป็นก้อน` : !r.smoothOnPhone ? `ไฟล์ ${r.fileMb} MB · ${r.tris.toLocaleString()} สามเหลี่ยม มือถือโหลดนานและกระตุก` : `ไฟล์ ${r.fileMb} MB · ${r.tris.toLocaleString()} สามเหลี่ยม เปิดได้ทันที ✓`,
    },
    {
      id: 'ar',
      th: 'วางรองเท้าบนพื้นห้องด้วย AR ขนาดเท่าของจริง',
      pass: r.trueSize,
      note: r.trueSize ? 'ป้ายวัดขนาดในรูปบอกขนาดจริง รองเท้ายาว 27 ซม. เท่าของจริง ✓' : 'โมเดลไม่รู้ขนาดจริง ใน AR รองเท้าใหญ่เท่าโซฟา',
    },
  ]
  return { checkpoints, score: checkpoints.filter((x) => x.pass).length, total: checkpoints.length, result: r }
}
