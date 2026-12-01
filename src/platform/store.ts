import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { scoreQuiz } from '../engine/quiz'
import { saveResult, type ResultRecord } from '../services/results'
import { sfx } from '../services/sound'
import { useLab } from '../store/lab'
import type { SheetState } from '../ui/LabSheet'
import { defaultCloud, loadAt, MAX_SERVERS, NORMAL_RPS, PEAK_RPS, runDayTest, solutionCloud, type CloudCfg } from './engine/cloud'
import { PLAT_FINAL_QUIZ, PLAT_MINI_QUIZ, PLAT_MISSIONS, platObjectives, type DeviceId, type PlatCtx } from './engine/missions'

export type PlatCamera = 'overview' | 'entry' | 'servers' | 'data' | 'screen'
export type PlatTab = 'mission' | 'build' | 'data' | 'day'

export interface PlatProgress {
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

const freshProgress = (): PlatProgress => ({
  current: 0,
  completed: [],
  found: [],
  miniAnswers: [null, null, null],
  tutorial: { seenIntro: false },
  testScore: null,
  finalAnswers: PLAT_FINAL_QUIZ.map(() => null),
  hintLevel: {},
  hintsUsed: 0,
  guidedUsed: false,
  startedAt: null,
  finishedAt: null,
  resultId: null,
})

type DayResult = ReturnType<typeof runDayTest>

interface PlatState {
  cfg: CloudCfg
  progress: PlatProgress
  guided: boolean
  testLive: DayResult
  testResults: DayResult | null
  /** performance.now() when the day replay started, or null */
  replayAt: number | null
  selection: DeviceId | null
  camera: { preset: PlatCamera; nonce: number }
  panelTab: PlatTab
  sheet: SheetState
  showTheory: boolean

  set(p: Partial<CloudCfg>): void
  setServers(n: number): void
  setAutoscale(on: boolean): void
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
  setCamera(p: PlatCamera): void
  setTab(t: PlatTab): void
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
/** length of the day replay in the scene (ms) */
export const REPLAY_MS = 14000

export function platCtx(s: Pick<PlatState, 'cfg' | 'progress' | 'testLive'>): PlatCtx {
  const p = s.progress
  return {
    tutorial: p.tutorial,
    found: p.found,
    miniQuizCorrect: scoreQuiz(PLAT_MINI_QUIZ, p.miniAnswers),
    cfg: s.cfg,
    normal: loadAt(s.cfg, NORMAL_RPS, s.cfg.servers),
    peak: loadAt(s.cfg, PEAK_RPS, s.cfg.servers),
    attack: loadAt(s.cfg, PEAK_RPS, s.cfg.servers, true),
    testCheckpoints: s.testLive.checkpoints.map((c) => c.pass),
    testScore: p.testScore,
    finalDone: p.finalAnswers.every((a) => a !== null),
  }
}

function solutionFor(m: number, cur: CloudCfg): CloudCfg {
  const s = solutionCloud()
  if (m === 2) return { ...cur, dns: true, dbLinked: true }
  if (m === 3) return { ...cur, lb: true, servers: 8 }
  if (m === 4) return { ...cur, cache: true, cdn: true, servers: 5 }
  if (m === 5) return { ...cur, https: true, dbPrivate: true, waf: true }
  if (m === 6) return { ...cur, autoscale: true, asMin: s.asMin, asMax: s.asMax, asTarget: s.asTarget, zones: 2, backup: true }
  return cur
}

export const usePlat = create<PlatState>()(
  persist(
    (set, get) => {
      const apply = (cfg: CloudCfg) => {
        set({ cfg, testLive: runDayTest(cfg) })
        checkMissions()
      }
      const checkMissions = () => {
        const s = get()
        if (useLab.getState().route !== 'platform') return
        const m = PLAT_MISSIONS[s.progress.current]
        if (!m || s.progress.completed.includes(m.id)) return
        if (Object.values(platObjectives(m, platCtx(s))).every(Boolean)) {
          set({ progress: { ...s.progress, completed: [...s.progress.completed, m.id], guidedUsed: s.progress.guidedUsed || (s.guided && m.id >= 2 && m.id <= 6) } })
          sfx.success()
          toast('ok', `ผ่านภารกิจ "${m.title}" แล้ว เก่งมาก! 🎉`)
        }
      }
      const cfg0 = defaultCloud()

      return {
        cfg: cfg0,
        progress: freshProgress(),
        guided: true,
        testLive: runDayTest(cfg0),
        testResults: null,
        replayAt: null,
        selection: null,
        camera: { preset: 'overview', nonce: 0 },
        panelTab: 'mission',
        sheet: 'peek',
        showTheory: false,

        set: (p) => {
          apply({ ...get().cfg, ...p })
          sfx.click()
        },
        setServers: (n) => {
          apply({ ...get().cfg, servers: Math.max(1, Math.min(MAX_SERVERS, n)) })
          sfx.plug()
        },
        setAutoscale: (on) => {
          const s = solutionCloud()
          apply({ ...get().cfg, autoscale: on, ...(on ? { asMin: s.asMin, asMax: s.asMax, asTarget: s.asTarget } : {}) })
          sfx.powerOn()
        },
        runTest: () => {
          const s = get()
          const r = runDayTest(s.cfg)
          set({ testResults: r, testLive: r, replayAt: performance.now(), progress: { ...s.progress, testScore: { score: r.score, total: r.total } } })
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
          if (PLAT_MINI_QUIZ[i].answer === c) sfx.correct()
          else sfx.error()
          checkMissions()
        },
        answerFinal: (i, c) => {
          const p = get().progress
          if (p.finalAnswers[i] !== null) return
          const finalAnswers = [...p.finalAnswers]
          finalAnswers[i] = c
          set({ progress: { ...p, finalAnswers } })
          if (PLAT_FINAL_QUIZ[i].answer === c) sfx.correct()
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
          const d = defaultCloud()
          const c = get().cfg
          const back: Partial<CloudCfg> =
            m === 2 ? { dns: d.dns, dbLinked: d.dbLinked } : m === 3 ? { lb: d.lb, servers: d.servers } : m === 4 ? { cache: d.cache, cdn: d.cdn, servers: 8 } : m === 5 ? { https: d.https, dbPrivate: d.dbPrivate, waf: d.waf } : m === 6 ? { autoscale: d.autoscale, asMin: d.asMin, asMax: d.asMax, asTarget: d.asTarget, zones: d.zones, backup: d.backup } : {}
          const extra: Partial<PlatProgress> = m === 1 ? { found: [], miniAnswers: [null, null, null] } : m === 6 ? { testScore: null } : m === 7 ? { finalAnswers: PLAT_FINAL_QUIZ.map(() => null) } : {}
          set({ progress: { ...p, ...extra, completed: p.completed.filter((x) => x !== m) }, testResults: m === 6 ? null : get().testResults, replayAt: null })
          apply({ ...c, ...back })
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
          set({ progress: { ...p, finishedAt: p.finishedAt ?? Date.now(), resultId: p.resultId ?? newId('plres') } })
          useLab.getState().setRoute('platsummary')
          void get().saveResult()
        },
        saveResult: async (silent = false) => {
          const s = get()
          const p = s.progress
          const id = p.resultId ?? newId('plres')
          if (!p.resultId) set({ progress: { ...p, resultId: id } })
          const end = p.finishedAt ?? Date.now()
          const profile = useLab.getState().profile
          const rec: ResultRecord = {
            id,
            lab: 'platform',
            nickname: profile.nickname || 'ไม่ระบุชื่อ',
            school: profile.school,
            startedAt: p.startedAt ?? end,
            finishedAt: end,
            inProgress: !p.finishedAt,
            durationS: Math.round((end - (p.startedAt ?? end)) / 1000),
            quizScore: p.finalAnswers.every((a) => a !== null) ? scoreQuiz(PLAT_FINAL_QUIZ, p.finalAnswers) : null,
            quizTotal: PLAT_FINAL_QUIZ.length,
            missionsPassed: [...p.completed].sort(),
            challenge: 'kids-day',
            autoScore: p.testScore?.score ?? null,
            hintsUsed: p.hintsUsed,
            guided: p.guidedUsed,
          }
          const r = await saveResult(rec, { keepLocal: !silent })
          if (silent) return
          toast(r.local ? 'ok' : 'error', r.remote === 'ok' ? 'บันทึกผลแล้ว (ในเครื่องและบนฐานข้อมูล)' : r.remote === 'error' ? `บันทึกในเครื่องแล้ว แต่ส่งขึ้นฐานข้อมูลไม่สำเร็จ: ${r.error}` : 'บันทึกผลในเครื่องนี้แล้ว')
        },
        restartAll: () => {
          set({ progress: freshProgress(), testResults: null, selection: null, replayAt: null })
          apply(defaultCloud())
        },
      }
    },
    {
      // v2: the cyber security mission was inserted as mission 5, so v1 progress no longer lines up
      name: 'plat-lab-state-v2',
      version: 2,
      partialize: (s) => ({ cfg: s.cfg, progress: s.progress, guided: s.guided }),
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<PlatState>
        const cfg = { ...defaultCloud(), ...(p.cfg ?? {}) }
        return { ...current, ...p, cfg, testLive: runDayTest(cfg), progress: { ...freshProgress(), ...(p.progress ?? {}) } }
      },
    },
  ),
)
