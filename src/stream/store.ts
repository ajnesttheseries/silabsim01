import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { scoreQuiz } from '../engine/quiz'
import { saveResult, type ResultRecord } from '../services/results'
import { sfx } from '../services/sound'
import { useLab } from '../store/lab'
import type { SheetState } from '../ui/LabSheet'
import { STREAM_FINAL_QUIZ, STREAM_MINI_QUIZ, STREAM_MISSIONS, streamObjectives, type DeviceId, type StreamCamera, type StreamCtx } from './engine/missions'
import { defaultStream, runLive, solutionStream, type Phase, type StreamCfg } from './engine/stream'

export type StreamTab = 'mission' | 'look' | 'sound' | 'live'

export interface StreamProgress {
  current: number
  completed: number[]
  found: string[]
  miniAnswers: Array<number | null>
  tutorial: { seenIntro: boolean }
  testScore: { score: number; total: number } | null
  finalAnswers: Array<number | null>
  hintLevel: Record<number, number>
  hintsUsed: number
  guidedUsed: boolean
  startedAt: number | null
  finishedAt: number | null
  resultId: string | null
}

const freshProgress = (): StreamProgress => ({
  current: 0,
  completed: [],
  found: [],
  miniAnswers: [null, null, null],
  tutorial: { seenIntro: false },
  testScore: null,
  finalAnswers: STREAM_FINAL_QUIZ.map(() => null),
  hintLevel: {},
  hintsUsed: 0,
  guidedUsed: false,
  startedAt: null,
  finishedAt: null,
  resultId: null,
})

export type LiveResult = ReturnType<typeof runLive>

interface StreamState {
  cfg: StreamCfg
  progress: StreamProgress
  guided: boolean
  testResults: LiveResult | null
  /** performance.now() when the live replay started, or null */
  replayAt: number | null
  /** time of day shown in the scene outside the replay */
  phase: Phase
  selection: DeviceId | null
  camera: { preset: StreamCamera; nonce: number }
  panelTab: StreamTab
  sheet: SheetState
  showTheory: boolean

  set(p: Partial<StreamCfg>): void
  setPhase(p: Phase): void
  runTest(): void
  loadSolution(mission: number): void
  select(d: DeviceId | null): void
  markFound(id: string): void
  answerMini(i: number, c: number): void
  answerFinal(i: number, c: number): void
  tutorialFlag(k: 'seenIntro'): void
  goMission(i: number): void
  resetMission(): void
  useHint(): number
  setGuided(on: boolean): void
  setCamera(p: StreamCamera): void
  setTab(t: StreamTab): void
  setSheet(s: SheetState): void
  setTheory(on: boolean): void
  finishLab(): void
  /** silent: an automatic progress update (no message, row marked as still playing) */
  saveResult(silent?: boolean): Promise<void>
  restartAll(): void
}

let uid = Date.now() % 100000
const newId = (p: string) => `${p}-${(++uid).toString(36)}`
const toast = (k: 'ok' | 'error' | 'info' | 'warn', t: string) => useLab.getState().toast(k, t)
/** length of the live replay in the scene (ms) */
export const REPLAY_MS = 15000

export function streamCtx(s: Pick<StreamState, 'cfg' | 'progress'>): StreamCtx {
  const p = s.progress
  return {
    tutorial: p.tutorial,
    found: p.found,
    miniQuizCorrect: scoreQuiz(STREAM_MINI_QUIZ, p.miniAnswers),
    cfg: s.cfg,
    testScore: p.testScore,
    finalDone: p.finalAnswers.every((a) => a !== null),
  }
}

function solutionFor(m: number, cur: StreamCfg): StreamCfg {
  const s = solutionStream()
  if (m === 2) return { ...cur, autoLight: true }
  if (m === 3) return { ...cur, noiseAI: true, ducking: true, music: Math.max(cur.music, 60) }
  if (m === 4) return { ...cur, autoFrame: true, background: 'blur' }
  if (m === 5) return { ...cur, adaptive: true, quality: s.quality }
  return cur
}

export const useStream = create<StreamState>()(
  persist(
    (set, get) => {
      const apply = (cfg: StreamCfg) => {
        set({ cfg })
        checkMissions()
      }
      const checkMissions = () => {
        const s = get()
        if (useLab.getState().route !== 'stream') return
        const m = STREAM_MISSIONS[s.progress.current]
        if (!m || s.progress.completed.includes(m.id)) return
        if (Object.values(streamObjectives(m, streamCtx(s))).every(Boolean)) {
          set({ progress: { ...s.progress, completed: [...s.progress.completed, m.id], guidedUsed: s.progress.guidedUsed || (s.guided && m.id >= 2 && m.id <= 5) } })
          sfx.success()
          toast('ok', `ผ่านภารกิจ "${m.title}" แล้ว เก่งมาก! 🎉`)
        }
      }

      return {
        cfg: defaultStream(),
        progress: freshProgress(),
        guided: true,
        testResults: null,
        replayAt: null,
        phase: 'sunny',
        selection: null,
        camera: { preset: 'overview', nonce: 0 },
        panelTab: 'mission',
        sheet: 'peek',
        showTheory: false,

        set: (p) => {
          apply({ ...get().cfg, ...p })
          sfx.click()
        },
        setPhase: (phase) => {
          set({ phase })
          sfx.click()
        },
        runTest: () => {
          const s = get()
          const r = runLive(s.cfg)
          set({ testResults: r, replayAt: performance.now(), progress: { ...s.progress, testScore: { score: r.score, total: r.total } } })
          if (r.score >= r.total) sfx.success()
          else sfx.error()
          checkMissions()
        },
        loadSolution: (m) => {
          apply(solutionFor(m, get().cfg))
          toast('info', 'ตั้งค่าตามเฉลยให้แล้ว ลองดูว่าแต่ละค่าตั้งไว้อย่างไร')
        },
        select: (selection) => {
          set({ selection })
          if (!selection) return
          sfx.select()
          get().markFound(selection)
        },
        markFound: (id) => {
          const p = get().progress
          if (!p.found.includes(id)) set({ progress: { ...p, found: [...p.found, id] } })
          checkMissions()
        },
        answerMini: (i, c) => {
          const p = get().progress
          const miniAnswers = [...p.miniAnswers]
          miniAnswers[i] = c
          set({ progress: { ...p, miniAnswers } })
          if (STREAM_MINI_QUIZ[i].answer === c) sfx.correct()
          else sfx.error()
          checkMissions()
        },
        answerFinal: (i, c) => {
          const p = get().progress
          if (p.finalAnswers[i] !== null) return
          const finalAnswers = [...p.finalAnswers]
          finalAnswers[i] = c
          set({ progress: { ...p, finalAnswers } })
          if (STREAM_FINAL_QUIZ[i].answer === c) sfx.correct()
          else sfx.error()
          checkMissions()
        },
        tutorialFlag: (k) => {
          const p = get().progress
          set({ progress: { ...p, tutorial: { ...p.tutorial, [k]: true } } })
          checkMissions()
        },
        goMission: (i) => {
          const p = get().progress
          if (i > 0 && !p.completed.includes(i - 1)) {
            toast('info', 'ภารกิจนี้ยังล็อกอยู่ ผ่านภารกิจก่อนหน้าก่อนนะ')
            return
          }
          set({ progress: { ...p, current: i }, panelTab: 'mission', showTheory: false, selection: null, replayAt: null })
          sfx.click()
          checkMissions()
        },
        resetMission: () => {
          const p = get().progress
          const m = p.current
          const d = defaultStream()
          const back: Partial<StreamCfg> =
            m === 2 ? { autoLight: d.autoLight, light: d.light } : m === 3 ? { noiseAI: d.noiseAI, ducking: d.ducking, music: d.music } : m === 4 ? { autoFrame: d.autoFrame, background: d.background } : m === 5 ? { adaptive: d.adaptive, quality: d.quality } : {}
          const extra: Partial<StreamProgress> = m === 1 ? { found: [], miniAnswers: [null, null, null] } : m === 5 ? { testScore: null } : m === 6 ? { finalAnswers: STREAM_FINAL_QUIZ.map(() => null) } : {}
          set({ progress: { ...p, ...extra, completed: p.completed.filter((x) => x !== m) }, testResults: m === 5 ? null : get().testResults, replayAt: null })
          apply({ ...get().cfg, ...back })
          toast('info', 'เริ่มภารกิจนี้ใหม่แล้ว')
        },
        useHint: () => {
          const p = get().progress
          const lvl = Math.min(3, (p.hintLevel[p.current] ?? 0) + 1)
          set({ progress: { ...p, hintLevel: { ...p.hintLevel, [p.current]: lvl }, hintsUsed: p.hintsUsed + 1 } })
          return lvl
        },
        setGuided: (guided) => {
          set({ guided })
          sfx.click()
        },
        setCamera: (preset) => set({ camera: { preset, nonce: get().camera.nonce + 1 } }),
        setTab: (panelTab) => set({ panelTab }),
        setSheet: (sheet) => set({ sheet }),
        setTheory: (showTheory) => set({ showTheory }),
        finishLab: () => {
          const p = get().progress
          set({ progress: { ...p, finishedAt: p.finishedAt ?? Date.now(), resultId: p.resultId ?? newId('stres') } })
          useLab.getState().setRoute('streamsummary')
          void get().saveResult()
        },
        saveResult: async (silent = false) => {
          const s = get()
          const p = s.progress
          const id = p.resultId ?? newId('stres')
          if (!p.resultId) set({ progress: { ...p, resultId: id } })
          const end = p.finishedAt ?? Date.now()
          const profile = useLab.getState().profile
          const rec: ResultRecord = {
            id,
            lab: 'stream',
            nickname: profile.nickname || 'ไม่ระบุชื่อ',
            school: profile.school,
            startedAt: p.startedAt ?? end,
            finishedAt: end,
            inProgress: !p.finishedAt,
            durationS: Math.round((end - (p.startedAt ?? end)) / 1000),
            quizScore: p.finalAnswers.every((a) => a !== null) ? scoreQuiz(STREAM_FINAL_QUIZ, p.finalAnswers) : null,
            quizTotal: STREAM_FINAL_QUIZ.length,
            missionsPassed: [...p.completed].sort(),
            challenge: 'live-hour',
            autoScore: p.testScore?.score ?? null,
            hintsUsed: p.hintsUsed,
            guided: p.guidedUsed,
          }
          const r = await saveResult(rec, { keepLocal: !silent })
          if (silent) return
          toast(r.local ? 'ok' : 'error', r.remote === 'ok' ? 'บันทึกผลแล้ว (ในเครื่องและบนฐานข้อมูล)' : r.remote === 'error' ? `บันทึกในเครื่องแล้ว แต่ส่งขึ้นฐานข้อมูลไม่สำเร็จ: ${r.error}` : 'บันทึกผลในเครื่องนี้แล้ว')
        },
        restartAll: () => {
          set({ progress: freshProgress(), testResults: null, selection: null, replayAt: null, phase: 'sunny' })
          apply(defaultStream())
        },
      }
    },
    {
      name: 'stream-lab-state-v1',
      version: 1,
      partialize: (s) => ({ cfg: s.cfg, progress: s.progress, guided: s.guided }),
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<StreamState>
        const cfg = { ...defaultStream(), ...(p.cfg ?? {}) }
        return { ...current, ...p, cfg, progress: { ...freshProgress(), ...(p.progress ?? {}) } }
      },
    },
  ),
)
