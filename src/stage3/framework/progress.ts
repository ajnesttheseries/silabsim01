/** Per-lab progress (saved in the browser), the same shape for every Stage 3 lab. */
import { create, type StoreApi, type UseBoundStore } from 'zustand'
import { persist } from 'zustand/middleware'
import type { SheetState } from '../../ui/LabSheet'
import type { S3Id } from './types'

export interface S3Progress {
  current: number
  completed: number[]
  startedAt: number | null
  finishedAt: number | null
  seenIntro: boolean
  quiz: Array<number | null>
  hintsUsed: number
  resultId: string | null
}

export interface S3ProgressStore {
  progress: S3Progress
  guided: boolean
  panelTab: string
  sheet: SheetState
  camera: { preset: string; nonce: number }
  selection: string | null
  /** parts the student has tapped (for "tap the sensor" steps) */
  seen: string[]
  goMission(id: number): void
  complete(id: number, last: number): void
  answer(i: number, c: number): void
  seeIntro(): void
  setGuided(g: boolean): void
  setTab(t: string): void
  setSheet(s: SheetState): void
  setCamera(p: string): void
  select(p: string | null): void
  hint(): void
  setResultId(id: string): void
  restartAll(): void
}

export const freshProgress = (quizLen: number): S3Progress => ({
  current: 0,
  completed: [],
  startedAt: null,
  finishedAt: null,
  seenIntro: false,
  quiz: Array.from({ length: quizLen }, () => null),
  hintsUsed: 0,
  resultId: null,
})

const stores = new Map<S3Id, UseBoundStore<StoreApi<S3ProgressStore>>>()

/** One store per lab id (created once, reused across page visits). */
export function progressStore(id: S3Id, quizLen: number) {
  const have = stores.get(id)
  if (have) return have
  const store = create<S3ProgressStore>()(
    persist(
      (set, get) => ({
        progress: freshProgress(quizLen),
        guided: true,
        panelTab: 'mission',
        sheet: 'peek',
        camera: { preset: 'overview', nonce: 0 },
        selection: null,
        seen: [],
        goMission: (current) => set((s) => ({ progress: { ...s.progress, current }, panelTab: 'mission', selection: null })),
        complete: (id, last) =>
          set((s) => {
            if (s.progress.completed.includes(id)) return s
            const completed = [...s.progress.completed, id].sort((a, b) => a - b)
            const finishedAt = id === last ? (s.progress.finishedAt ?? Date.now()) : s.progress.finishedAt
            return { progress: { ...s.progress, completed, finishedAt } }
          }),
        answer: (i, c) =>
          set((s) => {
            if (s.progress.quiz[i] !== null && s.progress.quiz[i] !== undefined) return s
            const quiz = [...s.progress.quiz]
            quiz[i] = c
            return { progress: { ...s.progress, quiz } }
          }),
        seeIntro: () => set((s) => ({ progress: { ...s.progress, seenIntro: true, startedAt: s.progress.startedAt ?? Date.now() } })),
        setGuided: (guided) => set({ guided }),
        setTab: (panelTab) => set({ panelTab }),
        setSheet: (sheet) => set({ sheet }),
        setCamera: (preset) => set((s) => ({ camera: { preset, nonce: s.camera.nonce + 1 } })),
        select: (selection) => set((s) => ({ selection, seen: selection && !s.seen.includes(selection) ? [...s.seen, selection] : s.seen })),
        hint: () => set((s) => ({ progress: { ...s.progress, hintsUsed: s.progress.hintsUsed + 1 } })),
        setResultId: (resultId) => set((s) => ({ progress: { ...s.progress, resultId } })),
        restartAll: () => set({ progress: freshProgress(get().progress.quiz.length), panelTab: 'mission', selection: null, guided: true, seen: [] }),
      }),
      { name: `silab-${id}`, partialize: (s) => ({ progress: s.progress, guided: s.guided, seen: s.seen }) },
    ),
  )
  stores.set(id, store)
  return store
}
