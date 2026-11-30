import { describe, expect, it, vi } from 'vitest'
import type { DeviceMsg } from '../../link/protocol'
import { S3_META } from '../../registry'
import { findFlow, flushQueue, msgJson, runFlow, SENSOR_GAP, triggerMsg, validFlow, type Flow, type Mem } from './flow'
import { MISSIONS, QUIZ } from './missions'
import { guideFor } from '../../framework/guide'
import { progressStore } from '../../framework/progress'
import type { S3Ctx, S3LabDef } from '../../framework/types'
import { isLive, onDeviceMessage, useDevice } from '../../link/device'
import { fire, handleMessage, pressButton, useInt3, type Int3State } from './state'

const btn: DeviceMsg = { t: 'e', ev: 'btn', v: 1 }
const temp = (v: number): DeviceMsg => ({ t: 's', temp: v })
const flow = (p: Partial<Flow>): Flow => ({ id: 'f1', trigger: 'btn', steps: [], outs: [], ...p })
const ctx = (mem: Mem = {}, now = 0, apiDown = false) => ({ mem, now, apiDown })

describe('flow engine', () => {
  it('triggers pick only their own messages', () => {
    expect(triggerMsg('btn', btn)).toEqual({ topic: 'ward/bed1/call', payload: 1 })
    expect(triggerMsg('btn', { t: 'e', ev: 'btn', v: 0 })).toBeNull() // release is not a call
    expect(triggerMsg('btn', temp(30))).toBeNull()
    expect(triggerMsg('temp', temp(30.5))?.payload).toBe(30.5)
    expect(triggerMsg('temp', { t: 's', light: 100 })).toBeNull()
    expect(triggerMsg('light', { t: 's', light: 1234 })?.payload).toBe(1234)
  })

  it('a button flow drives the board outputs', () => {
    const r = runFlow(flow({ outs: [{ type: 'led' }, { type: 'rgb', color: '#ff0000' }] }), btn, ctx())!
    expect(r.passed).toBe(true)
    expect(r.effects.map((e) => [e.type, e.status])).toEqual([
      ['led', 'done'],
      ['rgb', 'done'],
    ])
    expect(r.effects[1].color).toBe('#ff0000')
    expect(runFlow(flow({ outs: [{ type: 'led' }] }), temp(40), ctx())).toBeNull()
  })

  it('switch passes only when its condition has just become true', () => {
    const f = flow({ trigger: 'temp', steps: [{ type: 'switch', op: '>', value: 31 }], outs: [{ type: 'buzz' }] })
    const mem: Mem = {}
    let now = 0
    const run = (v: number) => runFlow(f, temp(v), ctx(mem, (now += SENSOR_GAP)))!.passed
    expect(run(30)).toBe(false)
    expect(run(31.5)).toBe(true)
    expect(run(32)).toBe(false) // still hot: no repeat alarm
    expect(run(30.5)).toBe(false)
    expect(run(32)).toBe(true) // hot again
    const lt = flow({ trigger: 'light', steps: [{ type: 'switch', op: '<', value: 1500 }], outs: [{ type: 'debug' }] })
    expect(runFlow(lt, { t: 's', light: 900 }, ctx())!.passed).toBe(true)
  })

  it('sensor triggers are rate-limited, the button is not', () => {
    const f = flow({ trigger: 'temp', outs: [{ type: 'debug' }] })
    const mem: Mem = {}
    expect(runFlow(f, temp(30), ctx(mem, 1000))).not.toBeNull()
    expect(runFlow(f, temp(30), ctx(mem, 1500))).toBeNull()
    expect(runFlow(f, temp(30), ctx(mem, 1000 + SENSOR_GAP))).not.toBeNull()
    const b = flow({ outs: [{ type: 'led' }] })
    expect(runFlow(b, btn, ctx(mem, 0))).not.toBeNull()
    expect(runFlow(b, btn, ctx(mem, 1))).not.toBeNull()
  })

  it('map converts a 0–4095 reading to percent', () => {
    const f = flow({ trigger: 'light', steps: [{ type: 'map' }], outs: [{ type: 'debug' }] })
    const r = runFlow(f, { t: 's', light: 4095 }, ctx())!
    expect(r.msg.payload).toBe(100)
    expect(r.mapped).toBe(true)
    expect(runFlow({ ...f, id: 'f2' }, { t: 's', light: 2048 }, ctx())!.msg.payload).toBe(50)
    expect(msgJson(r.msg)).toBe('{"topic":"ward/room/light","payload":100}')
  })

  it('service outputs: sent when up, lost when down, queued with retry', () => {
    const outs: Flow['outs'] = [{ type: 'notify' }, { type: 'db' }, { type: 'buzz' }]
    const plain = flow({ outs })
    const safe = flow({ steps: [{ type: 'retry' }], outs })
    expect(runFlow(plain, btn, ctx())!.effects.map((e) => e.status)).toEqual(['sent', 'sent', 'done'])
    expect(runFlow(plain, btn, ctx({}, 0, true))!.effects.map((e) => e.status)).toEqual(['lost', 'lost', 'done'])
    expect(runFlow(safe, btn, ctx({}, 0, true))!.effects.map((e) => e.status)).toEqual(['queued', 'queued', 'done'])
  })

  it('the queue waits while the service is down and empties when it is back', () => {
    const q = [{ type: 'notify' as const, topic: 't', payload: 1, at: 1 }]
    expect(flushQueue(q, true)).toEqual({ delivered: [], left: q })
    expect(flushQueue(q, false)).toEqual({ delivered: q, left: [] })
  })

  it('validates and finds flows', () => {
    expect(validFlow({ trigger: null, outs: [{ type: 'led' }] })).toBe(false)
    expect(validFlow({ trigger: 'btn', outs: [] })).toBe(false)
    const flows = [flow({ steps: [{ type: 'retry' }], outs: [{ type: 'notify' }, { type: 'db' }] })]
    expect(findFlow(flows, 'btn', ['retry'], ['db'])).toBeDefined()
    expect(findFlow(flows, 'btn', [], ['led'])).toBeUndefined()
  })
})

describe('lab runtime', () => {
  it('a press during an outage is queued, then delivered when the API is back', () => {
    const s = useInt3.getState()
    s.reset()
    s.upsert('btn', [], [{ type: 'notify' }, { type: 'db' }])
    s.setApiDown(true)
    fire(btn)
    expect(useInt3.getState().latch.lost).toBe(true)
    s.upsert('btn', [{ type: 'retry' }], [{ type: 'notify' }, { type: 'db' }])
    expect(useInt3.getState().flows).toHaveLength(1) // the retry went into the same flow
    fire(btn)
    expect(useInt3.getState().queue).toHaveLength(2)
    s.setApiDown(false)
    const after = useInt3.getState()
    expect(after.latch.recovered).toBe(true)
    expect(after.queue).toHaveLength(0)
    expect(after.stats).toEqual({ notify: 1, db: 1, lost: 2 })
    expect(after.chat[0].late).toBe(true)
    s.reset()
  })

  it('LED and buzzer latches come from what the (virtual) board reports', async () => {
    await useDevice.getState().connect('virtual')
    const off = onDeviceMessage(handleMessage)
    const s = useInt3.getState()
    s.reset()
    s.upsert('btn', [], [{ type: 'led' }, { type: 'buzz' }])
    const before = useDevice.getState().state.led
    pressButton()
    expect(useDevice.getState().state.led).toBe(before ? 0 : 1)
    expect(useInt3.getState().latch.led).toBe(true)
    expect(useInt3.getState().latch.buzz).toBe(true)
    off()
    useDevice.getState().disconnect()
    s.reset()
  })

  it('the nurse-call test passes only with retry, then the call light can be cleared', async () => {
    vi.useFakeTimers()
    await useDevice.getState().connect('virtual')
    const off = onDeviceMessage(handleMessage)
    const s = useInt3.getState()
    s.reset()
    s.upsert('btn', [], [{ type: 'rgb', color: '#ff0000' }, { type: 'buzz' }, { type: 'notify' }, { type: 'db' }])
    s.runTest()
    vi.advanceTimersByTime(6000)
    expect(useInt3.getState().test).toBe('fail') // the press during the outage was lost
    s.upsert('btn', [{ type: 'retry' }], [{ type: 'notify' }, { type: 'db' }])
    s.runTest()
    vi.advanceTimersByTime(6000)
    expect(useInt3.getState().testNotes).toEqual([])
    expect(useInt3.getState().test).toBe('pass')
    expect(useDevice.getState().state.rgb).toBe('#ff0000')
    expect(useInt3.getState().latch.cleared).toBe(false)
    useDevice.getState().send({ t: 'c', rgb: '#000000' })
    expect(useInt3.getState().latch.cleared).toBe(true)
    off()
    useDevice.getState().disconnect()
    s.reset()
    vi.useRealTimers()
  })
})

describe('int3 lab definition', () => {
  const meta = S3_META.find((m) => m.id === 'int3')!
  it('matches the registry', () => {
    expect(MISSIONS.map((m) => m.minutes)).toEqual(meta.minutes)
    expect(MISSIONS.map((m) => m.minutes)).toEqual([1, 3, 3, 4, 4, 4, 3])
    expect(QUIZ.length).toBe(meta.quizLen)
    expect(MISSIONS.map((m) => m.id)).toEqual([0, 1, 2, 3, 4, 5, 6])
  })
  it('every guided step has a title, a reason and a button', () => {
    for (const m of MISSIONS.slice(1)) for (const s of m.steps) expect(s.title && s.why && s.action, `${m.id}:${s.id}`).toBeTruthy()
  })
  it('quiz questions have 4 choices and a valid answer', () => {
    for (const q of QUIZ) {
      expect(q.choices).toHaveLength(4)
      expect(q.answer).toBeGreaterThanOrEqual(0)
      expect(q.answer).toBeLessThan(4)
      expect(q.explain.length).toBeGreaterThan(0)
    }
  })
})

describe('guided mode', () => {
  it('missions 1–5 can be finished by pressing only the guide button', async () => {
    vi.useFakeTimers()
    useInt3.getState().reset()
    await useDevice.getState().connect('virtual')
    const off = onDeviceMessage(handleMessage)
    const p = progressStore('int3', QUIZ.length)
    const def = { missions: MISSIONS } as unknown as S3LabDef<Int3State>
    const ctx = (): S3Ctx<Int3State> => {
      const d = useDevice.getState()
      return { kit: d.state, live: isLive(d.lastAt, Date.now()), mode: d.mode, real: false, sent: d.sent, acked: d.acked, latency: d.latency, history: d.history, blocked: d.blocked, lab: useInt3.getState(), seenIntro: true, quizDone: false, seen: p.getState().seen }
    }
    vi.advanceTimersByTime(600)
    for (let m = 1; m <= 5; m++) {
      let presses = 0
      for (; presses < 40; presses++) {
        const g = guideFor(def, m, ctx())
        if (g.missionDone) break
        g.current!.action!.run()
        vi.advanceTimersByTime(2500)
      }
      expect(guideFor(def, m, ctx()).missionDone, `mission ${m}`).toBe(true)
    }
    off()
    useDevice.getState().disconnect()
    useInt3.getState().reset()
    vi.useRealTimers()
  })
})
