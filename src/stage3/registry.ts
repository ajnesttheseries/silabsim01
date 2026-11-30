/**
 * Stage 3 labs at a glance, without loading their code: the home page, "Where to next?"
 * and "Next player" read this. registry.test.ts checks it matches each lab's real definition.
 */
import type { Career } from '../content'
import type { Route } from '../store/lab'
import { progressStore } from './framework/progress'
import type { S3Id } from './framework/types'

export interface S3Meta {
  id: S3Id
  career: Career['id']
  route: Route
  summaryRoute: Route
  /** minutes of each mission, in order */
  minutes: number[]
  quizLen: number
  /** playable now */
  ready: boolean
  desc: { th: string; en: string }
}

export const S3_META: S3Meta[] = [
  {
    id: 'aiot3',
    career: 'aiot',
    route: 'aiot3',
    summaryRoute: 'aiot3summary',
    minutes: [1, 3, 3, 3, 4, 4, 3],
    quizLen: 5,
    ready: true,
    desc: { th: 'เรือนเพาะชำอัจฉริยะ: ต่อ ESP32 ขึ้นคลาวด์ สั่งงานจากมือถือ ตั้งกฎอัตโนมัติ และกันระบบล่ม', en: 'Smart greenhouse: put an ESP32 on the cloud, control it from a phone, automate with rules and survive outages.' },
  },
  {
    id: 'av3',
    career: 'av',
    route: 'av3',
    summaryRoute: 'av3summary',
    minutes: [1, 3, 3, 4, 4, 4, 3],
    quizLen: 5,
    ready: false,
    desc: { th: 'ออกแบบไฟเวทีในโลกจำลอง ประเมินความสว่าง แล้วเล่นจริงบนแถบไฟ RGB และวัดด้วยเซนเซอร์แสง', en: 'Design stage lighting in simulation, evaluate it, then play it on a real RGB strip and measure it with a light sensor.' },
  },
  {
    id: 'twin3',
    career: 'twin',
    route: 'twin3',
    summaryRoute: 'twin3summary',
    minutes: [1, 3, 3, 4, 4, 4, 3],
    quizLen: 5,
    ready: false,
    desc: { th: 'แขนกลแฝด: หมุนลูกบิดจริงแล้วแฝดขยับตาม สั่งจากแฝดแล้วเซอร์โวจริงหมุนตาม จำลองก่อนเพื่อกันชน', en: 'Twin robot arm: the real knob moves the twin, the twin moves the real servo, and simulation blocks collisions first.' },
  },
  {
    id: 'int3',
    career: 'integrator',
    route: 'int3',
    summaryRoute: 'int3summary',
    minutes: [1, 3, 3, 4, 4, 4, 3],
    quizLen: 5,
    ready: false,
    desc: { th: 'ต่อ Flow แบบ Node-RED ให้ปุ่มและเซนเซอร์จริงไปสั่งไฟ เสียง แจ้งเตือน และบันทึกข้อมูล', en: 'Build Node-RED-style flows so the real button and sensors drive lights, sound, alerts and a data log.' },
  },
  {
    id: 'plat3',
    career: 'platform',
    route: 'plat3',
    summaryRoute: 'plat3summary',
    minutes: [1, 3, 3, 4, 4, 4, 3],
    quizLen: 5,
    ready: false,
    desc: { th: 'แพลตฟอร์ม IoT ที่ไว้ใจได้: ลงทะเบียนอุปกรณ์ ลายเซ็นดิจิทัล สิทธิ์การเข้าถึง และกันการโจมตี', en: 'A trustworthy IoT platform: device registration, digital signatures, access control and attack defence.' },
  },
]

export const S3_BY_ROUTE = Object.fromEntries(S3_META.map((m) => [m.route, m])) as Record<string, S3Meta>
export const s3Store = (m: S3Meta) => progressStore(m.id, m.quizLen)

/** each lab module registers how to clear its own state, so "Next player" can reset it */
const resets = new Map<S3Id, () => void>()
export function onS3Reset(id: S3Id, fn: () => void) {
  resets.set(id, fn)
}
export function resetAllS3() {
  for (const m of S3_META) {
    s3Store(m).getState().restartAll()
    const fn = resets.get(m.id)
    if (fn) fn()
    else
      try {
        localStorage.removeItem(`silab-${m.id}-lab`)
      } catch {
        /* storage blocked: nothing saved anyway */
      }
  }
}
