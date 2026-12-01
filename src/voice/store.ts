import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { scoreQuiz } from '../engine/quiz'
import { saveResult, type ResultRecord } from '../services/results'
import { sfx } from '../services/sound'
import { useLab } from '../store/lab'
import type { SheetState } from '../ui/LabSheet'
import { VOICE_FINAL_QUIZ, VOICE_MINI_QUIZ, VOICE_MISSIONS, voiceObjectives, type DeviceId, type VoiceCamera, type VoiceCtx } from './engine/missions'
import { CLIPS_MAX, defaultVoice, runDay, snapshot, solutionVoice, type Background, type Speaker, type Trained, type VoiceCfg } from './engine/voice'

export type VoiceTab = 'mission' | 'data' | 'train' | 'day'

export interface VoiceProgress {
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

const freshProgress = (): VoiceProgress => ({
  current: 0,
  completed: [],
  found: [],
  miniAnswers: [null, null, null],
  tutorial: { seenIntro: false },
  testScore: null,
  finalAnswers: VOICE_FINAL_QUIZ.map(() => null),
  hintLevel: {},
  hintsUsed: 0,
  guidedUsed: false,
  startedAt: null,
  finishedAt: null,
  resultId: null,
})

export type DayResult = ReturnType<typeof runDay>

interface VoiceState {
  cfg: VoiceCfg
  trained: Trained | null
  progress: VoiceProgress
  guided: boolean
  testResults: DayResult | null
  /** performance.now() when the day replay started, or null */
  replayAt: number | null
  /** performance.now() when training started (for the progress animation), or null */
  trainingAt: number | null
  /** which group the microphone is "recording" right now (for the scene) */
  recording: { who: Speaker | Background; at: number } | null
  selection: DeviceId | null
  camera: { preset: VoiceCamera; nonce: number }
  panelTab: VoiceTab
  sheet: SheetState
  showTheory: boolean

  set(p: Partial<VoiceCfg>): void
  setRec(who: Speaker, n: number): void
  setBg(b: Background, n: number): void
  train(): void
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
  setCamera(p: VoiceCamera): void
  setTab(t: VoiceTab): void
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
export const REPLAY_MS = 15000
/** length of the training animation (ms) */
export const TRAIN_MS = 1800

export function voiceCtx(s: Pick<VoiceState, 'cfg' | 'trained' | 'progress'>): VoiceCtx {
  const p = s.progress
  return {
    tutorial: p.tutorial,
    found: p.found,
    miniQuizCorrect: scoreQuiz(VOICE_MINI_QUIZ, p.miniAnswers),
    cfg: s.cfg,
    trained: s.trained,
    testScore: p.testScore,
    finalDone: p.finalAnswers.every((a) => a !== null),
  }
}

function solutionFor(m: number, cur: VoiceCfg): VoiceCfg {
  const s = solutionVoice()
  if (m === 2) return { ...cur, rec: { ...cur.rec, kid: 20, adult: 20 }, bg: { ...cur.bg, tv: 20, chat: 20 } }
  if (m === 3) return { ...cur, model: 'small', epochs: 25 }
  if (m === 4) return { ...cur, bg: { ...cur.bg, music: 20 }, threshold: 0.8 }
  if (m === 5) return { ...cur, rec: { ...cur.rec, elder: 20 }, noiseAug: true, deploy: s.deploy }
  return cur
}

const clip = (n: number) => Math.max(0, Math.min(CLIPS_MAX, n))

export const useVoice = create<VoiceState>()(
  persist(
    (set, get) => {
      const apply = (cfg: VoiceCfg) => {
        set({ cfg })
        checkMissions()
      }
      const checkMissions = () => {
        const s = get()
        if (useLab.getState().route !== 'voice') return
        const m = VOICE_MISSIONS[s.progress.current]
        if (!m || s.progress.completed.includes(m.id)) return
        if (Object.values(voiceObjectives(m, voiceCtx(s))).every(Boolean)) {
          set({ progress: { ...s.progress, completed: [...s.progress.completed, m.id], guidedUsed: s.progress.guidedUsed || (s.guided && m.id >= 2 && m.id <= 5) } })
          sfx.success()
          toast('ok', `ผ่านภารกิจ "${m.title}" แล้ว เก่งมาก! 🎉`)
        }
      }

      return {
        cfg: defaultVoice(),
        trained: null,
        progress: freshProgress(),
        guided: true,
        testResults: null,
        replayAt: null,
        trainingAt: null,
        recording: null,
        selection: null,
        camera: { preset: 'overview', nonce: 0 },
        panelTab: 'mission',
        sheet: 'peek',
        showTheory: false,

        set: (p) => {
          apply({ ...get().cfg, ...p })
          sfx.click()
        },
        setRec: (who, n) => {
          const c = get().cfg
          if (n > c.rec[who]) set({ recording: { who, at: performance.now() } })
          apply({ ...c, rec: { ...c.rec, [who]: clip(n) } })
          sfx.plug()
        },
        setBg: (b, n) => {
          const c = get().cfg
          if (n > c.bg[b]) set({ recording: { who: b, at: performance.now() } })
          apply({ ...c, bg: { ...c.bg, [b]: clip(n) } })
          sfx.plug()
        },
        train: () => {
          const c = get().cfg
          set({ trained: snapshot(c), trainingAt: performance.now() })
          sfx.powerOn()
          checkMissions()
        },
        runTest: () => {
          const s = get()
          const r = runDay(s.cfg, s.trained)
          set({ testResults: r, replayAt: performance.now(), progress: { ...s.progress, testScore: { score: r.score, total: r.total } } })
          if (r.score >= r.total) sfx.success()
          else sfx.error()
          checkMissions()
        },
        loadSolution: (m) => {
          const cfg = solutionFor(m, get().cfg)
          set({ cfg, trained: m >= 3 ? snapshot(cfg) : get().trained })
          checkMissions()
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
          if (VOICE_MINI_QUIZ[i].answer === c) sfx.correct()
          else sfx.error()
          checkMissions()
        },
        answerFinal: (i, c) => {
          const p = get().progress
          if (p.finalAnswers[i] !== null) return
          const finalAnswers = [...p.finalAnswers]
          finalAnswers[i] = c
          set({ progress: { ...p, finalAnswers } })
          if (VOICE_FINAL_QUIZ[i].answer === c) sfx.correct()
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
          const d = defaultVoice()
          const c = get().cfg
          const back: Partial<VoiceCfg> =
            m === 2
              ? { rec: { ...c.rec, kid: 0, adult: 0 }, bg: { ...c.bg, tv: 0, chat: 0 } }
              : m === 3
                ? { model: d.model, epochs: d.epochs }
                : m === 4
                  ? { bg: { ...c.bg, music: 0 }, threshold: d.threshold }
                  : m === 5
                    ? { rec: { ...c.rec, elder: 0 }, noiseAug: false, deploy: 'none' }
                    : {}
          const extra: Partial<VoiceProgress> = m === 1 ? { found: [], miniAnswers: [null, null, null] } : m === 5 ? { testScore: null } : m === 6 ? { finalAnswers: VOICE_FINAL_QUIZ.map(() => null) } : {}
          set({ progress: { ...p, ...extra, completed: p.completed.filter((x) => x !== m) }, testResults: m === 5 ? null : get().testResults, replayAt: null, trained: m === 3 ? null : get().trained })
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
          set({ progress: { ...p, finishedAt: p.finishedAt ?? Date.now(), resultId: p.resultId ?? newId('vores') } })
          useLab.getState().setRoute('voicesummary')
          void get().saveResult()
        },
        saveResult: async (silent = false) => {
          const s = get()
          const p = s.progress
          const id = p.resultId ?? newId('vores')
          if (!p.resultId) set({ progress: { ...p, resultId: id } })
          const end = p.finishedAt ?? Date.now()
          const profile = useLab.getState().profile
          const rec: ResultRecord = {
            id,
            lab: 'voice',
            nickname: profile.nickname || 'ไม่ระบุชื่อ',
            school: profile.school,
            startedAt: p.startedAt ?? end,
            finishedAt: end,
            inProgress: !p.finishedAt,
            durationS: Math.round((end - (p.startedAt ?? end)) / 1000),
            quizScore: p.finalAnswers.every((a) => a !== null) ? scoreQuiz(VOICE_FINAL_QUIZ, p.finalAnswers) : null,
            quizTotal: VOICE_FINAL_QUIZ.length,
            missionsPassed: [...p.completed].sort(),
            challenge: 'voice-day',
            autoScore: p.testScore?.score ?? null,
            hintsUsed: p.hintsUsed,
            guided: p.guidedUsed,
          }
          const r = await saveResult(rec, { keepLocal: !silent })
          if (silent) return
          toast(r.local ? 'ok' : 'error', r.remote === 'ok' ? 'บันทึกผลแล้ว (ในเครื่องและบนฐานข้อมูล)' : r.remote === 'error' ? `บันทึกในเครื่องแล้ว แต่ส่งขึ้นฐานข้อมูลไม่สำเร็จ: ${r.error}` : 'บันทึกผลในเครื่องนี้แล้ว')
        },
        restartAll: () => {
          set({ progress: freshProgress(), testResults: null, selection: null, replayAt: null, trained: null, trainingAt: null, recording: null })
          apply(defaultVoice())
        },
      }
    },
    {
      name: 'voice-lab-state-v1',
      version: 1,
      partialize: (s) => ({ cfg: s.cfg, trained: s.trained, progress: s.progress, guided: s.guided }),
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<VoiceState>
        const cfg = { ...defaultVoice(), ...(p.cfg ?? {}) }
        return { ...current, ...p, cfg, progress: { ...freshProgress(), ...(p.progress ?? {}) } }
      },
    },
  ),
)
