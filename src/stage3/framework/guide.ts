/** Builds the step-check context from the kit link + the lab's own state, and works out the current step. */
import { useEffect, useState } from 'react'
import { isLive, useDevice } from '../link/device'
import type { S3ProgressStore } from './progress'
import type { S3Ctx, S3LabDef, S3Step } from './types'

/** re-render every second so "is the board still live?" stays true to the clock */
function useClock() {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])
  return now
}

export function useS3Ctx<L>(def: S3LabDef<L>, p: S3ProgressStore): S3Ctx<L> {
  const now = useClock()
  const kit = useDevice((s) => s.state)
  const lastAt = useDevice((s) => s.lastAt)
  const mode = useDevice((s) => s.mode)
  const sent = useDevice((s) => s.sent)
  const acked = useDevice((s) => s.acked)
  const latency = useDevice((s) => s.latency)
  const history = useDevice((s) => s.history)
  const blocked = useDevice((s) => s.blocked)
  const lab = def.useLabState()
  const live = isLive(lastAt, now)
  return {
    kit,
    live,
    mode,
    real: live && mode !== 'virtual',
    sent,
    acked,
    latency,
    history,
    blocked,
    lab,
    seenIntro: p.progress.seenIntro,
    quizDone: p.progress.quiz.length > 0 && p.progress.quiz.every((a) => a !== null),
    seen: p.seen,
  }
}

export interface GuideView<L> {
  steps: Array<{ step: S3Step<L>; done: boolean }>
  index: number
  total: number
  current: S3Step<L> | null
  missionDone: boolean
}

export function guideFor<L>(def: S3LabDef<L>, mission: number, c: S3Ctx<L>): GuideView<L> {
  const m = def.missions[mission] ?? def.missions[0]
  // a step counts as done once it and every step before it are done, so the guide never skips ahead
  let ok = true
  const steps = m.steps.map((step) => {
    ok = ok && safe(() => step.check(c))
    return { step, done: ok }
  })
  const index = steps.findIndex((s) => !s.done)
  return {
    steps,
    index: index >= 0 ? index : steps.length,
    total: steps.length,
    current: index >= 0 ? steps[index].step : null,
    missionDone: index < 0,
  }
}

function safe(f: () => boolean) {
  try {
    return !!f()
  } catch {
    return false
  }
}
