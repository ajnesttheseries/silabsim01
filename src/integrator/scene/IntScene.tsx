import { CameraControls, Html, Line, PerformanceMonitor } from '@react-three/drei'
import { bloomThreshold, SceneEnv, SignPlaque, surface, useLightScene } from '../../scene/sceneTheme'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Bloom, EffectComposer } from '@react-three/postprocessing'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { Beacon } from '../../scene/GuideMarkers'
import { prefersReducedMotion } from '../../scene/interact'
import { Arm, Head, Leg, Torso, type Mat } from '../../scene/robotParts'
import { canvasTexture, FONT } from '../../scene/textures'
import { useLab } from '../../store/lab'
import { DEVICE_INFO } from '../engine/missions'
import { ESTOP_RESULT, hex, jointWithId, JOINT_MAP, JOINTS, SENSOR_IDS, type DeviceId, type JointId } from '../engine/system'
import { useInt } from '../store'
import { useIntGuideView } from '../ui/guide'
import { BATTERY_POS, devicePos, ESTOP_POS, INT_CAMERAS, ROBOT, SCREEN, SHOULDER_L, SHOULDER_R, type V3 } from './layout'

const D2R = Math.PI / 180
const coarse = () => typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)').matches
const ALL_DEVICES: DeviceId[] = ['controller', 'powerBoard', 'battery', 'camera', ...JOINTS, ...SENSOR_IDS, 'estop']
type Light = 'off' | 'ok' | 'warn' | 'bad'
const LIGHT_HEX: Record<Light, string> = { off: '#334155', ok: '#22c55e', warn: '#facc15', bad: '#ef4444' }

/** Status light for every device, from the system status. */
function useLights(): Record<DeviceId, Light> {
  const st = useInt((s) => s.st)
  return useMemo(() => {
    const out = {} as Record<DeviceId, Light>
    const pw = (d: 'controller' | 'camera') => {
      const x = st.power.devs.find((p) => p.dev === d)!
      return x.state === 'ok' ? 'ok' : x.state === 'none' ? 'off' : 'bad'
    }
    out.controller = pw('controller')
    out.camera = pw('camera')
    out.powerBoard = st.power.allOk ? 'ok' : st.power.devs.some((d) => d.state === 'burnt' || d.state === 'over') ? 'bad' : st.power.devs.some((d) => d.state !== 'none') ? 'warn' : 'off'
    out.battery = 'ok'
    out.estop = useInt.getState().cfg.estop === 'servoRail' ? 'ok' : useInt.getState().cfg.estop ? 'warn' : 'off'
    for (const n of st.can.nodes) out[n.joint] = n.state === 'off' ? 'off' : n.state === 'ok' ? (n.mapped ? 'ok' : 'warn') : n.state === 'conflict' || n.state === 'nobus' ? 'warn' : 'bad'
    for (const x of st.i2c.sensors) out[x.sensor] = x.state === 'ok' ? 'ok' : x.state === 'off' ? 'off' : x.state === 'conflict' ? 'bad' : 'warn'
    return out
  }, [st])
}

/* ---------------- camera ---------------- */
function CameraRig() {
  const ref = useRef<CameraControls>(null)
  const camera = useInt((s) => s.camera)
  const aspect = useThree((s) => s.size.width / Math.max(1, s.size.height))
  useEffect(() => {
    ref.current?.setBoundary(new THREE.Box3(new THREE.Vector3(-5, 0.1, -2), new THREE.Vector3(5, 4.5, 7)))
  }, [])
  useEffect(() => {
    const c = ref.current
    if (!c) return
    const p = INT_CAMERAS[camera.preset]
    const k = Math.min(2.4, Math.max(1, 1.45 / aspect))
    const pos = p.pos.map((v, i) => p.target[i] + (v - p.target[i]) * k) as V3
    void c.setLookAt(...pos, ...p.target, !prefersReducedMotion())
  }, [camera])
  return <CameraControls ref={ref} makeDefault minDistance={0.6} maxDistance={10} maxPolarAngle={Math.PI / 2 - 0.05} smoothTime={0.35} />
}

/* ---------------- room ---------------- */
function Room() {
  const light = useLightScene()
  const sign = useMemo(
    () =>
      canvasTexture('int-sign', 2048, 260, (g, w, h) => {
        g.textAlign = 'center'
        g.textBaseline = 'middle'
        g.shadowColor = '#fbbf24'
        g.shadowBlur = 30
        g.fillStyle = '#fef3c7'
        g.font = `800 112px ${FONT}`
        g.fillText('Integration Bay — NOVA-1', w / 2, h * 0.42)
        g.shadowBlur = 10
        g.font = `600 52px ${FONT}`
        g.fillStyle = '#fde68a'
        g.fillText('ห้องประกอบและบูรณาการระบบหุ่นยนต์', w / 2, h * 0.84)
      }),
    [],
  )
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 1.5]}>
        <planeGeometry args={[14, 10]} />
        <meshStandardMaterial color={surface(light, '#141b26', '#d9dde3')} roughness={0.95} />
      </mesh>
      {/* yellow safety lines around the robot */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.004, 0]} raycast={() => null}>
        <ringGeometry args={[1.05, 1.11, 48]} />
        <meshBasicMaterial color="#eab308" />
      </mesh>
      <mesh position={[0, 2.4, -2.3]}>
        <planeGeometry args={[14, 4.8]} />
        <meshStandardMaterial color={surface(light, '#1c2533', '#eef0f3')} />
      </mesh>
      <SignPlaque position={[0, 3.55, -2.27]} size={[5.2, 0.66]} />
      <mesh position={[0, 3.55, -2.25]}>
        <planeGeometry args={[5.2, 0.66]} />
        <meshBasicMaterial map={sign} transparent toneMapped={false} />
      </mesh>
      {/* assembly stand */}
      <mesh position={[0, 0.06, 0]} raycast={() => null}>
        <cylinderGeometry args={[0.55, 0.6, 0.12, 40]} />
        <meshStandardMaterial color="#374151" metalness={0.4} />
      </mesh>
      <mesh position={[0, 0.95, -0.32]} raycast={() => null}>
        <boxGeometry args={[0.06, 1.7, 0.06]} />
        <meshStandardMaterial color="#4b5563" metalness={0.6} />
      </mesh>
    </group>
  )
}

/* ---------------- robot ---------------- */
function Robot() {
  const armR = useRef<THREE.Group>(null)
  const armL = useRef<THREE.Group>(null)
  const legL = useRef<THREE.Group>(null)
  const legR = useRef<THREE.Group>(null)
  const eyes = useRef<Array<THREE.MeshBasicMaterial | null>>([])
  const still = useMemo(prefersReducedMotion, [])
  const mat: Mat = (part, key) => {
    if (key.startsWith('kn') || key.startsWith('sho') || key === 'neck' || key.startsWith('el')) return <meshStandardMaterial key={key} color="#334155" roughness={0.5} />
    if (key.startsWith('ft') || key.startsWith('ha')) return <meshStandardMaterial key={key} color="#14b8a6" roughness={0.5} />
    return <meshStandardMaterial key={key} color={part === 'torso' ? '#d1d5db' : '#e5e7eb'} roughness={0.45} metalness={0.15} />
  }
  useFrame(({ clock }) => {
    const s = useInt.getState()
    const st = s.st
    const now = performance.now()
    const age = (now - s.demo.at) / 1000
    const t = clock.elapsedTime
    const brain = st.power.ok('controller')
    const motors = st.power.ok('servos')
    let r = 0
    let l = 0
    let kneeKick: JointId | null = null
    // "bus check": once all joints answer, each one twitches in ID order
    if (st.can.allOk && s.progress.current >= 3 && s.progress.current <= 4 && !still) {
      const id = 1 + (Math.floor(t / 0.6) % 6)
      const j = jointWithId(s.cfg, id)
      const k = Math.sin(((t % 0.6) / 0.6) * Math.PI)
      if (j === 'shoulderR') r = 18 * k
      else if (j === 'shoulderL') l = 18 * k
      else kneeKick = j
    }
    // wave hello: the program commands ID 1
    if (s.demo.kind === 'wave' && age < 4) {
      const touch = st.i2c.sensors.find((x) => x.sensor === 'touch')!.state === 'ok'
      const j = touch && motors && st.can.busOk ? jointWithId(s.cfg, JOINT_MAP.shoulderR) : null
      const wave = 100 + 25 * Math.sin(t * 9)
      if (j === 'shoulderR') r = wave
      else if (j === 'shoulderL') l = wave
      else if (j) kneeKick = j
    }
    // emergency stop: what the wiring really does
    const estopOn = s.demo.kind === 'estop' && age < 4
    const w = s.cfg.estop
    const brainOn = brain && !(estopOn && (w === 'main' || w === 'logicRail'))
    if (estopOn && w === 'logicRail' && motors) r = l = 25 + 20 * Math.sin(t * 14) // motors twitch with no brain
    else if (estopOn) r = l = 0
    const k = 0.2
    if (armR.current) armR.current.rotation.z += (-r * D2R - armR.current.rotation.z) * k
    if (armL.current) armL.current.rotation.z += (l * D2R - armL.current.rotation.z) * k
    const kick = (g: THREE.Group | null, on: boolean) => {
      if (g) g.rotation.x += ((on ? -0.25 : 0) - g.rotation.x) * 0.25
    }
    kick(legR.current, kneeKick === 'hipR' || kneeKick === 'kneeR')
    kick(legL.current, kneeKick === 'hipL' || kneeKick === 'kneeL')
    for (const e of eyes.current) e?.color.set(brainOn ? '#5eead4' : '#1f2937')
  })
  return (
    <group position={ROBOT}>
      <mesh position={[0, 0.86, 0]}>
        <boxGeometry args={[0.34, 0.16, 0.22]} />
        <meshStandardMaterial color="#cbd5e1" roughness={0.5} />
      </mesh>
      <group ref={legR} position={[0, 0.84, 0]}>
        <group position={[0, -0.84, 0]}>
          <Leg mat={mat} x={-0.11} side="R" />
        </group>
      </group>
      <group ref={legL} position={[0, 0.84, 0]}>
        <group position={[0, -0.84, 0]}>
          <Leg mat={mat} x={0.11} side="L" />
        </group>
      </group>
      <Torso mat={mat} />
      {/* open chest panel */}
      <mesh position={[0, 1.15, 0.131]} raycast={() => null}>
        <planeGeometry args={[0.32, 0.34]} />
        <meshStandardMaterial color="#0f172a" />
      </mesh>
      <group ref={armR} position={SHOULDER_R}>
        <Arm mat={mat} side="R" />
      </group>
      <group ref={armL} position={SHOULDER_L}>
        <Arm mat={mat} side="L" />
      </group>
      <group>
        <Head mat={mat} eyes="#1f2937" />
        {[-0.055, 0.055].map((x, i) => (
          <mesh key={x} position={[x, 1.62, 0.159]} raycast={() => null}>
            <circleGeometry args={[0.022, 16]} />
            <meshBasicMaterial ref={(m) => void (eyes.current[i] = m)} color="#1f2937" toneMapped={false} />
          </mesh>
        ))}
      </group>
    </group>
  )
}

/* ---------------- devices: boxes, lights, tap targets ---------------- */
const BOX: Partial<Record<DeviceId, { size: V3; color: string }>> = {
  controller: { size: [0.16, 0.1, 0.02], color: '#15803d' },
  powerBoard: { size: [0.2, 0.09, 0.025], color: '#1d4ed8' },
  camera: { size: [0.06, 0.04, 0.03], color: '#111827' },
  imuTorso: { size: [0.05, 0.04, 0.015], color: '#7c3aed' },
  imuHead: { size: [0.05, 0.04, 0.015], color: '#7c3aed' },
  touch: { size: [0.05, 0.03, 0.02], color: '#db2777' },
  temp: { size: [0.04, 0.03, 0.02], color: '#ea580c' },
}

function Devices() {
  const lights = useLights()
  const sel = useInt((s) => s.selection)
  const big = coarse()
  const blink = useRef<Record<string, THREE.MeshBasicMaterial | null>>({})
  useFrame(({ clock }) => {
    const on = Math.sin(clock.elapsedTime * 8) > 0
    for (const [d, m] of Object.entries(blink.current)) if (m) m.visible = lights[d as DeviceId] !== 'bad' || on
  })
  return (
    <group>
      {ALL_DEVICES.map((d) => {
        const p = devicePos(d)
        const box = BOX[d]
        const joint = (JOINTS as string[]).includes(d)
        return (
          <group key={d} position={p}>
            {box && (
              <mesh raycast={() => null}>
                <boxGeometry args={box.size} />
                <meshStandardMaterial color={box.color} emissive={sel === d ? '#fbbf24' : '#000'} emissiveIntensity={sel === d ? 0.6 : 0} />
              </mesh>
            )}
            {joint && (
              <mesh raycast={() => null}>
                <boxGeometry args={[0.07, 0.07, 0.04]} />
                <meshStandardMaterial color="#1f2937" emissive={sel === d ? '#fbbf24' : '#000'} emissiveIntensity={sel === d ? 0.6 : 0} />
              </mesh>
            )}
            {/* status light */}
            {d !== 'estop' && d !== 'battery' && (
              <mesh position={[0, joint ? 0.0 : (box?.size[1] ?? 0.04) / 2 + 0.008, joint ? 0.022 : (box?.size[2] ?? 0.02) / 2 + 0.002]} raycast={() => null}>
                <sphereGeometry args={[0.011, 10, 8]} />
                <meshBasicMaterial ref={(m) => void (blink.current[d] = m)} color={LIGHT_HEX[lights[d]]} toneMapped={false} />
              </mesh>
            )}
            {/* tap target */}
            <mesh
              onClick={(e) => {
                if (e.delta > 8) return
                e.stopPropagation()
                useInt.getState().select(d)
              }}
            >
              <sphereGeometry args={[d === 'estop' ? 0.2 : big ? 0.085 : 0.06, 12, 10]} />
              <meshBasicMaterial transparent opacity={0} depthWrite={false} />
            </mesh>
            {sel === d && (
              <Html position={[0, 0.09, 0]} center zIndexRange={[9, 0]} style={{ pointerEvents: 'none' }}>
                <div className="whitespace-nowrap rounded-md border border-amber-300/70 bg-slate-950/85 px-1.5 py-0.5 text-[10px] font-semibold text-amber-100">{DEVICE_INFO[d].nameTh}</div>
              </Html>
            )}
          </group>
        )
      })}
      {/* battery */}
      <mesh position={BATTERY_POS} raycast={() => null}>
        <boxGeometry args={[0.3, 0.26, 0.2]} />
        <meshStandardMaterial color="#0f766e" emissive={sel === 'battery' ? '#fbbf24' : '#000'} emissiveIntensity={sel === 'battery' ? 0.5 : 0} />
      </mesh>
    </group>
  )
}

function EStop() {
  const sel = useInt((s) => s.selection === 'estop')
  const cap = useRef<THREE.Group>(null)
  useFrame(() => {
    const s = useInt.getState()
    const pressed = s.demo.kind === 'estop' && (performance.now() - s.demo.at) / 1000 < 4
    if (cap.current) cap.current.position.y += ((pressed ? 0.93 : 0.97) - cap.current.position.y) * 0.3
  })
  return (
    <group position={ESTOP_POS}>
      <mesh position={[0, 0.45, 0]} raycast={() => null}>
        <cylinderGeometry args={[0.05, 0.07, 0.9, 16]} />
        <meshStandardMaterial color="#374151" />
      </mesh>
      <mesh position={[0, 0.92, 0]} raycast={() => null}>
        <boxGeometry args={[0.2, 0.06, 0.2]} />
        <meshStandardMaterial color="#facc15" emissive={sel ? '#fbbf24' : '#000'} emissiveIntensity={sel ? 0.5 : 0} />
      </mesh>
      <group ref={cap} position={[0, 0.97, 0]}>
        <mesh raycast={() => null}>
          <cylinderGeometry args={[0.07, 0.06, 0.05, 24]} />
          <meshStandardMaterial color="#dc2626" />
        </mesh>
      </group>
    </group>
  )
}

/* ---------------- wiring ---------------- */
function Wiring() {
  const st = useInt((s) => s.st)
  const rails = useInt((s) => s.cfg.rails)
  const pb = devicePos('powerBoard')
  const ctrl = devicePos('controller')
  const servoCol = !rails.servos ? null : st.power.ok('servos') ? '#fb923c' : '#ef4444'
  const camCol = !rails.camera ? null : st.power.ok('camera') ? '#f87171' : '#ef4444'
  const canCol = !st.power.ok('controller') ? '#4c1d95' : st.can.allOk ? '#22c55e' : st.can.term === 'ok' ? '#a855f7' : '#7c3aed'
  const chain: V3[] = [ctrl, ...JOINTS.map((j) => devicePos(j))]
  const off = (p: V3, dz: number): V3 => [p[0], p[1], p[2] + dz]
  return (
    <group>
      {servoCol &&
        JOINTS.map((j) => <Line key={j} points={[off(pb, 0.01), off(devicePos(j), 0.005)]} color={servoCol} lineWidth={1.5} transparent opacity={0.7} />)}
      {camCol && <Line points={[off(pb, 0.01), off(devicePos('camera'), 0.005)]} color={camCol} lineWidth={1.5} />}
      <Line points={chain.map((p) => off(p, 0.03))} color={canCol} lineWidth={3} />
      {SENSOR_IDS.map((s) => {
        const ok = st.i2c.sensors.find((x) => x.sensor === s)!.state === 'ok'
        return <Line key={s} points={[off(ctrl, 0.02), off(devicePos(s), 0.012)]} color={ok ? '#38bdf8' : '#1e3a8a'} lineWidth={2} dashed={!ok} dashSize={0.03} gapSize={0.02} />
      })}
      <Line points={[BATTERY_POS, [0, 0.9, 0.02], off(pb, 0)]} color="#0d9488" lineWidth={2} />
    </group>
  )
}

/* ---------------- smoke from a burnt part ---------------- */
function Smoke() {
  const burnt = useInt((s) => s.st.power.devs.filter((d) => d.state === 'burnt').map((d) => d.dev).join())
  const refs = useRef<Array<THREE.Mesh | null>>([])
  useFrame(({ clock }) => {
    refs.current.forEach((m, i) => {
      if (!m) return
      const k = (clock.elapsedTime * 0.5 + i / 6) % 1
      m.position.y = k * 0.5
      m.scale.setScalar(0.4 + k * 1.4)
      ;(m.material as THREE.MeshBasicMaterial).opacity = 0.5 * (1 - k)
    })
  })
  if (!burnt || prefersReducedMotion()) return null
  return (
    <>
      {burnt.split(',').map((d) => (
        <group key={d} position={devicePos(d as DeviceId)}>
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <mesh key={i} ref={(m) => void (refs.current[i] = m)} raycast={() => null}>
              <sphereGeometry args={[0.04, 8, 6]} />
              <meshBasicMaterial color="#9ca3af" transparent depthWrite={false} />
            </mesh>
          ))}
        </group>
      ))}
    </>
  )
}

/* ---------------- status screen ---------------- */
function Screen() {
  const { tex, draw } = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 1024
    c.height = 484
    const g = c.getContext('2d')!
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    const draw = () => {
      const s = useInt.getState()
      const st = s.st
      g.fillStyle = '#0b1220'
      g.fillRect(0, 0, c.width, c.height)
      g.textAlign = 'left'
      g.fillStyle = '#fde68a'
      g.font = `800 36px ${FONT}`
      g.fillText('NOVA-1 · System Integration Console', 28, 50)
      const col = (x: number, title: string, lines: Array<[string, string]>) => {
        g.fillStyle = '#94a3b8'
        g.font = `700 28px ${FONT}`
        g.fillText(title, x, 104)
        lines.forEach(([txt, color], i) => {
          g.fillStyle = color
          g.font = `600 25px ${FONT}`
          g.fillText(txt, x, 148 + i * 38)
        })
      }
      const r12 = st.power.rails.find((r) => r.rail === '12V')!
      const r5 = st.power.rails.find((r) => r.rail === '5V')!
      col(28, '⚡ ระบบไฟ', [
        [`12V: ${r12.runA.toFixed(1)}/${r12.cap} A`, r12.runA > r12.cap ? '#f87171' : '#86efac'],
        [`5V: ${r5.runA.toFixed(1)}/${r5.cap} A`, r5.runA > r5.cap ? '#f87171' : '#86efac'],
        [`ฟิวส์: ${s.cfg.fuse ? `${s.cfg.fuse} A` : '—'}`, st.power.fuse.state === 'ok' ? '#86efac' : '#fbbf24'],
        ...st.power.devs.map<[string, string]>((d) => [`${d.dev === 'servos' ? 'มอเตอร์' : d.dev === 'controller' ? 'บอร์ด' : 'กล้อง'}: ${d.rail ?? '—'}`, d.state === 'ok' ? '#86efac' : d.state === 'none' ? '#64748b' : '#f87171']),
      ])
      col(370, '🔁 บัส CAN', [
        [`H↔L: ${Number.isFinite(st.can.ohms) ? `${st.can.ohms.toFixed(0)} Ω` : 'วัดไม่ได้ (∞)'}`, st.can.term === 'ok' ? '#86efac' : '#fbbf24'],
        ...st.can.nodes.map<[string, string]>((n) => [`ID ${s.cfg.nodes[n.joint].id} ${({ shoulderR: 'ไหล่ข', shoulderL: 'ไหล่ซ', hipR: 'สะโพกข', hipL: 'สะโพกซ', kneeR: 'เข่าข', kneeL: 'เข่าซ' } as const)[n.joint]}`, n.state === 'ok' ? (n.mapped ? '#86efac' : '#fde047') : n.state === 'off' ? '#64748b' : '#f87171']),
      ])
      col(712, '📡 บัส I2C', [
        [s.cfg.pullup ? 'pull-up: เปิด' : 'pull-up: ปิด', s.cfg.pullup ? '#86efac' : '#fbbf24'],
        ...st.i2c.sensors.map<[string, string]>((x) => [`${hex(x.addr)} ${({ imuTorso: 'IMU ตัว', imuHead: 'IMU หัว', temp: 'อุณหภูมิ', touch: 'สัมผัส' } as const)[x.sensor]}`, x.state === 'ok' ? '#86efac' : x.state === 'off' ? '#64748b' : '#f87171']),
        [s.progress.testScore ? `ทดสอบรวม ${s.progress.testScore.score}/${s.progress.testScore.total}` : 'ทดสอบรวม: —', s.progress.testScore?.score === 4 ? '#86efac' : '#94a3b8'],
      ])
      t.needsUpdate = true
    }
    return { tex: t, draw }
  }, [])
  const acc = useRef(1)
  useFrame((_, dt) => {
    acc.current += dt
    if (acc.current < 0.25) return
    acc.current = 0
    draw()
  })
  return (
    <group position={SCREEN.pos}>
      <mesh position={[0, 0, -0.05]}>
        <boxGeometry args={[SCREEN.w + 0.14, SCREEN.h + 0.14, 0.08]} />
        <meshStandardMaterial color="#020617" />
      </mesh>
      <mesh>
        <planeGeometry args={[SCREEN.w, SCREEN.h]} />
        <meshBasicMaterial map={tex} toneMapped={false} />
      </mesh>
    </group>
  )
}

/* ---------------- guide arrow ---------------- */
function GuideBeacon() {
  const g = useIntGuideView((s) => s.g)
  const d = g?.current?.device
  if (!d) return null
  const p = devicePos(d)
  // small arrow just in front of and above the part, so the robot's head never hides it
  return d === 'estop' ? <Beacon pos={[p[0], p[1] + 0.12, p[2]]} scale={1.4} /> : <Beacon pos={[p[0], p[1] + 0.02, p[2] + 0.1]} scale={0.42} />
}

function DemoBanner() {
  const demo = useInt((s) => s.demo)
  const estop = useInt((s) => s.cfg.estop)
  if (demo.kind !== 'estop') return null
  return (
    <Html position={[ESTOP_POS[0], 1.35, ESTOP_POS[2]]} center zIndexRange={[9, 0]} style={{ pointerEvents: 'none' }}>
      <div className="max-w-[220px] rounded-lg bg-rose-700/90 px-2 py-1 text-center text-[11px] font-semibold text-white">{estop ? ESTOP_RESULT[estop].text : 'ปุ่มยังไม่ได้ต่อกับอะไรเลย กดแล้วไม่มีอะไรหยุด!'}</div>
    </Html>
  )
}

/* ---------------- scene ---------------- */
function Content({ quality }: { quality: 'low' | 'mid' | 'high' }) {
  const light = useLightScene()
  return (
    <>
      <SceneEnv bg="#0b1018" fog={[10, 24]} sky="#fef3c7" ground="#1c2533" hemi={1.2} amb={0.5} />
      <directionalLight position={[2.5, 5, 4]} intensity={1.6} />
      <pointLight position={[0.6, 2.2, 1.6]} intensity={5} distance={5} color="#fffbeb" />
      <Room />
      <Robot />
      <Devices />
      <EStop />
      <Wiring />
      <Smoke />
      <Screen />
      <GuideBeacon />
      <DemoBanner />
      <CameraRig />
      {quality !== 'low' && (
        <EffectComposer multisampling={0}>
          <Bloom mipmapBlur intensity={quality === 'high' ? 0.9 : 0.6} luminanceThreshold={bloomThreshold(light, 0.6)} luminanceSmoothing={0.25} />
        </EffectComposer>
      )}
    </>
  )
}

export default function IntScene({ onReady }: { onReady?: () => void }) {
  const quality = useLab((s) => s.quality)
  const autoQuality = useLab((s) => s.autoQuality)
  const setAutoQuality = useLab((s) => s.setAutoQuality)
  const q = quality === 'auto' ? autoQuality : quality
  return (
    <Canvas
      dpr={q === 'low' ? [1, 1] : q === 'mid' ? [1, 1.5] : [1, 2]}
      camera={{ position: INT_CAMERAS.overview.pos, fov: 45, near: 0.05, far: 50 }}
      gl={{ antialias: q !== 'low', powerPreference: 'high-performance' }}
      onCreated={() => onReady?.()}
      onPointerMissed={() => useInt.getState().select(null)}
      style={{ touchAction: 'none' }}
    >
      <PerformanceMonitor
        onDecline={() => quality === 'auto' && setAutoQuality(autoQuality === 'high' ? 'mid' : 'low')}
        onIncline={() => quality === 'auto' && autoQuality === 'low' && setAutoQuality('mid')}
        flipflops={3}
        onFallback={() => quality === 'auto' && setAutoQuality('low')}
      />
      <Content quality={q} />
    </Canvas>
  )
}
