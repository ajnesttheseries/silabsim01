/**
 * AV Stage 3: the stage-lighting model (pure, no React), so it can be unit-tested.
 * Stage 8 m wide (x) × 4 m deep (y), floor at z = 0. Fixtures hang on a front truss
 * 6 m high, 1 m in front of the stage (y = −1). Illuminance at a floor point:
 *   E = I · cos(incidence) / distance²,  I = power × K × beam falloff (gaussian, ~25° beam)
 */

export type Power = 50 | 100 | 200
export interface Fixture {
  id: string
  /** position along the truss, 0–8 m */
  x: number
  /** aim point on the stage floor */
  aimX: number
  aimY: number
  power: Power
  color: string
}
export interface Cue {
  id: string
  color: string
  /** how long the look holds, ms */
  hold: number
}

export const STAGE = { w: 8, d: 4, nx: 16, ny: 8 }
export const TRUSS = { y: -1, h: 6 }
/** the performance area judged against the spec (central 6 × 3 m) */
export const AREA = { x0: 1, x1: 7, y0: 0.5, y1: 3.5 }
export const SPEC = { avg: 300, uni: 0.6, power: 600 }
export const POWERS: Power[] = [50, 100, 200]
/** full beam angle where the light falls to half, degrees */
export const BEAM_DEG = 25
/** luminous intensity per watt on the beam axis, cd/W (an LED profile spot, roughly) */
export const K = 125
/** where the light meter stands on the stage for the real-vs-model comparison */
export const METER = { x: 4, y: 2 }

const SIGMA = ((BEAM_DEG / 2) * Math.PI) / 180 / Math.sqrt(2 * Math.LN2)

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))

/** illuminance (lux) from one fixture at floor point (px, py) */
export function luxFrom(f: Fixture, px: number, py: number): number {
  const dx = px - f.x
  const dy = py - TRUSS.y
  const dz = -TRUSS.h
  const r2 = dx * dx + dy * dy + dz * dz
  const r = Math.sqrt(r2)
  const ax = f.aimX - f.x
  const ay = f.aimY - TRUSS.y
  const az = -TRUSS.h
  const a = Math.sqrt(ax * ax + ay * ay + az * az)
  const cosA = clamp((dx * ax + dy * ay + dz * az) / (r * a), -1, 1)
  const ang = Math.acos(cosA)
  const falloff = Math.exp(-0.5 * (ang / SIGMA) ** 2)
  const cosI = TRUSS.h / r
  return (f.power * K * falloff * cosI) / r2
}

export const luxAt = (fx: Fixture[], px: number, py: number) => fx.reduce((s, f) => s + luxFrom(f, px, py), 0)

/** lux on the whole stage grid, row by row (ny rows × nx columns, cell centres) */
export function grid(fx: Fixture[]): number[][] {
  const cw = STAGE.w / STAGE.nx
  const ch = STAGE.d / STAGE.ny
  return Array.from({ length: STAGE.ny }, (_, j) => Array.from({ length: STAGE.nx }, (_, i) => luxAt(fx, (i + 0.5) * cw, (j + 0.5) * ch)))
}

export const inArea = (x: number, y: number) => x >= AREA.x0 && x <= AREA.x1 && y >= AREA.y0 && y <= AREA.y1

export interface Metrics {
  avg: number
  min: number
  max: number
  /** min / avg */
  uni: number
  power: number
  mix: string
  ok: { avg: boolean; uni: boolean; power: boolean }
  pass: boolean
}

export function metrics(fx: Fixture[]): Metrics {
  const cw = STAGE.w / STAGE.nx
  const ch = STAGE.d / STAGE.ny
  const g = grid(fx)
  const vals: number[] = []
  g.forEach((row, j) => row.forEach((v, i) => inArea((i + 0.5) * cw, (j + 0.5) * ch) && vals.push(v)))
  const sum = vals.reduce((s, v) => s + v, 0)
  const avg = vals.length ? sum / vals.length : 0
  const min = vals.length ? Math.min(...vals) : 0
  const max = vals.length ? Math.max(...vals) : 0
  const uni = avg > 0 ? min / avg : 0
  const power = fx.reduce((s, f) => s + f.power, 0)
  const ok = { avg: avg >= SPEC.avg, uni: uni >= SPEC.uni, power: power <= SPEC.power }
  return { avg, min, max, uni, power, mix: mixColor(fx), ok, pass: fx.length > 0 && ok.avg && ok.uni && ok.power }
}

// ---- colour ----
export const hexToRgb = (h: string): [number, number, number] => {
  const n = /^#[0-9a-f]{6}$/i.test(h) ? parseInt(h.slice(1), 16) : 0
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}
export const rgbToHex = (r: number, g: number, b: number) => '#' + [r, g, b].map((v) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('')

/** the colour you see where the beams overlap: power-weighted average, brightened so the strongest channel is full */
export function mixColor(fx: Fixture[]): string {
  const total = fx.reduce((s, f) => s + f.power, 0)
  if (!total) return '#000000'
  const acc = [0, 0, 0]
  for (const f of fx) hexToRgb(f.color).forEach((v, i) => (acc[i] += (v * f.power) / total))
  const top = Math.max(...acc)
  if (top <= 0) return '#000000'
  return rgbToHex(...(acc.map((v) => (v * 255) / top) as [number, number, number]))
}

// ---- the guide's helper actions (pure versions; the store calls these) ----
export const FIXTURE_COLORS = ['#ffd8a8', '#ffffff', '#bfdbfe', '#f0abfc', '#fcd34d', '#86efac']

/** the n-th preset fixture: bunched near centre stage at 100 W (good enough to see, not yet to spec) */
export function presetFixture(n: number): Omit<Fixture, 'id'> {
  const x = 3 + (n % 3)
  return { x, aimX: x, aimY: 2, power: 100, color: FIXTURE_COLORS[n % 3] }
}

/** aim depth that evens front and back: a little upstage of centre, because the back is further from the truss */
export const EVEN_AIM_Y = 2.2

/** spread fixtures evenly across the stage width, each aimed straight ahead a little upstage of centre */
export function spreadEvenly(fx: Fixture[]): Fixture[] {
  const n = fx.length
  return fx.map((f, i) => {
    const x = Math.round((((i + 0.5) * STAGE.w) / n) * 10) / 10
    return { ...f, x, aimX: x, aimY: EVEN_AIM_Y }
  })
}

export const setAllPower = (fx: Fixture[], power: Power): Fixture[] => fx.map((f) => ({ ...f, power }))

/** the challenge's colourful look: alternate warm amber and magenta, keep the rest */
export function colourful(fx: Fixture[]): Fixture[] {
  const look = ['#fcd34d', '#f0abfc', '#bfdbfe']
  return fx.map((f, i) => ({ ...f, color: look[i % look.length] }))
}
export const distinctColors = (fx: Fixture[]) => new Set(fx.map((f) => f.color.toLowerCase())).size

// ---- real-vs-model ----
/** calibration factor: what the meter really read ÷ what the model predicted at the same spot */
export function calibrate(measured: number, predicted: number): number | null {
  if (!(predicted > 0) || !Number.isFinite(measured) || measured < 0) return null
  return Math.round((measured / predicted) * 100) / 100
}
/** % error of the model before calibration */
export const modelError = (measured: number, predicted: number) => (measured > 0 ? Math.round(((predicted - measured) / measured) * 100) : 0)

// ---- the show ----
export const CUE_PRESETS: Array<Omit<Cue, 'id'>> = [
  { color: '#ffffff', hold: 1500 },
  { color: '#3b82f6', hold: 1500 },
  { color: '#e879f9', hold: 2000 },
  { color: '#f59e0b', hold: 1500 },
]
export const SHOW_LIMIT_MS = 1000

export interface CueRun {
  id: string
  color: string
  /** round trip web → board → web, ms (null = no reply) */
  latency: number | null
  /** the board reported the new colour */
  ok: boolean
}
export interface ShowResult {
  ran: number
  avg: number | null
  max: number | null
  pass: boolean
  at: number
}

/** judge a finished run: at least 3 cues confirmed by the board and the average round trip under 1 s */
export function judgeShow(runs: CueRun[], at = Date.now()): ShowResult {
  const good = runs.filter((r) => r.ok && r.latency !== null)
  const lats = good.map((r) => r.latency as number)
  const avg = lats.length ? Math.round(lats.reduce((s, v) => s + v, 0) / lats.length) : null
  const max = lats.length ? Math.max(...lats) : null
  return { ran: good.length, avg, max, pass: good.length >= 3 && avg !== null && avg < SHOW_LIMIT_MS, at }
}

/** send each cue this much earlier so the light lands on the beat: the worst round trip, rounded up to 50 ms */
export const preRollFor = (r: ShowResult | null) => (r && r.max !== null ? Math.ceil((r.max + 1) / 50) * 50 : 0)

/** the hand-over report: every item must be true before the system can be signed off */
export function reportItems(fx: Fixture[], k: number | null, showPassed: boolean, preRoll: number, worst: number | null) {
  const m = metrics(fx)
  return {
    avg: m.ok.avg,
    uni: m.ok.uni,
    power: m.ok.power,
    calibrated: k !== null,
    show: showPassed,
    preRoll: showPassed && preRoll > 0 && preRoll >= (worst ?? 0),
  }
}
export const reportReady = (items: ReturnType<typeof reportItems>) => Object.values(items).every(Boolean)

/** 0–1 heat colour for the heatmap: dark → violet → pink → warm white */
export function heatColor(lux: number, top = 600): string {
  const t = clamp(lux / top, 0, 1)
  const stops: Array<[number, number, number]> = [
    [10, 10, 30],
    [88, 28, 135],
    [219, 39, 119],
    [251, 191, 36],
    [255, 250, 235],
  ]
  const p = t * (stops.length - 1)
  const i = Math.min(stops.length - 2, Math.floor(p))
  const k = p - i
  const a = stops[i]
  const b = stops[i + 1]
  return rgbToHex(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k)
}
