import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { scoreQuiz } from '../engine/quiz'
import { saveResult, type ResultRecord } from '../services/results'
import { sfx } from '../services/sound'
import { useLab } from '../store/lab'
import type { SheetState } from '../ui/LabSheet'
import { DEVICE_INFO, INT_FINAL_QUIZ, INT_MINI_QUIZ, INT_MISSIONS, intObjectives, type IntCtx } from './engine/missions'
import { defaultConfig, ESTOP_RESULT, POWER_SPEC, runShowTest, solutionConfig, systemStatus, type Checkpoint, type DeviceId, type EstopWiring, type JointId, type PowerDev, type Rail, type SysConfig, type SystemStatus } from './engine/system'

export type IntCamera = 'overview' | 'chest' | 'legs' | 'head'
export type IntTab = 'mission' | 'power' | 'can' | 'i2c' | 'test'
/** a short live demonstration in the scene */
export type Demo = { kind: 'none' | 'wave' | 'estop'; at: number }

export interface IntProgress {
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

const freshProgress = (): IntProgress => ({
  current: 0,
  completed: [],
  found: [],
  miniAnswers: [null, null, null],
  tutorial: { seenIntro: false },
  testScore: null,
  finalAnswers: INT_FINAL_QUIZ.map(() => null),
  hintLevel: {},
  hintsUsed: 0,
  guidedUsed: false,
  startedAt: null,
  finishedAt: null,
  resultId: null,
})

interface IntState {
  cfg: SysConfig
  st: SystemStatus
  progress: IntProgress
  guided: boolean
  demo: Demo
  testLive: { checkpoints: Checkpoint[]; score: number; total: number }
  testResults: Checkpoint[] | null
  selection: DeviceId | null
  camera: { preset: IntCamera; nonce: number }
  panelTab: IntTab
  sheet: SheetState
  showTheory: boolean

  setRail(dev: PowerDev, rail: Rail): void
  setFuse(a: number): void
  setNodeId(j: JointId, id: number): void
  setKbps(j: JointId, k: number): void
  setTerm(where: JointId | 'ctrl', on: boolean): void
  setPullup(on: boolean): void
  setJumper(on: boolean): void
  setEstop(w: EstopWiring): void
  setSoftStart(on: boolean): void
  runTest(): void
  playDemo(kind: Demo['kind']): void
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
  setCamera(p: IntCamera): void
  setTab(t: IntTab): void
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

export function intCtx(s: Pick<IntState, 'cfg' | 'st' | 'progress' | 'testLive'>): IntCtx {
  const p = s.progress
  return {
    tutorial: p.tutorial,
    found: p.found,
    miniQuizCorrect: scoreQuiz(INT_MINI_QUIZ, p.miniAnswers),
    cfg: s.cfg,
    st: s.st,
    testCheckpoints: s.testLive.checkpoints.map((c) => c.pass),
    testScore: p.testScore,
    finalDone: p.finalAnswers.every((a) => a !== null),
  }
}

/** Parts of the solution that each mission is about (hint level 3). */
function solutionFor(mission: number, cur: SysConfig): SysConfig {
  const s = solutionConfig()
  if (mission === 2) return { ...cur, rails: s.rails, fuse: s.fuse }
  if (mission === 3) return { ...cur, nodes: s.nodes, ctrlTerm: s.ctrlTerm }
  if (mission === 4) return { ...cur, pullup: s.pullup, headJumper: s.headJumper }
  if (mission === 5) return { ...cur, estop: s.estop, softStart: s.softStart }
  return cur
}

export const useInt = create<IntState>()(
  persist(
    (set, get) => {
      const apply = (cfg: SysConfig) => {
        set({ cfg, st: systemStatus(cfg), testLive: runShowTest(cfg) })
        checkMissions()
      }
      const patch = (p: Partial<SysConfig>) => apply({ ...get().cfg, ...p })
      const checkMissions = () => {
        const s = get()
        if (useLab.getState().route !== 'integrator') return
        const m = INT_MISSIONS[s.progress.current]
        if (!m || s.progress.completed.includes(m.id)) return
        if (Object.values(intObjectives(m, intCtx(s))).every(Boolean)) {
          set({ progress: { ...s.progress, completed: [...s.progress.completed, m.id], guidedUsed: s.progress.guidedUsed || (s.guided && m.id >= 2 && m.id <= 5) } })
          sfx.success()
          toast('ok', `ผ่านภารกิจ "${m.title}" แล้ว เก่งมาก! 🎉`)
        }
      }
      const cfg0 = defaultConfig()

      return {
        cfg: cfg0,
        st: systemStatus(cfg0),
        progress: freshProgress(),
        guided: true,
        demo: { kind: 'none', at: 0 },
        testLive: runShowTest(cfg0),
        testResults: null,
        selection: null,
        camera: { preset: 'overview', nonce: 0 },
        panelTab: 'mission',
        sheet: 'peek',
        showTheory: false,

        setRail: (dev, rail) => {
          patch({ rails: { ...get().cfg.rails, [dev]: rail } })
          const d = get().st.power.devs.find((x) => x.dev === dev)!
          if (d.state === 'ok') {
            sfx.powerOn()
            toast('ok', `${POWER_SPEC[dev].nameTh}ได้ไฟ ${rail} แล้ว`)
          } else if (d.state === 'burnt') {
            sfx.error()
            toast('error', d.message)
          } else {
            sfx.warn()
            toast('warn', d.message)
          }
        },
        setFuse: (fuse) => {
          patch({ fuse })
          const f = get().st.power.fuse
          if (f.state === 'ok') sfx.correct()
          else {
            sfx.warn()
            toast('warn', f.message)
          }
        },
        setNodeId: (j, id) => {
          const c = get().cfg
          patch({ nodes: { ...c.nodes, [j]: { ...c.nodes[j], id: Math.max(1, Math.min(9, id)) } } })
          sfx.click()
        },
        setKbps: (j, kbps) => {
          const c = get().cfg
          patch({ nodes: { ...c.nodes, [j]: { ...c.nodes[j], kbps } } })
          sfx.click()
        },
        setTerm: (where, on) => {
          const c = get().cfg
          if (where === 'ctrl') patch({ ctrlTerm: on })
          else patch({ nodes: { ...c.nodes, [where]: { ...c.nodes[where], term: on } } })
          sfx.plug()
        },
        setPullup: (pullup) => {
          patch({ pullup })
          sfx.click()
        },
        setJumper: (headJumper) => {
          patch({ headJumper })
          sfx.plug()
        },
        setEstop: (estop) => {
          patch({ estop })
          if (ESTOP_RESULT[estop].ok) sfx.correct()
          else {
            sfx.warn()
            toast('warn', ESTOP_RESULT[estop].text)
          }
        },
        setSoftStart: (softStart) => {
          patch({ softStart })
          sfx.click()
        },
        runTest: () => {
          const s = get()
          const r = runShowTest(s.cfg)
          set({ testResults: r.checkpoints, testLive: r, progress: { ...s.progress, testScore: { score: r.score, total: r.total } } })
          if (r.score >= r.total) {
            sfx.success()
            get().playDemo('wave')
          } else sfx.error()
          checkMissions()
        },
        playDemo: (kind) => {
          set({ demo: { kind, at: performance.now() } })
          if (kind === 'estop') sfx.powerOff()
          else if (kind === 'wave') sfx.select()
        },
        loadSolution: (mission) => {
          apply(solutionFor(mission, get().cfg))
          toast('info', 'วางตัวอย่างเฉลยให้แล้ว ลองดูว่าแต่ละค่าตั้งไว้อย่างไร')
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
          if (INT_MINI_QUIZ[i].answer === c) sfx.correct()
          else sfx.error()
          checkMissions()
        },
        answerFinal: (i, c) => {
          const p = get().progress
          if (p.finalAnswers[i] !== null) return
          const finalAnswers = [...p.finalAnswers]
          finalAnswers[i] = c
          set({ progress: { ...p, finalAnswers } })
          if (INT_FINAL_QUIZ[i].answer === c) sfx.correct()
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
          set({ progress: { ...p, current: i }, panelTab: 'mission', showTheory: false, selection: null })
          sfx.click()
          checkMissions()
        },
        resetMission: () => {
          const p = get().progress
          const m = p.current
          const d = defaultConfig()
          const c = get().cfg
          const back: Partial<SysConfig> =
            m === 2 ? { rails: d.rails, fuse: d.fuse } : m === 3 ? { nodes: d.nodes, ctrlTerm: d.ctrlTerm } : m === 4 ? { pullup: d.pullup, headJumper: d.headJumper } : m === 5 ? { estop: d.estop, softStart: d.softStart } : {}
          const extra: Partial<IntProgress> = m === 1 ? { found: [], miniAnswers: [null, null, null] } : m === 5 ? { testScore: null } : m === 6 ? { finalAnswers: INT_FINAL_QUIZ.map(() => null) } : {}
          set({ progress: { ...p, ...extra, completed: p.completed.filter((x) => x !== m) }, testResults: m === 5 ? null : get().testResults })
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
          set({ progress: { ...p, finishedAt: p.finishedAt ?? Date.now(), resultId: p.resultId ?? newId('inres') } })
          useLab.getState().setRoute('intsummary')
          void get().saveResult()
        },
        saveResult: async (silent = false) => {
          const s = get()
          const p = s.progress
          const id = p.resultId ?? newId('inres')
          if (!p.resultId) set({ progress: { ...p, resultId: id } })
          const end = p.finishedAt ?? Date.now()
          const profile = useLab.getState().profile
          const rec: ResultRecord = {
            id,
            lab: 'integrator',
            nickname: profile.nickname || 'ไม่ระบุชื่อ',
            school: profile.school,
            startedAt: p.startedAt ?? end,
            finishedAt: end,
            inProgress: !p.finishedAt,
            durationS: Math.round((end - (p.startedAt ?? end)) / 1000),
            quizScore: p.finalAnswers.every((a) => a !== null) ? scoreQuiz(INT_FINAL_QUIZ, p.finalAnswers) : null,
            quizTotal: INT_FINAL_QUIZ.length,
            missionsPassed: [...p.completed].sort(),
            challenge: 'show-ready',
            autoScore: p.testScore?.score ?? null,
            hintsUsed: p.hintsUsed,
            guided: p.guidedUsed,
          }
          const r = await saveResult(rec, { keepLocal: !silent })
          if (silent) return
          toast(r.local ? 'ok' : 'error', r.remote === 'ok' ? 'บันทึกผลแล้ว (ในเครื่องและบนฐานข้อมูล)' : r.remote === 'error' ? `บันทึกในเครื่องแล้ว แต่ส่งขึ้นฐานข้อมูลไม่สำเร็จ: ${r.error}` : 'บันทึกผลในเครื่องนี้แล้ว')
        },
        restartAll: () => {
          set({ progress: freshProgress(), testResults: null, selection: null, demo: { kind: 'none', at: 0 } })
          apply(defaultConfig())
        },
      }
    },
    {
      name: 'int-lab-state-v1',
      version: 1,
      partialize: (s) => ({ cfg: s.cfg, progress: s.progress, guided: s.guided }),
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<IntState>
        const cfg = { ...defaultConfig(), ...(p.cfg ?? {}) }
        return { ...current, ...p, cfg, st: systemStatus(cfg), testLive: runShowTest(cfg), progress: { ...freshProgress(), ...(p.progress ?? {}) } }
      },
    },
  ),
)

export const deviceName = (d: DeviceId) => DEVICE_INFO[d].nameTh
