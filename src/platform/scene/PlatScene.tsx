import { CameraControls, Html, PerformanceMonitor } from '@react-three/drei'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Bloom, EffectComposer } from '@react-three/postprocessing'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { Beacon } from '../../scene/GuideMarkers'
import { prefersReducedMotion } from '../../scene/interact'
import { canvasTexture, FONT, labelTexture } from '../../scene/textures'
import { useLab } from '../../store/lab'
import { BUDGET, MAX_SERVERS } from '../engine/cloud'
import { DEVICE_INFO, type DeviceId } from '../engine/missions'
import { usePlat } from '../store'
import { usePlatGuideView } from '../ui/guide'
import { platView } from '../view'

import { bloomThreshold } from '../../scene/sceneTheme'
import { PLAT_CAMERAS, type V3 } from './cameras'

const POS: Record<DeviceId, V3> = {
  users: [-3.3, 0.9, 0],
  dns: [-2.2, 1.55, 0.5],
  shield: [-1.65, 0.85, 0.85],
  lb: [-1.1, 1.05, 0],
  servers: [1.0, 1.05, 0],
  db: [3.3, 0.55, 0],
  cache: [2.75, 1.25, 0.25],
  cdn: [-1.6, 2.6, 0.4],
  backup: [3.95, 0.3, 0.9],
  monitor: [0.4, 2.3, -2.25],
}
const SLOT_X = (i: number) => -0.05 + (i % 6) * 0.42
const ROW_Z = (row: number) => (row === 0 ? -0.6 : 0.6)
const loadHex = (l: number) => (l > 1 ? '#ef4444' : l > 0.75 ? '#facc15' : '#22c55e')
const coarse = () => typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)').matches

/* ---------------- camera ---------------- */
function CameraRig() {
  const ref = useRef<CameraControls>(null)
  const camera = usePlat((s) => s.camera)
  // rounded so the sheet sliding up/down re-frames once, not on every pixel
  const aspect = useThree((s) => Math.round((s.size.width / Math.max(1, s.size.height)) * 10) / 10)
  useEffect(() => {
    // room enough to pull back on tall phone screens, where the whole row of parts must still fit
    ref.current?.setBoundary(new THREE.Box3(new THREE.Vector3(-8, 0.2, -2.1), new THREE.Vector3(8, 8, 20)))
  }, [])
  useEffect(() => {
    const c = ref.current
    if (!c) return
    const p = PLAT_CAMERAS[camera.preset]
    const k = Math.min(2.4, Math.max(1, 1.45 / Math.max(0.3, aspect)))
    const pos = p.pos.map((v, i) => p.target[i] + (v - p.target[i]) * k) as V3
    void c.setLookAt(...pos, ...p.target, !prefersReducedMotion())
  }, [camera, aspect])
  return <CameraControls ref={ref} makeDefault minDistance={1} maxDistance={20} maxPolarAngle={Math.PI / 2 - 0.05} smoothTime={0.35} />
}

/* ---------------- room ---------------- */
/** The room follows the app theme: a dark ops room, or a bright daytime office. */
const PAL = {
  dark: { bg: '#070a18', floor: '#0e1224', grid1: '#1e2a5a', grid2: '#161d3d', wall: '#111633', title: '#e0e7ff', sub: '#c7d2fe', glow: '#818cf8', sky: '#e0e7ff', ground: '#111633', hemi: 1.15, amb: 0.45, flow: '#a5b4fc' },
  light: { bg: '#eef2ff', floor: '#e2e8f0', grid1: '#a5b4fc', grid2: '#cbd5e1', wall: '#f8fafc', title: '#312e81', sub: '#4338ca', glow: 'rgba(0,0,0,0)', sky: '#ffffff', ground: '#cbd5e1', hemi: 1.5, amb: 0.7, flow: '#4f46e5' },
}
const usePal = () => PAL[useLab((s) => s.theme) === 'light' ? 'light' : 'dark']

function Room() {
  const p = usePal()
  const sign = useMemo(
    () =>
      canvasTexture(`plat-sign-${p.title}`, 2048, 260, (g, w, h) => {
        g.textAlign = 'center'
        g.textBaseline = 'middle'
        g.shadowColor = p.glow
        g.shadowBlur = 30
        g.fillStyle = p.title
        g.font = `800 112px ${FONT}`
        g.fillText('Cloud Control Room — NOVA Friends', w / 2, h * 0.42)
        g.shadowBlur = 10
        g.font = `600 52px ${FONT}`
        g.fillStyle = p.sub
        g.fillText('ห้องควบคุมคลาวด์ของแอปวันเด็ก', w / 2, h * 0.84)
      }),
    [p],
  )
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0.3, 0, 1.5]}>
        <planeGeometry args={[16, 10]} />
        <meshStandardMaterial color={p.floor} roughness={0.95} />
      </mesh>
      <gridHelper key={p.grid1} args={[16, 32, p.grid1, p.grid2]} position={[0.3, 0.003, 1.5]} />
      <mesh position={[0.3, 2.5, -2.35]}>
        <planeGeometry args={[16, 5]} />
        <meshStandardMaterial color={p.wall} />
      </mesh>
      <mesh position={[0.4, 4.05, -2.3]}>
        <planeGeometry args={[5.6, 0.71]} />
        <meshBasicMaterial map={sign} transparent toneMapped={false} />
      </mesh>
    </group>
  )
}

/* ---------------- parts ---------------- */
function Users() {
  const ref = useRef<THREE.InstancedMesh>(null)
  const N = 40
  const spots = useMemo(() => Array.from({ length: N }, (_, i) => [POS.users[0] + ((i * 37) % 9) * 0.13 - 0.55, 0.35 + ((i * 53) % 11) * 0.12, ((i * 29) % 7) * 0.2 - 0.6] as V3), [])
  useFrame(({ clock }) => {
    const m = ref.current
    if (!m) return
    const v = platView(usePlat.getState(), performance.now())
    const n = Math.max(3, Math.round((v.rps / 3000) * N))
    const o = new THREE.Object3D()
    spots.forEach((p, i) => {
      o.position.set(p[0], p[1] + Math.sin(clock.elapsedTime * 2 + i) * 0.04, p[2])
      o.scale.setScalar(i < n ? 1 : 0.0001)
      o.updateMatrix()
      m.setMatrixAt(i, o.matrix)
    })
    m.instanceMatrix.needsUpdate = true
  })
  return (
    <group>
      <instancedMesh ref={ref} args={[undefined, undefined, N]} raycast={() => null}>
        <boxGeometry args={[0.07, 0.13, 0.015]} />
        <meshStandardMaterial color="#a5b4fc" emissive="#6366f1" emissiveIntensity={0.6} />
      </instancedMesh>
      <mesh position={[POS.users[0], 1.95, 0]} raycast={() => null}>
        <planeGeometry args={[1.2, 0.3]} />
        <meshBasicMaterial map={labelTexture('ผู้ใช้ทั่วประเทศ 📱', { w: 512, h: 128, bg: '#312e81' })} transparent toneMapped={false} />
      </mesh>
    </group>
  )
}

function Dns() {
  const on = usePlat((s) => s.cfg.dns)
  return (
    <group position={[POS.dns[0], 0, POS.dns[2]]}>
      <mesh position={[0, 0.7, 0]} raycast={() => null}>
        <cylinderGeometry args={[0.03, 0.03, 1.4, 8]} />
        <meshStandardMaterial color="#64748b" />
      </mesh>
      <mesh position={[0, 1.55, 0]} raycast={() => null}>
        <planeGeometry args={[1.0, 0.28]} />
        <meshBasicMaterial map={labelTexture('nova-friends.app', { w: 512, h: 144, bg: on ? '#065f46' : '#334155' })} transparent toneMapped={false} />
      </mesh>
    </group>
  )
}

/** HTTPS + WAF: a shield emblem in front of the gate. Red bots gather by the users during an attack. */
function Shield() {
  const waf = usePlat((s) => s.cfg.waf)
  const https = usePlat((s) => s.cfg.https)
  const face = useRef<THREE.MeshStandardMaterial>(null)
  const bots = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    const v = platView(usePlat.getState(), performance.now())
    const hit = v.attack && !waf
    if (face.current) {
      face.current.emissive.set(hit ? '#ef4444' : waf ? '#6366f1' : '#000')
      face.current.emissiveIntensity = hit ? 0.6 + Math.sin(clock.elapsedTime * 8) * 0.3 : waf ? (v.attack ? 1.1 : 0.7) : 0
    }
    if (bots.current) {
      bots.current.visible = v.attack
      bots.current.children.forEach((b, i) => {
        // with the WAF on the bots bounce off the shield; without it they stream past
        const u = (clock.elapsedTime * 0.5 + i / 10) % 1
        const x = waf ? POS.users[0] + 0.4 + Math.abs(Math.sin(u * Math.PI)) * (POS.shield[0] - POS.users[0] - 0.6) : POS.users[0] + 0.4 + u * (POS.lb[0] - POS.users[0])
        b.position.set(x, 0.55 + ((i * 37) % 5) * 0.12, 0.75 + ((i * 53) % 4) * 0.1)
      })
    }
  })
  return (
    <group>
      <group position={POS.shield}>
        <mesh position={[0, -0.4, 0]} raycast={() => null}>
          <cylinderGeometry args={[0.025, 0.025, 0.8, 8]} />
          <meshStandardMaterial color="#64748b" />
        </mesh>
        <mesh raycast={() => null}>
          <cylinderGeometry args={[0.3, 0.3, 0.06, 6]} />
          <meshStandardMaterial ref={face} color={waf ? '#818cf8' : '#475569'} transparent opacity={waf ? 0.95 : 0.7} />
        </mesh>
        <mesh position={[0, 0.5, 0]} raycast={() => null}>
          <planeGeometry args={[1.05, 0.24]} />
          <meshBasicMaterial map={labelTexture(`${https ? '🔒 HTTPS' : 'HTTPS ปิด'} · ${waf ? '🛡️ WAF' : 'WAF ปิด'}`, { w: 512, h: 112, bg: https && waf ? '#3730a3' : '#334155' })} transparent toneMapped={false} />
        </mesh>
      </group>
      <group ref={bots} visible={false}>
        {Array.from({ length: 10 }, (_, i) => (
          <mesh key={i} raycast={() => null}>
            <boxGeometry args={[0.09, 0.09, 0.09]} />
            <meshBasicMaterial color="#ef4444" toneMapped={false} />
          </mesh>
        ))}
      </group>
    </group>
  )
}

function Gate() {
  const on = usePlat((s) => s.cfg.lb)
  return (
    <group position={[POS.lb[0], 0, POS.lb[2]]}>
      {[-0.55, 0.55].map((z) => (
        <mesh key={z} position={[0, 0.75, z]} raycast={() => null}>
          <boxGeometry args={[0.12, 1.5, 0.12]} />
          <meshStandardMaterial color={on ? '#818cf8' : '#334155'} emissive={on ? '#6366f1' : '#000'} emissiveIntensity={on ? 0.8 : 0} />
        </mesh>
      ))}
      <mesh position={[0, 1.55, 0]} raycast={() => null}>
        <boxGeometry args={[0.14, 0.14, 1.24]} />
        <meshStandardMaterial color={on ? '#818cf8' : '#334155'} emissive={on ? '#6366f1' : '#000'} emissiveIntensity={on ? 0.8 : 0} />
      </mesh>
      <mesh position={[0, 1.85, 0]} raycast={() => null}>
        <planeGeometry args={[1.1, 0.24]} />
        <meshBasicMaterial map={labelTexture(on ? 'Load Balancer: เปิด' : 'Load Balancer: ปิด', { w: 512, h: 112, bg: on ? '#3730a3' : '#334155' })} transparent toneMapped={false} />
      </mesh>
    </group>
  )
}

function Servers() {
  const towers = useRef<Array<THREE.Group | null>>([])
  const bars = useRef<Array<THREE.Mesh | null>>([])
  const zones = usePlat((s) => s.cfg.zones)
  useFrame(() => {
    const v = platView(usePlat.getState(), performance.now())
    for (let i = 0; i < MAX_SERVERS; i++) {
      const g = towers.current[i]
      const b = bars.current[i]
      if (!g || !b) continue
      // server i: zone row = i % 2 with two zones, otherwise fill the back row first
      const visible = i < v.running + v.booting
      const booting = i >= v.running
      g.visible = visible
      const serving = !booting && i < v.serving
      const l = serving ? v.serverLoad : 0
      ;(b.material as THREE.MeshBasicMaterial).color.set(booting ? '#64748b' : serving ? loadHex(l) : '#334155')
      b.scale.y = Math.max(0.05, Math.min(1, serving ? l : 0.05))
      b.position.y = 0.06 + 0.78 * b.scale.y * 0.5
      g.scale.setScalar(booting ? 0.85 : 1)
    }
  })
  const slot = (i: number): V3 => {
    const row = zones === 2 ? i % 2 : i < 6 ? 0 : 1
    const col = zones === 2 ? Math.floor(i / 2) : i % 6
    return [SLOT_X(col) + POS.servers[0] - 1.0, 0, ROW_Z(row)]
  }
  return (
    <group>
      {Array.from({ length: MAX_SERVERS }, (_, i) => (
        <group key={i} ref={(g) => void (towers.current[i] = g)} position={slot(i)}>
          <mesh position={[0, 0.45, 0]} raycast={() => null}>
            <boxGeometry args={[0.3, 0.9, 0.5]} />
            <meshStandardMaterial color="#1e293b" metalness={0.4} />
          </mesh>
          <mesh ref={(m) => void (bars.current[i] = m)} position={[0, 0.1, 0.252]} raycast={() => null}>
            <planeGeometry args={[0.08, 0.78]} />
            <meshBasicMaterial color="#22c55e" toneMapped={false} />
          </mesh>
        </group>
      ))}
      {[0, 1].map((row) => (
        <mesh key={row} position={[POS.servers[0] + 0.05, 0.004, ROW_Z(row)]} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
          <planeGeometry args={[2.7, 0.7]} />
          <meshBasicMaterial color={row === 0 ? '#1e1b4b' : '#172554'} transparent opacity={0.7} />
        </mesh>
      ))}
      {[0, 1].map((row) => (
        <mesh key={`l${row}`} position={[POS.servers[0] - 1.35, 0.25, ROW_Z(row)]} rotation={[-Math.PI / 2, 0, Math.PI / 2]} raycast={() => null}>
          <planeGeometry args={[0.6, 0.18]} />
          <meshBasicMaterial map={labelTexture(zones === 2 ? (row === 0 ? 'โซน A' : 'โซน B') : 'โซน A', { w: 256, h: 80, bg: '#1e1b4b' })} transparent toneMapped={false} />
        </mesh>
      ))}
    </group>
  )
}

function Data() {
  const db = useRef<THREE.MeshStandardMaterial>(null)
  const cache = usePlat((s) => s.cfg.cache)
  const linked = usePlat((s) => s.cfg.dbLinked)
  const backup = usePlat((s) => s.cfg.backup)
  const locked = usePlat((s) => s.cfg.dbPrivate)
  useFrame(() => {
    const v = platView(usePlat.getState(), performance.now())
    if (db.current) {
      db.current.emissive.set(!linked ? '#000' : loadHex(v.dbLoad))
      db.current.emissiveIntensity = linked ? 0.35 : 0
    }
  })
  return (
    <group>
      <mesh position={[POS.db[0], 0.5, POS.db[2]]} raycast={() => null}>
        <cylinderGeometry args={[0.45, 0.45, 1.0, 32]} />
        <meshStandardMaterial ref={db} color="#334155" metalness={0.3} />
      </mesh>
      {[0.2, 0.5, 0.8].map((y) => (
        <mesh key={y} position={[POS.db[0], y, POS.db[2]]} raycast={() => null}>
          <torusGeometry args={[0.451, 0.012, 6, 32]} />
          <meshBasicMaterial color="#94a3b8" />
        </mesh>
      ))}
      {locked && (
        <mesh position={[POS.db[0], 0.5, POS.db[2]]} raycast={() => null}>
          <cylinderGeometry args={[0.6, 0.6, 1.15, 6, 1, true]} />
          <meshBasicMaterial color="#2dd4bf" wireframe transparent opacity={0.55} toneMapped={false} />
        </mesh>
      )}
      <mesh position={POS.cache} raycast={() => null}>
        <boxGeometry args={[0.28, 0.28, 0.28]} />
        <meshStandardMaterial color={cache ? '#facc15' : '#3f3f46'} emissive={cache ? '#eab308' : '#000'} emissiveIntensity={cache ? 0.7 : 0} />
      </mesh>
      <mesh position={[POS.backup[0], 0.3, POS.backup[2]]} raycast={() => null}>
        <boxGeometry args={[0.5, 0.6, 0.45]} />
        <meshStandardMaterial color={backup ? '#0f766e' : '#27272a'} emissive={backup ? '#14b8a6' : '#000'} emissiveIntensity={backup ? 0.35 : 0} metalness={0.6} />
      </mesh>
      <mesh position={[POS.db[0], 1.3, POS.db[2]]} raycast={() => null}>
        <planeGeometry args={[0.9, 0.22]} />
        <meshBasicMaterial map={labelTexture(locked ? 'ฐานข้อมูล 🔒' : 'ฐานข้อมูล', { w: 384, h: 96, bg: locked ? '#115e59' : '#1e293b' })} transparent toneMapped={false} />
      </mesh>
    </group>
  )
}

function Cdn() {
  const on = usePlat((s) => s.cfg.cdn)
  const g = useRef<THREE.Group>(null)
  useFrame((_, dt) => {
    if (g.current && on && !prefersReducedMotion()) g.current.rotation.y += dt * 0.6
  })
  return (
    <group position={POS.cdn}>
      <group ref={g}>
        <mesh raycast={() => null}>
          <sphereGeometry args={[0.32, 24, 16]} />
          <meshStandardMaterial color={on ? '#38bdf8' : '#334155'} emissive={on ? '#0284c7' : '#000'} emissiveIntensity={on ? 0.6 : 0} wireframe={!on} />
        </mesh>
        {on &&
          [0, 1, 2, 3].map((i) => (
            <mesh key={i} position={[Math.cos((i * Math.PI) / 2) * 0.5, 0, Math.sin((i * Math.PI) / 2) * 0.5]} raycast={() => null}>
              <sphereGeometry args={[0.05, 8, 6]} />
              <meshBasicMaterial color="#e0f2fe" toneMapped={false} />
            </mesh>
          ))}
      </group>
      <mesh position={[0, 0.5, 0]} raycast={() => null}>
        <planeGeometry args={[0.9, 0.22]} />
        <meshBasicMaterial map={labelTexture(on ? 'CDN: เปิด' : 'CDN: ปิด', { w: 384, h: 96, bg: on ? '#075985' : '#334155' })} transparent toneMapped={false} />
      </mesh>
    </group>
  )
}

/* ---------------- request particles ---------------- */
function Flow() {
  const N = 60
  const ref = useRef<THREE.InstancedMesh>(null)
  useEffect(() => {
    // create the per-instance colour buffer up front so the material compiles with it
    const m = ref.current
    if (!m) return
    const white = new THREE.Color('#a5b4fc')
    for (let i = 0; i < N; i++) m.setColorAt(i, white)
    ;(m.material as THREE.Material).needsUpdate = true
  }, [])
  const path = useMemo(() => new THREE.CatmullRomCurve3([new THREE.Vector3(...POS.users), new THREE.Vector3(POS.dns[0], 1.2, 0.3), new THREE.Vector3(POS.lb[0], 1.0, 0), new THREE.Vector3(POS.servers[0], 0.9, 0), new THREE.Vector3(POS.db[0] - 0.4, 0.6, 0)]), [])
  useFrame(({ clock }) => {
    const m = ref.current
    if (!m) return
    const v = platView(usePlat.getState(), performance.now())
    const active = v.online ? Math.max(4, Math.round((v.rps / 3000) * N)) : 0
    const o = new THREE.Object3D()
    const col = new THREE.Color()
    for (let i = 0; i < N; i++) {
      const u = (clock.elapsedTime * 0.18 + i / N) % 1
      const failed = v.errors > 0 && (i * 7919) % 100 < v.errors * 100 && u > 0.55
      const p = path.getPointAt(u)
      o.position.set(p.x, p.y - (failed ? (u - 0.55) * 1.8 : 0), p.z + Math.sin(i * 1.7) * 0.25)
      o.scale.setScalar(i < active ? 1 : 0.0001)
      o.updateMatrix()
      m.setMatrixAt(i, o.matrix)
      m.setColorAt(i, col.set(failed ? '#ef4444' : PAL[useLab.getState().theme === 'light' ? 'light' : 'dark'].flow))
    }
    m.instanceMatrix.needsUpdate = true
    if (m.instanceColor) m.instanceColor.needsUpdate = true
  })
  if (prefersReducedMotion()) return null
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, N]} raycast={() => null}>
      <sphereGeometry args={[0.035, 8, 6]} />
      <meshBasicMaterial toneMapped={false} />
    </instancedMesh>
  )
}

/* ---------------- tap targets, arrows ---------------- */
function Targets() {
  const sel = usePlat((s) => s.selection)
  const big = coarse()
  const R: Partial<Record<DeviceId, number>> = { users: 0.6, servers: 1.0, lb: 0.6, db: 0.5, monitor: 0.9 }
  return (
    <group>
      {(Object.keys(POS) as DeviceId[]).map((d) => (
        <group key={d} position={POS[d]}>
          <mesh
            onClick={(e) => {
              if (e.delta > 8) return
              e.stopPropagation()
              usePlat.getState().select(d)
            }}
          >
            <sphereGeometry args={[(R[d] ?? 0.3) * (big ? 1.2 : 1), 12, 10]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          </mesh>
          {sel === d && (
            <Html position={[0, (R[d] ?? 0.3) + 0.15, 0]} center zIndexRange={[9, 0]} style={{ pointerEvents: 'none' }}>
              <div className="whitespace-nowrap rounded-md border border-indigo-300/70 bg-slate-950/85 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-100">{DEVICE_INFO[d].nameTh}</div>
            </Html>
          )}
        </group>
      ))}
    </group>
  )
}

function GuideBeacon() {
  const g = usePlatGuideView((s) => s.g)
  const d = g?.current?.device
  if (!d) return null
  const p = POS[d]
  const lift: Partial<Record<DeviceId, number>> = { servers: 0.1, db: 0.65, lb: 0.75, dns: 0.25, cdn: 0.45, users: 1.1, backup: 0.4, monitor: 0.95, cache: 0.25 }
  return <Beacon pos={[p[0], p[1] + (lift[d] ?? 0.3), p[2] + (d === 'monitor' ? 0.2 : 0)]} scale={1.3} />
}

/* ---------------- monitoring screen ---------------- */
function Screen() {
  const { tex, draw } = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 1024
    c.height = 512
    const g = c.getContext('2d')!
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    const draw = () => {
      const s = usePlat.getState()
      const v = platView(s, performance.now())
      g.fillStyle = '#0b1026'
      g.fillRect(0, 0, c.width, c.height)
      g.textAlign = 'left'
      g.fillStyle = '#c7d2fe'
      g.font = `800 36px ${FONT}`
      g.fillText(`NOVA Friends · ${v.label}`, 28, 50)
      const tile = (x: number, y: number, k: string, val: string, col: string) => {
        g.fillStyle = '#141a3a'
        g.fillRect(x, y, 228, 110)
        g.fillStyle = '#94a3b8'
        g.font = `600 24px ${FONT}`
        g.fillText(k, x + 14, y + 34)
        g.fillStyle = col
        g.font = `800 40px ${FONT}`
        g.fillText(val, x + 14, y + 88)
      }
      tile(28, 74, 'คนเข้า/วินาที', `${Math.round(v.rps).toLocaleString()}`, '#e0e7ff')
      tile(270, 74, 'เครื่องที่ทำงาน', `${v.running}${v.booting ? ` (+${v.booting})` : ''}`, '#e0e7ff')
      tile(512, 74, 'ภาระเซิร์ฟเวอร์', v.online ? `${Math.round(Math.min(9.99, v.serverLoad) * 100)}%` : '—', loadHex(v.serverLoad))
      tile(754, 74, 'ภาระฐานข้อมูล', v.online ? `${Math.round(v.dbLoad * 100)}%` : '—', loadHex(v.dbLoad))
      tile(28, 196, 'ความเร็วตอบ', v.online ? `${v.latencyMs} ms` : '—', v.latencyMs > 800 ? '#ef4444' : '#86efac')
      tile(270, 196, 'คำขอล้มเหลว', `${Math.round(v.errors * 100)}%`, v.errors > 0.01 ? '#ef4444' : '#86efac')
      const r = s.testResults
      tile(512, 196, 'ค่าคลาวด์ทั้งวัน', r ? `${r.cost.toLocaleString()} ฿` : '—', r && r.cost > BUDGET ? '#ef4444' : '#86efac')
      tile(754, 196, 'ผลจำลองวันเด็ก', r ? `${r.score}/${r.total}` : '—', r && r.score === r.total ? '#86efac' : '#fbbf24')
      // day chart: traffic (indigo) and errors (red)
      if (r) {
        const x0 = 28
        const y0 = 490
        const w = 968
        const h = 150
        g.strokeStyle = '#334155'
        g.strokeRect(x0, y0 - h, w, h)
        g.beginPath()
        r.pts.forEach((p, i) => {
          const x = x0 + (i / (r.pts.length - 1)) * w
          const y = y0 - (p.rps / 3000) * h
          if (i) g.lineTo(x, y)
          else g.moveTo(x, y)
        })
        g.strokeStyle = '#818cf8'
        g.lineWidth = 3
        g.stroke()
        r.pts.forEach((p, i) => {
          if (p.errors <= 0.01) return
          const x = x0 + (i / (r.pts.length - 1)) * w
          g.fillStyle = '#ef4444'
          g.fillRect(x - 3, y0 - p.errors * h, 6, p.errors * h)
        })
        if (v.replay !== null) {
          g.fillStyle = '#fde047'
          g.fillRect(x0 + v.replay * w - 2, y0 - h, 4, h)
        }
        g.fillStyle = '#94a3b8'
        g.font = `500 20px ${FONT}`
        g.fillText('09:00', x0, y0 + 0)
        g.fillText('เส้นม่วง = คนเข้า · แท่งแดง = ล้มเหลว', x0 + 300, y0 - h - 8)
        g.fillText('21:00', x0 + w - 60, y0)
      } else if (!v.online) {
        g.fillStyle = '#ef4444'
        g.font = `700 30px ${FONT}`
        g.fillText(`แอปยังใช้ไม่ได้: ${v.offline ?? ''}`, 28, 380)
      }
      t.needsUpdate = true
    }
    return { tex: t, draw }
  }, [])
  const acc = useRef(1)
  useFrame((_, dt) => {
    acc.current += dt
    if (acc.current < 0.15) return
    acc.current = 0
    draw()
  })
  return (
    <group position={POS.monitor}>
      <mesh position={[0, 0, -0.05]}>
        <boxGeometry args={[3.9, 1.98, 0.08]} />
        <meshStandardMaterial color="#020617" />
      </mesh>
      <mesh>
        <planeGeometry args={[3.76, 1.88]} />
        <meshBasicMaterial map={tex} toneMapped={false} />
      </mesh>
    </group>
  )
}

/* ---------------- scene ---------------- */
function Content({ quality }: { quality: 'low' | 'mid' | 'high' }) {
  const p = usePal()
  return (
    <>
      <color attach="background" args={[p.bg]} />
      <fog attach="fog" args={[p.bg, 12, 28]} />
      <hemisphereLight args={[p.sky, p.ground, p.hemi]} />
      <ambientLight intensity={p.amb} />
      <directionalLight position={[2, 6, 5]} intensity={1.4} />
      <Room />
      <Users />
      <Dns />
      <Shield />
      <Gate />
      <Servers />
      <Data />
      <Cdn />
      <Flow />
      <Screen />
      <Targets />
      <GuideBeacon />
      <CameraRig />
      {quality !== 'low' && (
        <EffectComposer multisampling={0}>
          <Bloom mipmapBlur intensity={quality === 'high' ? 0.9 : 0.6} luminanceThreshold={bloomThreshold(p === PAL.light, 0.6)} luminanceSmoothing={0.25} />
        </EffectComposer>
      )}
    </>
  )
}

export default function PlatScene({ onReady }: { onReady?: () => void }) {
  const quality = useLab((s) => s.quality)
  const autoQuality = useLab((s) => s.autoQuality)
  const setAutoQuality = useLab((s) => s.setAutoQuality)
  const q = quality === 'auto' ? autoQuality : quality
  return (
    <Canvas
      dpr={q === 'low' ? [1, 1] : q === 'mid' ? [1, 1.5] : [1, 2]}
      camera={{ position: PLAT_CAMERAS.overview.pos, fov: 45, near: 0.05, far: 60 }}
      gl={{ antialias: q !== 'low', powerPreference: 'high-performance' }}
      onCreated={() => onReady?.()}
      onPointerMissed={() => usePlat.getState().select(null)}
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
