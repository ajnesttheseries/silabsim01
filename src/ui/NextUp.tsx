/**
 * "What's next?" on every summary page: one big button for the obvious next lab
 * (the other stage of this career first, then a new career), plus every other lab
 * one tap away with its status. Thai source text; English comes from the dictionary.
 */
import type { CSSProperties } from 'react'
import { AV_MISSIONS } from '../av/engine/missions'
import { useAv } from '../av/store'
import { BOOTH_MISSIONS } from '../booth/engine/missions'
import { useBooth } from '../booth/store'
import { CLIPS_MISSIONS } from '../clips/engine/missions'
import { useClips } from '../clips/store'
import { CAREERS } from '../content'
import { MISSIONS } from '../engine/missions'
import { INT_MISSIONS } from '../integrator/engine/missions'
import { useInt } from '../integrator/store'
import { PLAT_MISSIONS } from '../platform/engine/missions'
import { usePlat } from '../platform/store'
import { SCAN_MISSIONS } from '../scan/engine/missions'
import { useScan } from '../scan/store'
import { useLab, type Route } from '../store/lab'
import { STREAM_MISSIONS } from '../stream/engine/missions'
import { useStream } from '../stream/store'
import { TWIN_MISSIONS } from '../twin/engine/missions'
import { useTwin } from '../twin/store'
import { S3_META, s3Store } from '../stage3/registry'
import { VOICE_MISSIONS } from '../voice/engine/missions'
import { useVoice } from '../voice/store'

type CareerId = 'aiot' | 'av' | 'twin' | 'integrator' | 'platform'
/** the route that opens each lab; also used as its id */
export type LabRoute = 'lab' | 'voice' | 'av' | 'stream' | 'twin' | 'scan' | 'integrator' | 'booth' | 'platform' | 'clips' | 'aiot3' | 'av3' | 'twin3' | 'int3' | 'plat3'
type Prog = { completed: number[]; startedAt: number | null; finishedAt: number | null }
interface ProgStore {
  getState: () => { progress: Prog }
  setState: (p: { progress: Prog }) => void
}

const ACCENT: Record<CareerId, string> = { aiot: '#22d3ee', av: '#e879f9', twin: '#2dd4bf', integrator: '#fbbf24', platform: '#818cf8' }
const LABS: Array<{ route: LabRoute; career: CareerId; stage: 0 | 1 | 2; missions: Array<{ minutes: number }> }> = [
  { route: 'lab', career: 'aiot', stage: 0, missions: MISSIONS },
  { route: 'voice', career: 'aiot', stage: 1, missions: VOICE_MISSIONS },
  { route: 'av', career: 'av', stage: 0, missions: AV_MISSIONS },
  { route: 'stream', career: 'av', stage: 1, missions: STREAM_MISSIONS },
  { route: 'twin', career: 'twin', stage: 0, missions: TWIN_MISSIONS },
  { route: 'scan', career: 'twin', stage: 1, missions: SCAN_MISSIONS },
  { route: 'integrator', career: 'integrator', stage: 0, missions: INT_MISSIONS },
  { route: 'booth', career: 'integrator', stage: 1, missions: BOOTH_MISSIONS },
  { route: 'platform', career: 'platform', stage: 0, missions: PLAT_MISSIONS },
  { route: 'clips', career: 'platform', stage: 1, missions: CLIPS_MISSIONS },
  // Stage 3 labs that are playable
  ...S3_META.filter((m) => m.ready).map((m) => ({ route: m.route as LabRoute, career: m.career as CareerId, stage: 2 as const, missions: m.minutes.map((minutes) => ({ minutes })) })),
]

function useAllProgress(): Record<LabRoute, Prog> {
  return {
    lab: useLab((s) => s.progress),
    voice: useVoice((s) => s.progress),
    av: useAv((s) => s.progress),
    stream: useStream((s) => s.progress),
    twin: useTwin((s) => s.progress),
    scan: useScan((s) => s.progress),
    integrator: useInt((s) => s.progress),
    booth: useBooth((s) => s.progress),
    platform: usePlat((s) => s.progress),
    clips: useClips((s) => s.progress),
    aiot3: s3Store(S3_META[0])((s) => s.progress),
    av3: s3Store(S3_META[1])((s) => s.progress),
    twin3: s3Store(S3_META[2])((s) => s.progress),
    int3: s3Store(S3_META[3])((s) => s.progress),
    plat3: s3Store(S3_META[4])((s) => s.progress),
  }
}
const STORES: Partial<Record<LabRoute, ProgStore>> = {
  voice: useVoice as unknown as ProgStore,
  av: useAv as unknown as ProgStore,
  stream: useStream as unknown as ProgStore,
  twin: useTwin as unknown as ProgStore,
  scan: useScan as unknown as ProgStore,
  integrator: useInt as unknown as ProgStore,
  booth: useBooth as unknown as ProgStore,
  platform: usePlat as unknown as ProgStore,
  clips: useClips as unknown as ProgStore,
}
const SUMMARY: Record<LabRoute, Route> = {
  lab: 'summary',
  voice: 'voicesummary',
  av: 'avsummary',
  stream: 'streamsummary',
  twin: 'twinsummary',
  scan: 'scansummary',
  integrator: 'intsummary',
  booth: 'boothsummary',
  platform: 'platsummary',
  clips: 'clipssummary',
  aiot3: 'aiot3summary',
  av3: 'av3summary',
  twin3: 'twin3summary',
  int3: 'int3summary',
  plat3: 'plat3summary',
}

/** open a lab the same way the home page does (stamp the start time once) */
function openLab(route: LabRoute, finished: boolean) {
  const lab = useLab.getState()
  if (finished) return lab.setRoute(SUMMARY[route])
  if (route === 'lab') return lab.startLab()
  const st = STORES[route]
  // Stage 3 labs stamp their start time when the intro closes
  if (!st) return lab.setRoute(route)
  const p = st.getState().progress
  if (!p.startedAt) st.setState({ progress: { ...p, startedAt: Date.now() } })
  lab.setRoute(route)
}

export function NextUp({ current }: { current: LabRoute }) {
  const prog = useAllProgress()
  const here = LABS.find((l) => l.route === current)!
  const career = (id: CareerId) => CAREERS.find((c) => c.id === id)!
  const info = LABS.map((l) => {
    const p = prog[l.route]
    return { ...l, p, finished: p.finishedAt !== null, started: p.startedAt !== null, minutes: l.missions.reduce((a, m) => a + m.minutes, 0) }
  })
  const others = info.filter((l) => l.route !== current)
  const sibling = others.find((l) => l.career === here.career && !l.finished)
  // otherwise: something already started, then a new career's first stage, then anything left
  const next =
    sibling ??
    others.find((l) => l.started && !l.finished) ??
    others.find((l) => l.stage === 0 && !l.finished && !info.some((x) => x.career === l.career && x.started)) ??
    others.find((l) => !l.finished)
  const allDone = info.every((l) => l.finished)

  return (
    <section className="mb-6 rounded-2xl border border-cyan-400/40 bg-ink-900/60 p-4">
      <h2 className="mb-3 text-lg font-bold text-cyan-100">🧭 ต่อจากนี้ไปไหนดี?</h2>
      {allDone ? (
        <p className="mb-3 rounded-xl bg-emerald-500/15 p-3 text-sm text-emerald-100">🎉 ผ่านครบทั้ง 10 ห้องแล้ว! สุดยอดมาก ลองเล่นห้องที่ชอบอีกรอบ หรือชวนเพื่อนมาแข่งกันก็ได้</p>
      ) : (
        next && (
          <button
            className="mb-4 flex w-full items-center gap-3 rounded-2xl p-3 text-left shadow-lg transition active:scale-[0.99]"
            style={{ background: ACCENT[next.career], color: '#020617' }}
            onClick={() => openLab(next.route, next.finished)}
          >
            <span className="text-3xl leading-none">{career(next.career).icon}</span>
            <span className="min-w-0 flex-1">
              <span className="block text-xs font-bold opacity-90">{next === sibling ? (next.stage === 1 ? 'ต่อด่าน 2 ของสายนี้' : 'ลองด่าน 1 ของสายนี้') : next.started ? 'เล่นต่อจากที่ค้างไว้' : 'ลองสายอาชีพใหม่'}</span>
              <span className="block font-extrabold leading-snug">
                {career(next.career).th} · ด่าน {next.stage + 1}: {career(next.career).areas[next.stage].th}
              </span>
              <span className="block text-xs font-semibold opacity-90">
                {next.started ? `ทำไปแล้ว ${next.p.completed.length}/${next.missions.length} ภารกิจ` : `ประมาณ ${next.minutes} นาที`}
              </span>
            </span>
            <span className="text-xl font-black" aria-hidden>
              →
            </span>
          </button>
        )
      )}
      <p className="mb-2 text-xs font-semibold text-slate-400">ห้องอื่น ๆ ทั้งหมด</p>
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {others
          .filter((l) => l !== next)
          .map((l) => (
            <li key={l.route}>
              <button
                className="flex h-full min-h-11 w-full flex-col items-start rounded-xl border bg-ink-800/60 p-2.5 text-left hover:bg-ink-700/70"
                style={{ borderColor: `${ACCENT[l.career]}66` } as CSSProperties}
                onClick={() => openLab(l.route, l.finished)}
              >
                <span className="text-xs font-bold text-white">
                  {career(l.career).icon} ด่าน {l.stage + 1}
                </span>
                <span className="text-xs leading-snug text-slate-300">{career(l.career).areas[l.stage].th}</span>
                <span className="mt-auto pt-1 text-[0.7rem] font-semibold" style={{ color: l.finished ? '#86efac' : ACCENT[l.career] }}>
                  {l.finished ? '✓ ผ่านแล้ว' : l.started ? `▶ ${l.p.completed.length}/${l.missions.length}` : `⏱ ~${l.minutes} นาที`}
                </span>
              </button>
            </li>
          ))}
      </ul>
    </section>
  )
}
