/** Shared Stage 3 summary: what you did, the certificate, and where to next. */
import { useEffect, useMemo, useState } from 'react'
import { CAREERS, PROGRAM } from '../../content'
import { scoreQuiz } from '../../engine/quiz'
import { downloadCanvasPdf, downloadCanvasPng, drawCertificate, type CertData } from '../../services/certificate'
import { NEW_PLAYER_CONFIRM, startNewPlayer } from '../../services/newPlayer'
import { useLab } from '../../store/lab'
import { Btn, ByteBot, CertNameFields, fmtDuration } from '../../ui/common'
import { NextUp } from '../../ui/NextUp'
import { useDevice } from '../link/device'
import { progressStore } from './progress'
import { saveS3Result } from './S3LabPage'
import type { S3LabDef } from './types'

/** finished stages already saved from a summary in this page session */
const finalSaved = new Set<string>()

export function S3Summary<L>({ def }: { def: S3LabDef<L> }) {
  const useP = useMemo(() => progressStore(def.id, def.quiz.length), [def.id, def.quiz.length])
  const st = useP()
  const p = st.progress
  const profile = useLab((s) => s.profile)
  // save the finished stage once when its summary opens, like the Stage 1–2 labs do.
  // (resultId cannot tell: the progress updates sent while playing already gave the row its id)
  useEffect(() => {
    const key = `${def.id}:${p.finishedAt}`
    if (!p.finishedAt || finalSaved.has(key)) return
    finalSaved.add(key)
    void saveS3Result(def, useP.getState())
  }, [p.finishedAt, def, useP])
  const setRoute = useLab((s) => s.setRoute)
  const ask = useLab((s) => s.ask)
  const toast = useLab((s) => s.toast)
  const mode = useDevice((s) => s.mode)
  const [preview, setPreview] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const career = CAREERS.find((c) => c.id === def.career)!
  const end = p.finishedAt ?? Date.now()
  const duration = p.startedAt ? (end - p.startedAt) / 1000 : 0
  const quizDone = p.quiz.every((a) => a !== null)
  const score = scoreQuiz(def.quiz, p.quiz)
  const data: CertData = {
    nickname: profile.nickname,
    school: profile.school,
    date: new Date(end),
    quiz: quizDone ? `${score}/${def.quiz.length}` : '–',
    missions: `${p.completed.length}/${def.missions.length}`,
    duration: `${fmtDuration(duration)} นาที`,
    topLine: def.cert.topLine,
    title: def.cert.title,
    lines: def.cert.lines,
    careerLine: def.cert.careerLine,
    accent: def.accentHex,
  }
  useEffect(() => {
    let alive = true
    void drawCertificate(data).then((c) => alive && setPreview(c.toDataURL('image/png')))
    return () => {
      alive = false
    }
  }, [profile.nickname, profile.school, p.completed.length, score, quizDone])

  const dl = async (kind: 'png' | 'pdf') => {
    setBusy(true)
    try {
      const c = await drawCertificate(data)
      const name = `ใบประกาศ-${def.id}-${profile.nickname || 'trainee'}.${kind}`
      if (kind === 'png') downloadCanvasPng(c, name)
      else await downloadCanvasPdf(c, name)
    } catch (e) {
      toast('error', `ดาวน์โหลดไม่สำเร็จ: ${String(e)}`)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="h-full overflow-y-auto scroll-thin">
      <div className="mx-auto max-w-4xl px-4 pb-16 pt-6">
        <div className="mb-6 flex items-center gap-3">
          <ByteBot size={64} />
          <div>
            <h1 className="text-2xl font-extrabold text-white sm:text-3xl">สรุปผล: {def.place}</h1>
            <p className="text-sm text-slate-300">
              เยี่ยมมาก{profile.nickname ? ` ${profile.nickname}` : ''}! นี่คืองานด่านที่ 3 "{career.areas[2].th}" ของ{career.th}
            </p>
          </div>
        </div>
        <div className="mb-6 grid gap-3 sm:grid-cols-4">
          {[
            ['เวลาที่ใช้', fmtDuration(duration)],
            ['คะแนนแบบทดสอบ', quizDone ? `${score}/${def.quiz.length}` : 'ยังไม่ทำ'],
            ['ภารกิจที่ผ่าน', `${p.completed.length}/${def.missions.length}`],
            ['อุปกรณ์ที่ใช้', mode === 'virtual' ? 'บอร์ดจำลอง' : mode === 'usb' ? 'ESP32 จริง (USB)' : 'ESP32 จริง (คลาวด์)'],
          ].map(([k, v]) => (
            <div key={k} className="glass rounded-2xl p-4 text-center">
              <p className="text-xs text-cyan-300">{k}</p>
              <p className="font-mono text-2xl font-bold">{v}</p>
            </div>
          ))}
        </div>
        <section className="mb-6 rounded-2xl border border-white/10 bg-ink-900/60 p-4">
          <h2 className="mb-2 font-bold text-cyan-100">ภารกิจ</h2>
          <ul className="grid gap-1 text-sm sm:grid-cols-2">
            {def.missions.map((m) => (
              <li key={m.id}>
                {p.completed.includes(m.id) ? '✅' : '⬜'} {m.id}. {m.title}
              </li>
            ))}
          </ul>
        </section>
        <section className="mb-6 rounded-2xl border border-cyan-400/40 bg-ink-900/60 p-4">
          <h2 className="mb-3 font-bold text-cyan-100">🎓 {def.cert.title}</h2>
          <CertNameFields />
          {preview ? <img src={preview} alt="ตัวอย่างใบประกาศ" className="mb-3 w-full rounded-xl border border-white/10" /> : <p className="mb-3 text-sm">กำลังสร้างใบประกาศ…</p>}
          <div className="flex flex-wrap gap-2">
            <Btn variant="primary" disabled={busy} onClick={() => void dl('png')}>
              ⬇ ดาวน์โหลดรูป (PNG)
            </Btn>
            <Btn variant="primary" disabled={busy} onClick={() => void dl('pdf')}>
              ⬇ ดาวน์โหลด PDF
            </Btn>
            <Btn onClick={() => void saveS3Result(def, useP.getState())}>💾 บันทึกผล</Btn>
          </div>
        </section>
        <NextUp current={def.route as Parameters<typeof NextUp>[0]['current']} />
        <section className="mb-6">
          <h2 className="mb-2 text-lg font-bold text-cyan-100">
            ด่านนี้คือด้านที่ 3 ของสาย{career.th} ในหลักสูตร {PROGRAM.short}
          </h2>
          <p className="text-sm text-slate-300">{career.areas[2].desc}</p>
        </section>
        <div className="flex flex-wrap gap-2">
          <Btn onClick={() => setRoute(def.route)}>↩ กลับไปที่แล็บ</Btn>
          <Btn onClick={() => setRoute('landing')}>🏠 หน้าแรก</Btn>
          <Btn variant="ghost" onClick={() => ask(NEW_PLAYER_CONFIRM, startNewPlayer)}>
            👋 ผู้เล่นคนถัดไป
          </Btn>
        </div>
      </div>
    </div>
  )
}
