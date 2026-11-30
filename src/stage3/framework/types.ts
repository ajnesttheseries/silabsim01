/** What a Stage 3 lab provides; the shared framework does the rest (page, guide, kit link, summary). */
import type { ComponentType } from 'react'
import type { Career } from '../../content'
import type { QuizQuestion } from '../../engine/quiz'
import type { Route } from '../../store/lab'
import type { LinkMode, Sample } from '../link/device'
import type { KitState } from '../link/protocol'

export type V3 = [number, number, number]
export type S3Id = 'aiot3' | 'av3' | 'twin3' | 'int3' | 'plat3'

/** Everything a step check can look at. `lab` is the lab's own state. */
export interface S3Ctx<L> {
  kit: KitState
  live: boolean
  mode: LinkMode
  /** a real board (USB or cloud) is attached and reporting */
  real: boolean
  sent: number
  acked: number
  latency: number | null
  history: Sample[]
  blocked: number
  lab: L
  seenIntro: boolean
  quizDone: boolean
  /** parts tapped so far */
  seen: string[]
}

export interface S3Step<L> {
  id: string
  title: string
  why: string
  check: (c: S3Ctx<L>) => boolean
  /** the guide's big button: does the step for the student (or shows where to do it) */
  action?: { label: string; run: () => void }
  /** what to do with the real board instead, e.g. "หมุนลูกบิดบนบอร์ดจริง" */
  real?: string
  /** 3D part the yellow arrow points at */
  part?: string
  /** panel tab this step happens in */
  panel?: string
  camera?: string
}

export interface S3Mission<L> {
  id: number
  title: string
  short: string
  minutes: number
  intro: string
  steps: S3Step<L>[]
  /** short explanations shown in the "theory" fold */
  theory: string[]
}

export interface S3Part {
  name: string
  func: string
  pos: V3
}

export interface S3LabDef<L> {
  id: S3Id
  career: Career['id']
  route: Route
  summaryRoute: Route
  /** "AIoT Lab · Control & Cloud" (kept in English like the other lab titles) */
  name: string
  /** Thai name of the scenario, e.g. "เรือนเพาะชำอัจฉริยะ" */
  place: string
  accent: 'cyan' | 'fuchsia' | 'teal' | 'amber' | 'indigo'
  accentHex: string
  /** welcome paragraph (page 1 of the intro) */
  hello: string
  /** how the real kit is used in this lab (page 2) */
  kitUse: string
  missions: S3Mission<L>[]
  quiz: QuizQuestion[]
  /** the lab's own state */
  useLabState: () => L
  resetLabState: () => void
  tabs: Array<{ id: string; th: string; icon: string; Panel: ComponentType }>
  cameras: Record<string, { pos: V3; target: V3; th: string }>
  /** lab-specific 3D props around the kit */
  Extras?: ComponentType
  /** extra clickable parts besides the kit's own */
  parts?: Record<string, S3Part>
  /** runs while the lab is open (e.g. security gate, flow engine); returns cleanup */
  useRuntime?: () => void
  cert: { topLine: string; title: string; lines: [string, string]; careerLine: string }
}
