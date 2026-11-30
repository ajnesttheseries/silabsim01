/**
 * Hand a shared device (Open House station) to the next student: every lab back to the
 * start and no name left behind. Device settings (language, theme, sound, quality) stay,
 * and results already saved for the staff page are not touched.
 */
import { useAv } from '../av/store'
import { useBooth } from '../booth/store'
import { useClips } from '../clips/store'
import { useInt } from '../integrator/store'
import { usePlat } from '../platform/store'
import { useScan } from '../scan/store'
import { resetAllS3, S3_META, s3Store } from '../stage3/registry'
import { useLab } from '../store/lab'
import { useStream } from '../stream/store'
import { useTwin } from '../twin/store'
import { useVoice } from '../voice/store'

const LAB_STORES = [useVoice, useAv, useStream, useTwin, useScan, useInt, useBooth, usePlat, useClips]

/** true when the last player left anything behind (a name, or progress in any lab) */
export function hasPlayerData(): boolean {
  const lab = useLab.getState()
  if (lab.profile.nickname || lab.profile.school || lab.progress.startedAt) return true
  return LAB_STORES.some((s) => s.getState().progress.startedAt !== null) || S3_META.some((m) => s3Store(m).getState().progress.startedAt !== null)
}

export function startNewPlayer() {
  for (const s of LAB_STORES) s.getState().restartAll()
  resetAllS3()
  const lab = useLab.getState()
  lab.restartAll() // also returns to the home page
  lab.setProfile({ nickname: '', school: '' })
  lab.toast('ok', '👋 พร้อมสำหรับผู้เล่นคนถัดไปแล้ว')
}

export const NEW_PLAYER_CONFIRM = 'เริ่มใหม่ทั้งหมดสำหรับผู้เล่นคนถัดไป? ชื่อและความคืบหน้าทุกห้องในเครื่องนี้จะถูกล้าง (ผลที่บันทึกไว้แล้วยังดูได้ในหน้าสตาฟ)'
