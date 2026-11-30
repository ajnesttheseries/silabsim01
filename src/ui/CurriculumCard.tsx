import { CAREERS, PROGRAM, type Career, type CurriculumLink } from '../content'
import { Fold } from './common'

/** "What you just did = this part of the SI curriculum" card for a mission. */
export function CurriculumCard({ career, link, done }: { career: Career['id']; link?: CurriculumLink; done: boolean }) {
  if (!link) return null
  const c = CAREERS.find((x) => x.id === career)!
  const area = c.areas[link.area]
  return (
    <Fold
      summary={
        <>
          {`🎓 เรื่องนี้เรียนใน${PROGRAM.short} ด้านที่ ${link.area + 1}`}
          {done ? ' ✓' : ''}
        </>
      }
    >
      <p className="mb-1 text-xs font-bold text-indigo-200">
        {area.th} ({area.en})
      </p>
      <p className="text-sm text-slate-200">{link.text}</p>
    </Fold>
  )
}
