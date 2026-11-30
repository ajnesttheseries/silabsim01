/** AV Stage 3 (Simulation & Evaluation): the stage-lighting design, the real measurement and the show. */
import { useEffect } from 'react'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { useDevice } from '../../link/device'
import { adcToLux } from '../../link/protocol'
import { onS3Reset } from '../../registry'
import {
  calibrate,
  colourful,
  CUE_PRESETS,
  judgeShow,
  luxAt,
  METER,
  metrics,
  mixColor,
  preRollFor,
  presetFixture,
  reportItems,
  reportReady,
  setAllPower,
  spreadEvenly,
  type Cue,
  type CueRun,
  type Fixture,
  type Power,
  type ShowResult,
} from './sim'

export interface Measurement {
  /** what the LDR read, converted to lux */
  lux: number
  adc: number
  /** what the model said at the meter spot */
  predicted: number
  color: string
  at: number
}

export interface Av3State {
  fixtures: Fixture[]
  /** the point the student tapped on the heatmap */
  probe: { x: number; y: number } | null
  /** the design passed the spec when evaluated (latched) */
  evalPass: boolean
  /** design colours the real strip confirmed (latched by the runtime) */
  confirmed: string[]
  measuring: boolean
  meas: Measurement | null
  k: number | null
  cues: Cue[]
  running: boolean
  playing: number
  runs: CueRun[]
  show: ShowResult | null
  /** a show run has passed at least once (latched) */
  showPassed: boolean
  /** send each cue this many ms early */
  preRoll: number
  reported: boolean
  /** the last "send report" was refused (something still missing) */
  reportTried: boolean
  addFixture(): void
  updateFixture(id: string, p: Partial<Omit<Fixture, 'id'>>): void
  removeFixture(id: string): void
  spread(): void
  allPower(p: Power): void
  makeColourful(): void
  setProbe(p: { x: number; y: number } | null): void
  evaluate(): boolean
  sendMix(): void
  measure(): void
  doCalibrate(): void
  addCue(c?: Omit<Cue, 'id'>): void
  removeCue(id: string): void
  runShow(): Promise<void>
  setPreRoll(ms: number): void
  submitReport(): boolean
  reset(): void
}

const fresh = () => ({
  fixtures: [] as Fixture[],
  probe: null as Av3State['probe'],
  evalPass: false,
  confirmed: [] as string[],
  measuring: false,
  meas: null as Measurement | null,
  k: null as number | null,
  cues: [] as Cue[],
  running: false,
  playing: -1,
  runs: [] as CueRun[],
  show: null as ShowResult | null,
  showPassed: false,
  preRoll: 0,
  reported: false,
  reportTried: false,
})

let uid = 0
const newId = (p: string) => `${p}${Date.now().toString(36)}${++uid}`
/** bumps on reset so a running show or measurement stops quietly */
let runToken = 0
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))
async function waitFor(ok: () => boolean, ms: number) {
  const end = Date.now() + ms
  while (Date.now() < end) {
    if (ok()) return true
    await sleep(50)
  }
  return ok()
}
export const MAX_FIXTURES = 6

export const useAv3 = create<Av3State>()(
  persist(
    (set, get) => ({
      ...fresh(),
      addFixture: () =>
        set((s) => (s.fixtures.length >= MAX_FIXTURES ? s : { fixtures: [...s.fixtures, { id: newId('f'), ...presetFixture(s.fixtures.length) }] })),
      updateFixture: (id, p) => set((s) => ({ fixtures: s.fixtures.map((f) => (f.id === id ? { ...f, ...p } : f)) })),
      removeFixture: (id) => set((s) => ({ fixtures: s.fixtures.filter((f) => f.id !== id) })),
      spread: () => set((s) => ({ fixtures: spreadEvenly(s.fixtures) })),
      allPower: (p) => set((s) => ({ fixtures: setAllPower(s.fixtures, p) })),
      makeColourful: () => set((s) => ({ fixtures: colourful(s.fixtures) })),
      setProbe: (probe) => set({ probe }),
      evaluate: () => {
        const ok = metrics(get().fixtures).pass
        set((s) => ({ evalPass: s.evalPass || ok }))
        return ok
      },
      sendMix: () => void useDevice.getState().send({ t: 'c', rgb: mixColor(get().fixtures) }),
      measure: () => {
        if (get().measuring) return
        const token = runToken
        set({ measuring: true })
        // give the LDR a moment and wait for a fresh report after the strip changed
        void sleep(1500).then(() => {
          if (token !== runToken) return
          const d = useDevice.getState()
          const fx = get().fixtures
          set({
            measuring: false,
            meas: { lux: adcToLux(d.state.light), adc: d.state.light, predicted: Math.round(luxAt(fx, METER.x, METER.y)), color: d.state.rgb, at: Date.now() },
          })
        })
      },
      doCalibrate: () => {
        const m = get().meas
        if (m) set({ k: calibrate(m.lux, m.predicted) })
      },
      addCue: (c) =>
        set((s) => {
          if (s.cues.length >= 8) return s
          const preset = c ?? CUE_PRESETS[s.cues.length % CUE_PRESETS.length]
          return { cues: [...s.cues, { id: newId('q'), ...preset }] }
        }),
      removeCue: (id) => set((s) => ({ cues: s.cues.filter((c) => c.id !== id) })),
      runShow: async () => {
        const cues = get().cues
        if (get().running || cues.length === 0) return
        const token = ++runToken
        set({ running: true, runs: [], playing: 0 })
        const runs: CueRun[] = []
        for (let i = 0; i < cues.length; i++) {
          if (token !== runToken) return
          const c = cues[i]
          const color = c.color.toLowerCase()
          set({ playing: i })
          const t0 = Date.now()
          const acked0 = useDevice.getState().acked
          // the colour and a short cue beep, in one command
          useDevice.getState().send({ t: 'c', rgb: color, buzz: 1320, ms: 80 })
          // only the board's own reply counts: the ack (round trip) and the colour it reports back
          const ok = await waitFor(() => {
            const d = useDevice.getState()
            return d.acked > acked0 && d.state.rgb === color
          }, 3000)
          if (token !== runToken) return
          runs.push({ id: c.id, color, latency: ok ? useDevice.getState().latency : null, ok })
          set({ runs: [...runs] })
          await sleep(Math.max(0, c.hold - (Date.now() - t0)))
        }
        if (token !== runToken) return
        const show = judgeShow(runs)
        set((s) => ({ running: false, playing: -1, show, showPassed: s.showPassed || show.pass }))
      },
      setPreRoll: (preRoll) => set({ preRoll: Math.max(0, Math.min(3000, Math.round(preRoll))) }),
      submitReport: () => {
        const s = get()
        const ok = reportReady(reportItems(s.fixtures, s.k, s.showPassed, s.preRoll, s.show?.max ?? null))
        set({ reported: s.reported || ok, reportTried: !ok })
        return ok
      },
      reset: () => {
        runToken++
        set(fresh())
      },
    }),
    { name: 'silab-av3-lab', partialize: (s) => ({ ...s, running: false, playing: -1, measuring: false }) },
  ),
)

/** the pre-roll the guide suggests for the last show */
export const suggestedPreRoll = () => preRollFor(useAv3.getState().show)

/** Latches "the real strip confirmed the design colour" the moment the board reports it. */
export function useAv3Runtime() {
  useEffect(() => {
    const latch = (rgb: string) => {
      const lab = useAv3.getState()
      const mix = mixColor(lab.fixtures)
      if (lab.fixtures.length > 0 && rgb === mix && !lab.confirmed.includes(mix)) useAv3.setState({ confirmed: [...lab.confirmed, mix] })
    }
    latch(useDevice.getState().state.rgb)
    const unsub = useDevice.subscribe((d, prev) => {
      if (d.state.rgb !== prev.state.rgb || d.state.seq !== prev.state.seq) latch(d.state.rgb)
    })
    // the design may change while the strip already shows the new mix
    const unsubLab = useAv3.subscribe((s, prev) => {
      if (s.fixtures !== prev.fixtures) latch(useDevice.getState().state.rgb)
    })
    return () => {
      unsub()
      unsubLab()
    }
  }, [])
}

onS3Reset('av3', () => useAv3.getState().reset())
