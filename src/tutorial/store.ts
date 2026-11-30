/** Which tutorial is open (not saved: it always starts closed). */
import { create } from 'zustand'
import { useLab } from '../store/lab'
import type { GuideId, LabGuide, T } from './guides'

export type TutorialView = { kind: 'site' } | { kind: 'screen' } | { kind: 'stages'; id?: GuideId }

interface TutorialStore {
  open: boolean
  view: TutorialView
  /** set by the home page so a stage guide can start that stage */
  start: ((g: LabGuide) => void) | null
  show(view?: TutorialView): void
  setView(view: TutorialView): void
  close(): void
}

export const useTutorial = create<TutorialStore>()((set) => ({
  open: false,
  view: { kind: 'site' },
  start: null,
  show: (view) => set((s) => ({ open: true, view: view ?? s.view })),
  setView: (view) => set({ view }),
  close: () => set({ open: false }),
}))

/** picks the Thai or English half of a [th, en] pair */
export function useT() {
  const en = useLab((s) => s.lang) === 'en'
  return (t: T | readonly [string, string]) => (en ? t[1] : t[0])
}
