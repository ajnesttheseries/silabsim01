/** AIoT Stage 3 (Control & Cloud): the smart greenhouse's cloud side — dashboard, rules, reliability. */
import { useEffect } from 'react'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { useDevice } from '../../link/device'
import type { KitState } from '../../link/protocol'
import { onS3Reset } from '../../registry'

export type Widget = 'temp' | 'hum' | 'light' | 'fan' | 'vent' | 'led'
export type Sensor = 'temp' | 'light' | 'hum'
export type Action = 'fan' | 'vent' | 'led' | 'buzz'
export interface Rule {
  id: string
  sensor: Sensor
  op: '>' | '<'
  value: number
  action: Action
  alert: boolean
  on: boolean
}
export type OutageState = 'idle' | 'running' | 'pass' | 'fail'

export interface Aiot3State {
  widgets: Widget[]
  every: number
  rules: Rule[]
  /** rules that have fired at least once */
  fired: string[]
  alerts: Array<{ at: number; text: string }>
  qos1: boolean
  lwt: boolean
  /** board-side backup rule threshold, °C (0 = off) */
  fb: number
  outage: OutageState
  outageEndsAt: number
  /** web commands sent while the cloud was "down" (should stay 0: only the board acts) */
  outageSends: number
  addWidget(w: Widget): void
  removeWidget(w: Widget): void
  setEvery(ms: number): void
  addRule(r: Omit<Rule, 'id' | 'on' | 'alert'> & { alert?: boolean }): string
  toggleRule(id: string): void
  setAlert(id: string, on: boolean): void
  removeRule(id: string): void
  setQos(on: boolean): void
  setLwt(on: boolean): void
  setFb(t: number): void
  startOutage(): void
  reset(): void
}

const fresh = () => ({ widgets: [] as Widget[], every: 500, rules: [] as Rule[], fired: [] as string[], alerts: [] as Aiot3State['alerts'], qos1: false, lwt: false, fb: 0, outage: 'idle' as OutageState, outageEndsAt: 0, outageSends: 0 })
let rid = 0

export const useAiot3 = create<Aiot3State>()(
  persist(
    (set) => ({
      ...fresh(),
      addWidget: (w) => set((s) => (s.widgets.includes(w) ? s : { widgets: [...s.widgets, w] })),
      removeWidget: (w) => set((s) => ({ widgets: s.widgets.filter((x) => x !== w) })),
      setEvery: (every) => {
        set({ every })
        useDevice.getState().config({ t: 'cfg', every })
      },
      addRule: (r) => {
        const id = `r${Date.now().toString(36)}${++rid}`
        set((s) => ({ rules: [...s.rules, { ...r, id, on: true, alert: r.alert ?? false }] }))
        return id
      },
      toggleRule: (id) => set((s) => ({ rules: s.rules.map((r) => (r.id === id ? { ...r, on: !r.on } : r)) })),
      setAlert: (id, on) => set((s) => ({ rules: s.rules.map((r) => (r.id === id ? { ...r, alert: on } : r)) })),
      removeRule: (id) => set((s) => ({ rules: s.rules.filter((r) => r.id !== id) })),
      setQos: (qos1) => set({ qos1 }),
      setLwt: (lwt) => set({ lwt }),
      setFb: (fb) => {
        set({ fb })
        useDevice.getState().config({ t: 'cfg', fb })
      },
      startOutage: () => {
        // the fan starts off, so only the board's own rule can switch it on during the outage
        useDevice.getState().send({ t: 'c', relay: 0 })
        set({ outage: 'running', outageEndsAt: Date.now() + 20000, outageSends: 0 })
      },
      reset: () => set(fresh()),
    }),
    { name: 'silab-aiot3-lab', partialize: (s) => ({ ...s, outage: s.outage === 'running' ? 'idle' : s.outage }) },
  ),
)

export const SENSOR_TH: Record<Sensor, string> = { temp: 'อุณหภูมิ (°C)', light: 'แสง (0–4095)', hum: 'ความชื้น (%)' }
export const ACTION_TH: Record<Action, string> = { fan: 'เปิดพัดลม', vent: 'เปิดช่องลม', led: 'เปิดไฟปลูก (LED)', buzz: 'ส่งเสียงเตือน' }
export const WIDGET_TH: Record<Widget, string> = { temp: '🌡️ เกจอุณหภูมิ', hum: '💧 เกจความชื้น', light: '☀️ กราฟแสง', fan: '🌀 สวิตช์พัดลม', vent: '🪟 ช่องลม', led: '💡 สวิตช์ไฟปลูก' }

const read = (k: KitState, s: Sensor) => (s === 'temp' ? k.temp : s === 'hum' ? k.hum : k.light)
export const ruleMet = (r: Rule, k: KitState) => {
  const v = read(k, r.sensor)
  return v !== null && (r.op === '>' ? v > r.value : v < r.value)
}

/** The cloud: runs the rules on every report (except during the simulated outage), and judges the outage test. */
export function useAiot3Runtime() {
  useEffect(() => {
    const lastMet = new Map<string, boolean>()
    let prevSent = useDevice.getState().sent
    const unsub = useDevice.subscribe((d, prev) => {
      const lab = useAiot3.getState()
      if (lab.outage === 'running') {
        if (d.sent > prevSent) useAiot3.setState({ outageSends: lab.outageSends + (d.sent - prevSent) })
        prevSent = d.sent
        // the board's own rule switched the fan on while the cloud was down
        if (d.state.relay === 1 && prev.state.relay === 0 && useAiot3.getState().outageSends === 0) useAiot3.setState({ outage: 'pass', alerts: [...lab.alerts, { at: Date.now(), text: 'คลาวด์ล่ม แต่บอร์ดเปิดพัดลมเองได้ (กฎสำรองบนบอร์ด)' }] })
        else if (Date.now() > lab.outageEndsAt) useAiot3.setState({ outage: 'fail' })
        return
      }
      prevSent = d.sent
      if (d.state === prev.state || d.state.seq === prev.state.seq) return
      for (const r of lab.rules) {
        if (!r.on) continue
        const met = ruleMet(r, d.state)
        const was = lastMet.get(r.id) ?? false
        lastMet.set(r.id, met)
        if (!met || was) continue
        // the condition just became true: act once (like a real IoT rule engine with edge triggers)
        const send = useDevice.getState().send
        if (r.action === 'fan') send({ t: 'c', relay: 1 })
        if (r.action === 'vent') send({ t: 'c', servo: 150 })
        if (r.action === 'led') send({ t: 'c', led: 1 })
        if (r.action === 'buzz') send({ t: 'c', buzz: 1200, ms: 400 })
        const s = useAiot3.getState()
        useAiot3.setState({
          fired: s.fired.includes(r.id) ? s.fired : [...s.fired, r.id],
          alerts: r.alert ? [...s.alerts.slice(-19), { at: Date.now(), text: `${SENSOR_TH[r.sensor]} ${r.op} ${r.value} → ${ACTION_TH[r.action]}` }] : s.alerts,
        })
      }
    })
    const timer = setInterval(() => {
      const lab = useAiot3.getState()
      if (lab.outage === 'running' && Date.now() > lab.outageEndsAt) useAiot3.setState({ outage: 'fail' })
    }, 1000)
    return () => {
      unsub()
      clearInterval(timer)
    }
  }, [])
}

onS3Reset('aiot3', () => useAiot3.getState().reset())
