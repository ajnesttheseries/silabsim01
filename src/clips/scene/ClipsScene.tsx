/**
 * Digital Platform stage 2 scene: the NOVA Clips control room. Viewing events flow from
 * phones into the analytics store, the recommendation AI turns them into each user's feed,
 * and every upload passes the moderation gate (AI + a human reviewer) first.
 */
import { CameraControls, Html, PerformanceMonitor } from '@react-three/drei'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Bloom, EffectComposer } from '@react-three/postprocessing'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { Beacon } from '../../scene/GuideMarkers'
import { prefersReducedMotion } from '../../scene/interact'
import { bloomThreshold, SceneEnv, SignPlaque, surface, useLightScene } from '../../scene/sceneTheme'
import { canvasTexture, FONT, labelTexture } from '../../scene/textures'
import { useLab } from '../../store/lab'
import { drawDashboard, drawFeed } from '../draw'
import { evaluate } from '../engine/clips'
import { DEVICE_INFO, type DeviceId } from '../engine/missions'
import { useClips } from '../store'
import { useClipsGuideView } from '../ui/guide'
import { clipsView } from '../view'
import { CLIPS_CAMERAS, type V3 } from './cameras'

const POS: Record<DeviceId, V3> = {
  users: [-3.3, 1.1, 0.3],
  data: [-1.6, 0.6, -0.9],
  dashboard: [-1.5, 2.35, -2.35],
  ai: [0.3, 1.3, -0.5],
  feed: [1.9, 1.9, 0.6],
  moderation: [3.3, 1.1, -0.8],
  reviewer: [4.1, 0.9, 0.4],
}
const coarse = () => typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)').matches
const now = () => performance.now()

/* ---------------- camera ---------------- */
function CameraRig() {
  const ref = useRef<CameraControls>(null)
  const camera = useClips((s) => s.camera)
  const aspect = useThree((s) => Math.round((s.size.width / Math.max(1, s.size.height)) * 10) / 10)
  useEffect(() => {
    ref.current?.setBoundary(new THREE.Box3(new THREE.Vector3(-6, 0.2, -2.3), new THREE.Vector3(7, 7, 16)))
  }, [])
  useEffect(() => {
    const c = ref.current
    if (!c) return
    const p = CLIPS_CAMERAS[camera.preset]
    const k = Math.min(2.4, Math.max(1, 1.45 / Math.max(0.3, aspect)))
    const pos = p.pos.map((v, i) => p.target[i] + (v - p.target[i]) * k) as V3
    void c.setLookAt(...pos, ...p.target, !prefersReducedMotion())
  }, [camera, aspect])
  return <CameraControls ref={ref} makeDefault minDistance={0.8} maxDistance={18} maxPolarAngle={Math.PI / 2 - 0.05} smoothTime={0.35} />
}

/* ---------------- room ---------------- */
function Room() {
  const light = useLightScene()
  const sign = useMemo(
    () =>
      canvasTexture('clips-sign', 2048, 260, (g, w, h) => {
        g.textAlign = 'center'
        g.textBaseline = 'middle'
        g.shadowColor = '#818cf8'
        g.shadowBlur = 30
        g.fillStyle = '#e0e7ff'
        g.font = `800 112px ${FONT}`
        g.fillText('NOVA Clips — Platform AI', w / 2, h * 0.42)
        g.shadowBlur = 10
        g.font = `600 52px ${FONT}`
        g.fillStyle = '#c7d2fe'
        g.fillText('ห้องควบคุมแอปคลิปสั้น · ข้อมูลและ AI', w / 2, h * 0.84)
      }),
    [],
  )
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0.3, 0, 0.8]}>
        <planeGeometry args={[14, 8]} />
        <meshStandardMaterial color={surface(light, '#0b0f24', '#e3e6f0')} roughness={0.9} />
      </mesh>
      <gridHelper args={[14, 28, light ? '#a5b4fc' : '#1e2a5a', light ? '#cbd5e1' : '#161d3d']} position={[0.3, 0.003, 0.8]} />
      <mesh position={[0.3, 2.2, -2.42]}>
        <planeGeometry args={[14, 4.4]} />
        <meshStandardMaterial color={surface(light, '#10153a', '#f3f4fa')} />
      </mesh>
      <SignPlaque position={[0.8, 3.85, -2.405]} size={[5.2, 0.66]} />
      <mesh position={[0.8, 3.85, -2.39]}>
        <planeGeometry args={[5.2, 0.66]} />
        <meshBasicMaterial map={sign} transparent toneMapped={false} />
      </mesh>
    </group>
  )
}

/* ---------------- parts ---------------- */
function Users() {
  const ref = useRef<THREE.InstancedMesh>(null)
  const N = 30
  const spots = useMemo(() => Array.from({ length: N }, (_, i) => [POS.users[0] + ((i * 37) % 9) * 0.12 - 0.5, 0.4 + ((i * 53) % 11) * 0.13, ((i * 29) % 7) * 0.2 - 0.6] as V3), [])
  useFrame(({ clock }) => {
    const m = ref.current
    if (!m) return
    const o = new THREE.Object3D()
    spots.forEach((p, i) => {
      o.position.set(p[0], p[1] + Math.sin(clock.elapsedTime * 2 + i) * 0.04, p[2])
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
      <mesh position={[POS.users[0], 2.15, 0]} raycast={() => null}>
        <planeGeometry args={[1.2, 0.28]} />
        <meshBasicMaterial map={labelTexture('ผู้ใช้ทั่วประเทศ 📱', { w: 512, h: 120, bg: '#312e81' })} transparent toneMapped={false} />
      </mesh>
    </group>
  )
}

function DataStore() {
  const events = useClips((s) => s.cfg.events)
  const anon = useClips((s) => s.cfg.anonymize)
  return (
    <group position={POS.data}>
      <mesh position={[0, 0, 0]}>
        <cylinderGeometry args={[0.45, 0.45, 1.1, 32]} />
        <meshStandardMaterial color={events ? '#4338ca' : '#334155'} emissive={events ? '#6366f1' : '#000'} emissiveIntensity={events ? 0.4 : 0} metalness={0.3} />
      </mesh>
      {[-0.3, 0, 0.3].map((y) => (
        <mesh key={y} position={[0, y, 0]}>
          <torusGeometry args={[0.452, 0.012, 6, 32]} />
          <meshBasicMaterial color="#a5b4fc" />
        </mesh>
      ))}
      <mesh position={[0, 0.8, 0]}>
        <planeGeometry args={[1.0, 0.2]} />
        <meshBasicMaterial map={labelTexture(events ? (anon ? 'ข้อมูลการดู 🕶️' : 'ข้อมูลการดู (มีชื่อ!)') : 'ยังไม่เก็บข้อมูล', { w: 512, h: 100, bg: events ? (anon ? '#3730a3' : '#9a3412') : '#334155' })} transparent toneMapped={false} />
      </mesh>
    </group>
  )
}

function Dashboard() {
  const { tex, draw } = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 720
    c.height = 300
    const g = c.getContext('2d')!
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    const draw = () => {
      const s = useClips.getState()
      drawDashboard(g, 720, 300, s.cfg, evaluate(s.cfg).minutes)
      t.needsUpdate = true
    }
    draw()
    return { tex: t, draw }
  }, [])
  const acc = useRef(0)
  useFrame((_, dt) => {
    acc.current += dt
    if (acc.current < 0.4) return
    acc.current = 0
    draw()
  })
  return (
    <group position={POS.dashboard}>
      <mesh position={[0, 0, -0.03]}>
        <boxGeometry args={[2.5, 1.06, 0.05]} />
        <meshStandardMaterial color="#020617" />
      </mesh>
      <mesh>
        <planeGeometry args={[2.4, 1.0]} />
        <meshBasicMaterial map={tex} toneMapped={false} />
      </mesh>
    </group>
  )
}

/** The recommendation AI: a glowing brain that spins up when it has data to learn from. */
function Brain() {
  const shell = useRef<THREE.Mesh>(null)
  const core = useRef<THREE.MeshStandardMaterial>(null)
  useFrame(({ clock }, dt) => {
    const s = useClips.getState()
    const on = s.cfg.recommender === 'personal' && s.cfg.events
    if (shell.current && !prefersReducedMotion()) shell.current.rotation.y += dt * (on ? 0.8 : 0.15)
    if (core.current) core.current.emissiveIntensity = on ? 1.2 + Math.sin(clock.elapsedTime * 3) * 0.4 : 0.2
  })
  return (
    <group position={POS.ai}>
      <mesh ref={shell}>
        <icosahedronGeometry args={[0.45, 1]} />
        <meshBasicMaterial color="#818cf8" wireframe transparent opacity={0.6} toneMapped={false} />
      </mesh>
      <mesh>
        <sphereGeometry args={[0.24, 24, 18]} />
        <meshStandardMaterial ref={core} color="#c7d2fe" emissive="#818cf8" emissiveIntensity={0.2} />
      </mesh>
      <mesh position={[0, -0.75, 0]}>
        <cylinderGeometry args={[0.35, 0.42, 0.5, 24]} />
        <meshStandardMaterial color="#1e1b4b" metalness={0.5} />
      </mesh>
      <mesh position={[0, 0.7, 0]}>
        <planeGeometry args={[1.0, 0.2]} />
        <meshBasicMaterial map={labelTexture('AI แนะนำคลิป', { w: 512, h: 100, bg: '#3730a3' })} transparent toneMapped={false} />
      </mesh>
    </group>
  )
}

function Moderation() {
  const mod = useClips((s) => s.cfg.moderation)
  const human = useClips((s) => s.cfg.humanReview)
  return (
    <group>
      <group position={POS.moderation}>
        {[-0.45, 0.45].map((x) => (
          <mesh key={x} position={[x, -0.25, 0]}>
            <boxGeometry args={[0.1, 1.5, 0.1]} />
            <meshStandardMaterial color={mod ? '#22c55e' : '#334155'} emissive={mod ? '#16a34a' : '#000'} emissiveIntensity={mod ? 0.6 : 0} />
          </mesh>
        ))}
        <mesh position={[0, 0.55, 0]}>
          <boxGeometry args={[1.0, 0.1, 0.1]} />
          <meshStandardMaterial color={mod ? '#22c55e' : '#334155'} emissive={mod ? '#16a34a' : '#000'} emissiveIntensity={mod ? 0.6 : 0} />
        </mesh>
        {mod && (
          <mesh position={[0, -0.2, 0]}>
            <planeGeometry args={[0.8, 1.3]} />
            <meshBasicMaterial color="#22c55e" transparent opacity={0.12} side={THREE.DoubleSide} toneMapped={false} />
          </mesh>
        )}
        <mesh position={[0, 0.85, 0]}>
          <planeGeometry args={[1.2, 0.2]} />
          <meshBasicMaterial map={labelTexture(mod ? 'AI ตรวจคลิป ✓' : 'ไม่มีการตรวจคลิป', { w: 512, h: 100, bg: mod ? '#166534' : '#9a3412' })} transparent toneMapped={false} />
        </mesh>
      </group>
      {/* the human reviewer at a desk */}
      <group position={[POS.reviewer[0], 0, POS.reviewer[2]]}>
        <mesh position={[0, 0.72, 0]}>
          <boxGeometry args={[0.8, 0.05, 0.5]} />
          <meshStandardMaterial color="#475569" />
        </mesh>
        {human && (
          <group position={[0, 0, 0.45]}>
            <mesh position={[0, 0.65, 0]}>
              <capsuleGeometry args={[0.16, 0.5, 4, 12]} />
              <meshStandardMaterial color="#0ea5e9" />
            </mesh>
            <mesh position={[0, 1.18, 0]}>
              <sphereGeometry args={[0.13, 18, 14]} />
              <meshStandardMaterial color="#f5d0b0" />
            </mesh>
          </group>
        )}
        <mesh position={[0, 1.5, 0]}>
          <planeGeometry args={[0.9, 0.18]} />
          <meshBasicMaterial map={labelTexture(human ? 'ทีมคนตรวจ 🧑‍💼' : 'ไม่มีคนตรวจ', { w: 512, h: 100, bg: human ? '#0c4a6e' : '#334155' })} transparent toneMapped={false} />
        </mesh>
      </group>
    </group>
  )
}

/** The feed one user sees, as a floating phone hologram. */
function FeedPhone() {
  const { tex, draw } = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 300
    c.height = 520
    const g = c.getContext('2d')!
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    const draw = () => {
      drawFeed(g, 300, 520, clipsView(useClips.getState(), now()), now())
      t.needsUpdate = true
    }
    draw()
    return { tex: t, draw }
  }, [])
  const acc = useRef(0)
  const grp = useRef<THREE.Group>(null)
  useFrame(({ clock }, dt) => {
    if (grp.current && !prefersReducedMotion()) grp.current.position.y = POS.feed[1] + Math.sin(clock.elapsedTime * 1.2) * 0.03
    acc.current += dt
    if (acc.current < 0.1) return
    acc.current = 0
    draw()
  })
  return (
    <group ref={grp} position={POS.feed}>
      <mesh position={[0, 0, -0.02]}>
        <boxGeometry args={[0.82, 1.4, 0.03]} />
        <meshStandardMaterial color="#020617" />
      </mesh>
      <mesh>
        <planeGeometry args={[0.76, 1.32]} />
        <meshBasicMaterial map={tex} toneMapped={false} />
      </mesh>
    </group>
  )
}

/** Data and clips moving between the parts. */
function Flows() {
  const ref = useRef<THREE.InstancedMesh>(null)
  const N = 48
  const col = useMemo(() => new THREE.Color(), [])
  const paths = useMemo(
    () => [
      new THREE.CatmullRomCurve3([new THREE.Vector3(...POS.users), new THREE.Vector3(-2.4, 1.2, -0.4), new THREE.Vector3(POS.data[0], 1.0, POS.data[2])]),
      new THREE.CatmullRomCurve3([new THREE.Vector3(POS.data[0], 1.0, POS.data[2]), new THREE.Vector3(-0.6, 1.5, -0.8), new THREE.Vector3(...POS.ai)]),
      new THREE.CatmullRomCurve3([new THREE.Vector3(...POS.ai), new THREE.Vector3(1.1, 1.9, 0.2), new THREE.Vector3(...POS.feed)]),
      new THREE.CatmullRomCurve3([new THREE.Vector3(5.2, 1.2, -0.8), new THREE.Vector3(...POS.moderation), new THREE.Vector3(2.4, 1.4, 0.1), new THREE.Vector3(...POS.feed)]),
    ],
    [],
  )
  useEffect(() => {
    const m = ref.current
    if (!m) return
    for (let i = 0; i < N; i++) m.setColorAt(i, col.set('#a5b4fc'))
    ;(m.material as THREE.Material).needsUpdate = true
  }, [col])
  useFrame(({ clock }) => {
    const m = ref.current
    if (!m) return
    const s = useClips.getState()
    const c = s.cfg
    const active = [c.events, c.events && c.recommender === 'personal', true, true]
    const colors = ['#22d3ee', '#818cf8', '#f472b6', '#facc15']
    const o = new THREE.Object3D()
    for (let i = 0; i < N; i++) {
      const p = i % 4
      const u = (clock.elapsedTime * 0.2 + Math.floor(i / 4) / (N / 4)) % 1
      const pt = paths[p].getPointAt(u)
      // uploads: a harmful clip (red) is stopped at the gate when moderation is on
      const harmful = p === 3 && i % 3 === 0
      const stopped = harmful && c.moderation && u > 0.33
      o.position.copy(stopped ? paths[3].getPointAt(0.33) : pt)
      o.scale.setScalar(active[p] && !prefersReducedMotion() ? (stopped ? 0.0001 : 1) : 0.0001)
      o.updateMatrix()
      m.setMatrixAt(i, o.matrix)
      m.setColorAt(i, col.set(harmful ? '#ef4444' : colors[p]))
    }
    m.instanceMatrix.needsUpdate = true
    if (m.instanceColor) m.instanceColor.needsUpdate = true
  })
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, N]} raycast={() => null}>
      <sphereGeometry args={[0.04, 8, 6]} />
      <meshBasicMaterial toneMapped={false} />
    </instancedMesh>
  )
}

/* ---------------- tap targets, arrows ---------------- */
function Targets() {
  const sel = useClips((s) => s.selection)
  const big = coarse()
  const R: Partial<Record<DeviceId, number>> = { users: 0.6, data: 0.55, dashboard: 0.7, ai: 0.5, feed: 0.6, moderation: 0.6, reviewer: 0.45 }
  return (
    <group>
      {(Object.keys(POS) as DeviceId[]).map((d) => (
        <group key={d} position={POS[d]}>
          <mesh
            onClick={(e) => {
              if (e.delta > 8) return
              e.stopPropagation()
              useClips.getState().select(d)
            }}
          >
            <sphereGeometry args={[(R[d] ?? 0.3) * (big ? 1.2 : 1), 12, 10]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          </mesh>
          {sel === d && (
            <Html position={[0, (R[d] ?? 0.3) + 0.12, 0]} center zIndexRange={[9, 0]} style={{ pointerEvents: 'none' }}>
              <div className="whitespace-nowrap rounded-md border border-indigo-300/70 bg-slate-950/85 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-100">{DEVICE_INFO[d].nameTh}</div>
            </Html>
          )}
        </group>
      ))}
    </group>
  )
}

function GuideBeacon() {
  const g = useClipsGuideView((s) => s.g)
  const d = g?.current?.device
  if (!d) return null
  const p = POS[d]
  const lift: Partial<Record<DeviceId, number>> = { users: 1.2, data: 1.05, dashboard: 0.7, ai: 0.95, feed: 0.85, moderation: 1.1, reviewer: 0.85 }
  return <Beacon pos={[p[0], p[1] + (lift[d] ?? 0.4), p[2] + 0.05]} scale={1.0} />
}

/* ---------------- scene ---------------- */
function Content({ quality }: { quality: 'low' | 'mid' | 'high' }) {
  const light = useLightScene()
  return (
    <>
      <SceneEnv bg="#070a18" fog={[12, 30]} sky="#e0e7ff" ground="#111633" hemi={1.1} amb={0.45} />
      <directionalLight position={[2, 6, 5]} intensity={1.3} />
      <Room />
      <Users />
      <DataStore />
      <Dashboard />
      <Brain />
      <Moderation />
      <FeedPhone />
      <Flows />
      <Targets />
      <GuideBeacon />
      <CameraRig />
      {quality !== 'low' && (
        <EffectComposer multisampling={0}>
          <Bloom mipmapBlur intensity={quality === 'high' ? 0.9 : 0.6} luminanceThreshold={bloomThreshold(light, 0.6)} luminanceSmoothing={0.25} />
        </EffectComposer>
      )}
    </>
  )
}

export default function ClipsScene({ onReady }: { onReady?: () => void }) {
  const quality = useLab((s) => s.quality)
  const autoQuality = useLab((s) => s.autoQuality)
  const setAutoQuality = useLab((s) => s.setAutoQuality)
  const q = quality === 'auto' ? autoQuality : quality
  return (
    <Canvas
      dpr={q === 'low' ? [1, 1] : q === 'mid' ? [1, 1.5] : [1, 2]}
      camera={{ position: CLIPS_CAMERAS.overview.pos, fov: 45, near: 0.05, far: 60 }}
      gl={{ antialias: q !== 'low', powerPreference: 'high-performance' }}
      onCreated={() => onReady?.()}
      onPointerMissed={() => useClips.getState().select(null)}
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
