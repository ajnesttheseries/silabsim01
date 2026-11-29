/**
 * System Integrator stage 2 scene: an AI photo-sticker booth in a mall. Customers step in,
 * the AI finds faces and smiles, the flash fires, the printer and QR deliver the photo.
 */
import { CameraControls, Html, PerformanceMonitor } from '@react-three/drei'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Bloom, EffectComposer } from '@react-three/postprocessing'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { Beacon } from '../../scene/GuideMarkers'
import { prefersReducedMotion } from '../../scene/interact'
import { bloomThreshold, SceneEnv, SignPlaque, surface, useLightScene } from '../../scene/sceneTheme'
import { canvasTexture, FONT, labelTexture } from '../../scene/textures'
import { useLab } from '../../store/lab'
import { drawAiView } from '../aiview'
import { DEVICE_INFO, type DeviceId } from '../engine/missions'
import { useBooth } from '../store'
import { useBoothGuideView } from '../ui/guide'
import { boothView } from '../view'
import { BOOTH_CAMERAS, type V3 } from './cameras'

const POS: Record<DeviceId, V3> = {
  camera: [0, 1.95, -1.5],
  aibox: [0.65, 2.42, -1.1],
  flash: [-0.42, 1.95, -1.5],
  screen: [0, 1.45, -1.52],
  printer: [1.12, 0.95, -0.3],
  payment: [-1.55, 1.15, 0.45],
  cloud: [1.9, 2.9, -1.4],
  aiview: [2.65, 1.7, 0.2],
}
const SHIRTS = ['#f472b6', '#60a5fa', '#facc15', '#34d399']
const coarse = () => typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)').matches
const now = () => performance.now()
const view = () => boothView(useBooth.getState(), now())

/* ---------------- camera ---------------- */
function CameraRig() {
  const ref = useRef<CameraControls>(null)
  const camera = useBooth((s) => s.camera)
  const aspect = useThree((s) => Math.round((s.size.width / Math.max(1, s.size.height)) * 10) / 10)
  useEffect(() => {
    ref.current?.setBoundary(new THREE.Box3(new THREE.Vector3(-5, 0.2, -2.3), new THREE.Vector3(6, 7, 16)))
  }, [])
  useEffect(() => {
    const c = ref.current
    if (!c) return
    const p = BOOTH_CAMERAS[camera.preset]
    const k = Math.min(2.4, Math.max(1, 1.45 / Math.max(0.3, aspect)))
    const pos = p.pos.map((v, i) => p.target[i] + (v - p.target[i]) * k) as V3
    void c.setLookAt(...pos, ...p.target, !prefersReducedMotion())
  }, [camera, aspect])
  return <CameraControls ref={ref} makeDefault minDistance={0.8} maxDistance={18} maxPolarAngle={Math.PI / 2 - 0.05} smoothTime={0.35} />
}

/* ---------------- mall and booth ---------------- */
function Mall() {
  const light = useLightScene()
  const sign = useMemo(
    () =>
      canvasTexture('booth-sign', 2048, 260, (g, w, h) => {
        g.textAlign = 'center'
        g.textBaseline = 'middle'
        g.shadowColor = '#fbbf24'
        g.shadowBlur = 30
        g.fillStyle = '#fef3c7'
        g.font = `800 112px ${FONT}`
        g.fillText('AI Photo Booth — Integration', w / 2, h * 0.42)
        g.shadowBlur = 10
        g.font = `600 52px ${FONT}`
        g.fillStyle = '#fde68a'
        g.fillText('ตู้ถ่ายรูปสติกเกอร์อัจฉริยะในห้าง', w / 2, h * 0.84)
      }),
    [],
  )
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0.8]}>
        <planeGeometry args={[12, 8]} />
        <meshStandardMaterial color={surface(light, '#16121f', '#ece7e0')} roughness={0.5} metalness={0.1} />
      </mesh>
      <mesh position={[0, 2.2, -2.4]}>
        <planeGeometry args={[12, 4.4]} />
        <meshStandardMaterial color={surface(light, '#1c1626', '#f7f3ee')} />
      </mesh>
      {/* shop fronts glowing behind */}
      {[-3.6, 3.4].map((x, i) => (
        <mesh key={x} position={[x, 1.6, -2.38]}>
          <planeGeometry args={[2.0, 2.2]} />
          <meshBasicMaterial color={i ? '#7dd3fc' : '#fda4af'} transparent opacity={light ? 0.5 : 0.25} toneMapped={false} />
        </mesh>
      ))}
      <SignPlaque position={[0.3, 3.75, -2.385]} size={[5.2, 0.66]} />
      <mesh position={[0.3, 3.75, -2.37]}>
        <planeGeometry args={[5.2, 0.66]} />
        <meshBasicMaterial map={sign} transparent toneMapped={false} />
      </mesh>
    </group>
  )
}

function Booth() {
  const light = useLightScene()
  const shell = light ? '#f5d0fe' : '#4c1d95'
  return (
    <group>
      {/* back, sides and roof of the booth */}
      <mesh position={[0, 1.2, -1.6]}>
        <boxGeometry args={[2.0, 2.4, 0.08]} />
        <meshStandardMaterial color={shell} />
      </mesh>
      {[-1.0, 1.0].map((x) => (
        <mesh key={x} position={[x, 1.2, -0.8]}>
          <boxGeometry args={[0.08, 2.4, 1.6]} />
          <meshStandardMaterial color={shell} />
        </mesh>
      ))}
      <mesh position={[0, 2.42, -0.8]}>
        <boxGeometry args={[2.08, 0.08, 1.68]} />
        <meshStandardMaterial color={light ? '#e9d5ff' : '#3b0764'} />
      </mesh>
      {/* curtain pulled to one side */}
      <mesh position={[-0.75, 1.25, 0.02]}>
        <boxGeometry args={[0.5, 2.3, 0.05]} />
        <meshStandardMaterial color="#db2777" />
      </mesh>
      {/* neon trim */}
      <mesh position={[0, 2.47, 0.02]}>
        <boxGeometry args={[2.1, 0.04, 0.04]} />
        <meshBasicMaterial color="#fbbf24" toneMapped={false} />
      </mesh>
    </group>
  )
}

/** The booth's own screen: the live camera image with the AI overlay. */
function BoothScreen({ pos, size, rot = 0 }: { pos: V3; size: [number, number]; rot?: number }) {
  const { tex, draw } = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 640
    c.height = 400
    const g = c.getContext('2d')!
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    const draw = () => {
      const s = useBooth.getState()
      drawAiView(g, 640, 400, boothView(s, now()), s.cfg, now())
      t.needsUpdate = true
    }
    draw()
    return { tex: t, draw }
  }, [])
  const acc = useRef(0)
  useFrame((_, dt) => {
    acc.current += dt
    if (acc.current < 0.1) return
    acc.current = 0
    draw()
  })
  return (
    <group position={pos} rotation={[0, rot, 0]}>
      <mesh position={[0, 0, -0.02]}>
        <boxGeometry args={[size[0] + 0.06, size[1] + 0.06, 0.03]} />
        <meshStandardMaterial color="#0f172a" />
      </mesh>
      <mesh>
        <planeGeometry args={size} />
        <meshBasicMaterial map={tex} toneMapped={false} />
      </mesh>
    </group>
  )
}

function CameraAndFlash() {
  const ring = useRef<THREE.MeshStandardMaterial>(null)
  const bulb = useRef<THREE.PointLight>(null)
  useFrame(() => {
    const v = view()
    if (ring.current) ring.current.emissiveIntensity = v.flash ? 4 : 0.4
    if (bulb.current) bulb.current.intensity = v.flash ? 14 : 0
  })
  return (
    <group>
      <group position={POS.camera}>
        <mesh>
          <boxGeometry args={[0.2, 0.12, 0.1]} />
          <meshStandardMaterial color="#0f172a" />
        </mesh>
        <mesh position={[0, 0, 0.06]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.04, 0.04, 0.04, 20]} />
          <meshStandardMaterial color="#1e293b" metalness={0.6} />
        </mesh>
      </group>
      <group position={POS.flash}>
        <mesh>
          <torusGeometry args={[0.13, 0.03, 10, 36]} />
          <meshStandardMaterial ref={ring} color="#fff7ed" emissive="#fff7ed" emissiveIntensity={0.4} />
        </mesh>
      </group>
      <pointLight ref={bulb} position={[0, 1.9, -1.2]} intensity={0} distance={4} color="#ffffff" />
    </group>
  )
}

function AiBox() {
  const led = useRef<THREE.MeshBasicMaterial>(null)
  const on = useBooth((s) => s.cfg.faceAI)
  useFrame(({ clock }) => {
    led.current?.color.set(on ? (Math.floor(clock.elapsedTime * 4) % 2 ? '#22d3ee' : '#0e7490') : '#334155')
  })
  return (
    <group position={POS.aibox}>
      <mesh>
        <boxGeometry args={[0.34, 0.1, 0.24]} />
        <meshStandardMaterial color="#111827" metalness={0.4} />
      </mesh>
      <mesh position={[0, 0, 0.121]}>
        <planeGeometry args={[0.2, 0.03]} />
        <meshBasicMaterial ref={led} color="#22d3ee" toneMapped={false} />
      </mesh>
      <mesh position={[0, 0.16, 0]}>
        <planeGeometry args={[0.5, 0.12]} />
        <meshBasicMaterial map={labelTexture(on ? 'กล่อง AI ทำงาน' : 'กล่อง AI', { w: 384, h: 96, bg: on ? '#155e75' : '#334155' })} transparent toneMapped={false} />
      </mesh>
    </group>
  )
}

function Printer() {
  const slip = useRef<THREE.Mesh>(null)
  useFrame(() => {
    const v = view()
    if (slip.current) slip.current.scale.y = v.replay && v.t > 0.82 ? Math.min(1, (v.t - 0.82) * 8) : 0.001
  })
  return (
    <group position={POS.printer}>
      <mesh>
        <boxGeometry args={[0.3, 0.5, 0.4]} />
        <meshStandardMaterial color="#e2e8f0" />
      </mesh>
      <mesh position={[0.16, -0.05, 0]}>
        <boxGeometry args={[0.02, 0.04, 0.22]} />
        <meshStandardMaterial color="#0f172a" />
      </mesh>
      <mesh ref={slip} position={[0.2, -0.15, 0]}>
        <boxGeometry args={[0.005, 0.18, 0.14]} />
        <meshBasicMaterial color="#fbcfe8" />
      </mesh>
    </group>
  )
}

function Payment() {
  const paid = useBooth((s) => s.cfg.payLink)
  return (
    <group position={POS.payment}>
      <mesh position={[0, -0.6, 0]}>
        <cylinderGeometry args={[0.03, 0.03, 1.1, 8]} />
        <meshStandardMaterial color="#334155" />
      </mesh>
      <mesh>
        <boxGeometry args={[0.32, 0.42, 0.04]} />
        <meshStandardMaterial color="#0f172a" />
      </mesh>
      <mesh position={[0, 0.02, 0.022]}>
        <planeGeometry args={[0.26, 0.3]} />
        <meshBasicMaterial map={labelTexture(paid ? 'QR ✓ ต่อแล้ว' : 'QR จ่ายเงิน', { w: 256, h: 300, bg: paid ? '#166534' : '#334155' })} toneMapped={false} />
      </mesh>
    </group>
  )
}

function Cloud() {
  const del = useBooth((s) => s.cfg.autoDelete)
  return (
    <group position={POS.cloud}>
      {[
        [0, 0, 0, 0.22],
        [0.22, -0.04, 0, 0.17],
        [-0.22, -0.05, 0, 0.16],
      ].map(([x, y, z, r], i) => (
        <mesh key={i} position={[x, y, z]}>
          <sphereGeometry args={[r, 16, 12]} />
          <meshStandardMaterial color="#e0f2fe" emissive="#7dd3fc" emissiveIntensity={0.3} />
        </mesh>
      ))}
      <mesh position={[0, -0.32, 0.1]}>
        <planeGeometry args={[0.8, 0.14]} />
        <meshBasicMaterial map={labelTexture(del ? 'รูปลบเองใน 24 ชม. ✓' : 'รูปเก็บไว้ตลอดไป ⚠️', { w: 512, h: 96, bg: del ? '#166534' : '#9a3412' })} transparent toneMapped={false} />
      </mesh>
    </group>
  )
}

/** The customers of this turn, standing in the booth. */
function Customers() {
  const [state, setState] = useState({ n: 3, hidden: false, key: 'preview' })
  const last = useRef('')
  useFrame(() => {
    const v = view()
    const key = `${v.customer.id}`
    if (key !== last.current) {
      last.current = key
      setState({ n: v.customer.people, hidden: !!v.customer.hidden, key })
    }
  })
  const gap = 0.42
  return (
    <group position={[0, 0, -0.55]}>
      {Array.from({ length: state.n }, (_, i) => {
        const x = (i - (state.n - 1) / 2) * gap
        const kid = state.hidden
        const h = kid ? 1.0 : 1.55
        return (
          <group key={`${state.key}${i}`} position={[x, 0, 0]} rotation={[0, Math.PI, 0]}>
            <mesh position={[0, h * 0.36, 0]}>
              <capsuleGeometry args={[h * 0.11, h * 0.42, 4, 12]} />
              <meshStandardMaterial color={SHIRTS[i % 4]} />
            </mesh>
            <mesh position={[0, h * 0.84, 0]}>
              <sphereGeometry args={[h * 0.1, 18, 14]} />
              <meshStandardMaterial color={kid ? '#fde047' : '#f5d0b0'} />
            </mesh>
          </group>
        )
      })}
    </group>
  )
}

/** Floating hologram: the same AI view, big, outside the booth. */
function Hologram() {
  const grp = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    if (grp.current && !prefersReducedMotion()) grp.current.position.y = Math.sin(clock.elapsedTime * 1.2) * 0.03
  })
  const label = useMemo(() => labelTexture('🤖 สิ่งที่ AI เห็น', { w: 512, h: 96, bg: '#92400e' }), [])
  return (
    <group ref={grp}>
      <BoothScreen pos={POS.aiview} size={[1.6, 1.0]} rot={-0.35} />
      <mesh position={[POS.aiview[0], POS.aiview[1] + 0.62, POS.aiview[2]]} rotation={[0, -0.35, 0]}>
        <planeGeometry args={[0.8, 0.15]} />
        <meshBasicMaterial map={label} transparent toneMapped={false} />
      </mesh>
    </group>
  )
}

/* ---------------- tap targets, arrows ---------------- */
function Targets() {
  const sel = useBooth((s) => s.selection)
  const big = coarse()
  const R: Partial<Record<DeviceId, number>> = { camera: 0.15, aibox: 0.22, flash: 0.18, screen: 0.4, printer: 0.3, payment: 0.3, cloud: 0.35, aiview: 0.7 }
  return (
    <group>
      {(Object.keys(POS) as DeviceId[]).map((d) => (
        <group key={d} position={POS[d]}>
          <mesh
            onClick={(e) => {
              if (e.delta > 8) return
              e.stopPropagation()
              useBooth.getState().select(d)
            }}
          >
            <sphereGeometry args={[(R[d] ?? 0.3) * (big ? 1.25 : 1), 12, 10]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          </mesh>
          {sel === d && (
            <Html position={[0, (R[d] ?? 0.3) + 0.12, 0]} center zIndexRange={[9, 0]} style={{ pointerEvents: 'none' }}>
              <div className="whitespace-nowrap rounded-md border border-amber-300/70 bg-slate-950/85 px-1.5 py-0.5 text-[10px] font-semibold text-amber-100">{DEVICE_INFO[d].nameTh}</div>
            </Html>
          )}
        </group>
      ))}
    </group>
  )
}

function GuideBeacon() {
  const g = useBoothGuideView((s) => s.g)
  const d = g?.current?.device
  if (!d) return null
  const p = POS[d]
  const lift: Partial<Record<DeviceId, number>> = { camera: 0.2, aibox: 0.35, flash: 0.25, screen: 0.4, printer: 0.4, payment: 0.4, cloud: 0.45, aiview: 0.75 }
  return <Beacon pos={[p[0], p[1] + (lift[d] ?? 0.3), p[2] + 0.1]} scale={d === 'aiview' || d === 'screen' ? 1.0 : 0.7} />
}

/* ---------------- scene ---------------- */
function Content({ quality }: { quality: 'low' | 'mid' | 'high' }) {
  const light = useLightScene()
  return (
    <>
      <SceneEnv bg="#0c0a14" fog={[12, 28]} sky="#fef3c7" ground="#1c1626" hemi={1.0} amb={0.45} />
      <directionalLight position={[2, 6, 5]} intensity={1.1} />
      <pointLight position={[0, 2.2, -0.8]} intensity={light ? 1.5 : 3} distance={3} color="#fde68a" />
      <Mall />
      <Booth />
      <BoothScreen pos={POS.screen} size={[0.8, 0.5]} />
      <CameraAndFlash />
      <AiBox />
      <Printer />
      <Payment />
      <Cloud />
      <Customers />
      <Hologram />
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

export default function BoothScene({ onReady }: { onReady?: () => void }) {
  const quality = useLab((s) => s.quality)
  const autoQuality = useLab((s) => s.autoQuality)
  const setAutoQuality = useLab((s) => s.setAutoQuality)
  const q = quality === 'auto' ? autoQuality : quality
  return (
    <Canvas
      dpr={q === 'low' ? [1, 1] : q === 'mid' ? [1, 1.5] : [1, 2]}
      camera={{ position: BOOTH_CAMERAS.overview.pos, fov: 45, near: 0.05, far: 60 }}
      gl={{ antialias: q !== 'low', powerPreference: 'high-performance' }}
      onCreated={() => onReady?.()}
      onPointerMissed={() => useBooth.getState().select(null)}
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
