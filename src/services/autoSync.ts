/**
 * Sends a quiet progress update to the Google Sheet whenever a mission is completed in a Stage 1–2 lab,
 * so the sheet shows plays that are still going (and where players stopped), not only finished stages.
 * The row is the same one the finished result later updates (same id). Stage 3 labs do this in S3LabPage.
 */
import { useAv } from '../av/store'
import { useBooth } from '../booth/store'
import { useClips } from '../clips/store'
import { useInt } from '../integrator/store'
import { usePlat } from '../platform/store'
import { useScan } from '../scan/store'
import { useLab } from '../store/lab'
import { useStream } from '../stream/store'
import { useTwin } from '../twin/store'
import { useVoice } from '../voice/store'
import { sheetsEnabled } from './sheets'

interface LabStore {
  getState(): { progress: { completed: number[]; startedAt: number | null }; saveResult(silent?: boolean): Promise<void> }
  subscribe(fn: (s: { progress: { completed: number[]; startedAt: number | null } }, prev: { progress: { completed: number[] } }) => void): () => void
}

export const STORES = [useLab, useVoice, useAv, useStream, useTwin, useScan, useInt, useBooth, usePlat, useClips] as unknown as LabStore[]
/** wait for a burst of changes (several checks passing at once) to settle before sending */
const SETTLE_MS = 1500

export function startProgressSync() {
  if (!sheetsEnabled) return
  for (const store of STORES) {
    let timer: ReturnType<typeof setTimeout> | null = null
    store.subscribe((s, prev) => {
      const n = s.progress.completed.length
      // only a newly completed mission counts (not a restart back to zero)
      if (n === prev.progress.completed.length || n === 0 || !s.progress.startedAt) return
      if (timer) clearTimeout(timer)
      timer = setTimeout(() => void store.getState().saveResult(true), SETTLE_MS)
    })
  }
}
