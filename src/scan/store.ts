import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { scoreQuiz } from '../engine/quiz'
import { saveResult, type ResultRecord } from '../services/results'
import { sfx } from '../services/sound'
import { useLab } from '../store/lab'
import type { SheetState } from '../ui/LabSheet'
import { SCAN_FINAL_QUIZ, SCAN_MINI_QUIZ, SCAN_MISSIONS, scanObjectives, type DeviceId, type ScanCamera, type ScanCtx } from './engine/missions'
import { defaultScan, runShop, solutionScan, type ScanCfg } from './engine/scan'

export type ScanTab = 'mission' | 'shoot' | 'build' | 'shop'

export interface ScanProgress {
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

const freshProgress = (): ScanProgress => ({
  current: 0,
  completed: [],
  found: [],
  miniAnswers: [null, null, null],
  tutorial: { seenIntro: false },
  testScore: null,
  finalAnswers: SCAN_FINAL_QUIZ.map(() => null),
  hintLevel: {},
  hintsUsed: 0,
  guidedUsed: false,
  startedAt: null,
  finishedAt: null,
  resultId: null,
})

export type ShopResult = ReturnType<typeof runShop>

interface ScanState {
  cfg: ScanCfg
  progress: ScanProgress
  guided: boolean
  testResults: ShopResult | null
  /** performance.now() when the live replay started, or null */
  replayAt: number | null
  /** performance.now() when the last photo shoot started (for the scene animation), or null */
  shootAt: number | null
  selection: DeviceId | null
  camera: { preset: ScanCamera; nonce: number }
  panelTab: ScanTab
  sheet: SheetState
  showTheory: boolean

  set(p: Partial<ScanCfg>): void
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
  setCamera(p: ScanCamera): void
  setTab(t: ScanTab): void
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
/** length of the customer replay in the scene (ms) */
export const REPLAY_MS = 15000

export function scanCtx(s: Pick<ScanState, 'cfg' | 'progress'>): ScanCtx {
  const p = s.progress
  return {
    tutorial: p.tutorial,
    found: p.found,
    miniQuizCorrect: scoreQuiz(SCAN_MINI_QUIZ, p.miniAnswers),
    cfg: s.cfg,
    testScore: p.testScore,
    finalDone: p.finalAnswers.every((a) => a !== null),
  }
}

function solutionFor(m: number, cur: ScanCfg): ScanCfg {
  const s = solutionScan()
  if (m === 2) return { ...cur, rings: s.rings, photosPerRing: s.photosPerRing }
  if (m === 3) return { ...cur, lighting: s.lighting, backdrop: s.backdrop }
  if (m === 4) return { ...cur, detail: s.detail, texture: s.texture }
  if (m === 5) return { ...cur, scaleMarker: true }
  return cur
}

export const useScan = create<ScanState>()(
  persist(
    (set, get) => {
      const apply = (cfg: ScanCfg) => {
        set({ cfg })
        checkMissions()
      }
      const checkMissions = () => {
        const s = get()
        if (useLab.getState().route !== 'scan') return
        const m = SCAN_MISSIONS[s.progress.current]
        if (!m || s.progress.completed.includes(m.id)) return
        if (Object.values(scanObjectives(m, scanCtx(s))).every(Boolean)) {
          set({ progress: { ...s.progress, completed: [...s.progress.completed, m.id], guidedUsed: s.progress.guidedUsed || (s.guided && m.id >= 2 && m.id <= 5) } })
          sfx.success()
          toast('ok', `ผ่านภารกิจ "${m.title}" แล้ว เก่งมาก! 🎉`)
        }
      }

      return {
        cfg: defaultScan(),
        progress: freshProgress(),
        guided: true,
        testResults: null,
        replayAt: null,
        shootAt: null,
        selection: null,
        camera: { preset: 'overview', nonce: 0 },
        panelTab: 'mission',
        sheet: 'peek',
        showTheory: false,

        set: (p) => {
          const shoot = p.rings !== undefined || p.photosPerRing !== undefined || p.lighting !== undefined || p.backdrop !== undefined
          if (shoot) set({ shootAt: performance.now() })
          apply({ ...get().cfg, ...p })
          sfx.click()
        },
        runTest: () => {
          const s = get()
          const r = runShop(s.cfg)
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
          if (SCAN_MINI_QUIZ[i].answer === c) sfx.correct()
          else sfx.error()
          checkMissions()
        },
        answerFinal: (i, c) => {
          const p = get().progress
          if (p.finalAnswers[i] !== null) return
          const finalAnswers = [...p.finalAnswers]
          finalAnswers[i] = c
          set({ progress: { ...p, finalAnswers } })
          if (SCAN_FINAL_QUIZ[i].answer === c) sfx.correct()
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
          const d = defaultScan()
          const back: Partial<ScanCfg> =
            m === 2 ? { rings: d.rings, photosPerRing: d.photosPerRing } : m === 3 ? { lighting: d.lighting, backdrop: d.backdrop } : m === 4 ? { detail: d.detail, texture: d.texture } : m === 5 ? { scaleMarker: d.scaleMarker } : {}
          const extra: Partial<ScanProgress> = m === 1 ? { found: [], miniAnswers: [null, null, null] } : m === 5 ? { testScore: null } : m === 6 ? { finalAnswers: SCAN_FINAL_QUIZ.map(() => null) } : {}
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
          set({ progress: { ...p, finishedAt: p.finishedAt ?? Date.now(), resultId: p.resultId ?? newId('scres') } })
          useLab.getState().setRoute('scansummary')
          void get().saveResult()
        },
        saveResult: async (silent = false) => {
          const s = get()
          const p = s.progress
          const id = p.resultId ?? newId('scres')
          if (!p.resultId) set({ progress: { ...p, resultId: id } })
          const end = p.finishedAt ?? Date.now()
          const profile = useLab.getState().profile
          const rec: ResultRecord = {
            id,
            lab: 'scan',
            nickname: profile.nickname || 'ไม่ระบุชื่อ',
            school: profile.school,
            startedAt: p.startedAt ?? end,
            finishedAt: end,
            inProgress: !p.finishedAt,
            durationS: Math.round((end - (p.startedAt ?? end)) / 1000),
            quizScore: p.finalAnswers.every((a) => a !== null) ? scoreQuiz(SCAN_FINAL_QUIZ, p.finalAnswers) : null,
            quizTotal: SCAN_FINAL_QUIZ.length,
            missionsPassed: [...p.completed].sort(),
            challenge: 'shop-test',
            autoScore: p.testScore?.score ?? null,
            hintsUsed: p.hintsUsed,
            guided: p.guidedUsed,
          }
          const r = await saveResult(rec, { keepLocal: !silent })
          if (silent) return
          toast(r.local ? 'ok' : 'error', r.remote === 'ok' ? 'บันทึกผลแล้ว (ในเครื่องและบนฐานข้อมูล)' : r.remote === 'error' ? `บันทึกในเครื่องแล้ว แต่ส่งขึ้นฐานข้อมูลไม่สำเร็จ: ${r.error}` : 'บันทึกผลในเครื่องนี้แล้ว')
        },
        restartAll: () => {
          set({ progress: freshProgress(), testResults: null, selection: null, replayAt: null, shootAt: null })
          apply(defaultScan())
        },
      }
    },
    {
      name: 'scan-lab-state-v1',
      version: 1,
      partialize: (s) => ({ cfg: s.cfg, progress: s.progress, guided: s.guided }),
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<ScanState>
        const cfg = { ...defaultScan(), ...(p.cfg ?? {}) }
        return { ...current, ...p, cfg, progress: { ...freshProgress(), ...(p.progress ?? {}) } }
      },
    },
  ),
)
