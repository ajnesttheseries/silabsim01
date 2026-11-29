/**
 * AV stage 2 scene: a streamer's room. Sensors and AI react as the afternoon turns
 * to evening; a floating hologram shows exactly what the viewers see.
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
import { DEVICE_INFO, type DeviceId } from '../engine/missions'
import { drawPreview } from '../preview'
import { useStream } from '../store'
import { useStreamGuideView } from '../ui/guide'
import { streamView } from '../view'
import { STREAM_CAMERAS, type V3 } from './cameras'

const POS: Record<DeviceId, V3> = {
  camera: [0.6, 1.05, 0.15],
  ring: [1.3, 1.2, 0.15],
  sensor: [-3.92, 1.3, -1.6],
  mic: [0.05, 1.0, 0.0],
  pc: [2.0, 0.45, 0.25],
  router: [3.5, 1.5, -2.25],
  preview: [2.75, 2.05, -0.9],
  poster: [-0.4, 1.95, -2.38],
}
const SEAT: V3 = [0.6, 0, -0.75]
const AWAY: V3 = [-1.3, 0, -1.4]
const coarse = () => typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)').matches
const now = () => performance.now()
const view = () => streamView(useStream.getState(), now())

/* ---------------- camera ---------------- */
function CameraRig() {
  const ref = useRef<CameraControls>(null)
  const camera = useStream((s) => s.camera)
  const aspect = useThree((s) => Math.round((s.size.width / Math.max(1, s.size.height)) * 10) / 10)
  useEffect(() => {
    ref.current?.setBoundary(new THREE.Box3(new THREE.Vector3(-3.9, 0.2, -2.3), new THREE.Vector3(6, 7, 16)))
  }, [])
  useEffect(() => {
    const c = ref.current
    if (!c) return
    const p = STREAM_CAMERAS[camera.preset]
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
      canvasTexture('stream-sign', 2048, 260, (g, w, h) => {
        g.textAlign = 'center'
        g.textBaseline = 'middle'
        g.shadowColor = '#e879f9'
        g.shadowBlur = 30
        g.fillStyle = '#fae8ff'
        g.font = `800 112px ${FONT}`
        g.fillText('Streamer Room — Sensing & AI', w / 2, h * 0.42)
        g.shadowBlur = 10
        g.font = `600 52px ${FONT}`
        g.fillStyle = '#f0abfc'
        g.fillText('ห้องไลฟ์อัจฉริยะ · เซนเซอร์และ AI ช่วยไลฟ์', w / 2, h * 0.84)
      }),
    [],
  )
  const poster = useMemo(
    () =>
      canvasTexture('stream-poster', 512, 360, (g, w, h) => {
        g.fillStyle = '#1d4ed8'
        g.fillRect(0, 0, w, h)
        g.fillStyle = '#fff'
        g.font = `800 46px ${FONT}`
        g.fillText('โรงเรียน', 24, 80)
        g.fillText('บ้านหนองนาค', 24, 140)
        g.font = `700 36px ${FONT}`
        g.fillText('ม.4/2 เลขที่ 12', 24, 210)
        g.fillStyle = '#facc15'
        g.fillRect(0, 250, w, h - 250)
        g.fillStyle = '#111'
        g.font = `800 44px ${FONT}`
        g.fillText('บ้านเลขที่ 99/1', 24, 320)
      }),
    [],
  )
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0.8]} receiveShadow>
        <planeGeometry args={[10, 8]} />
        <meshStandardMaterial color={surface(light, '#0f0b1f', '#e2dfea')} roughness={0.9} />
      </mesh>
      <mesh position={[0, 2, -2.42]}>
        <planeGeometry args={[10, 4]} />
        <meshStandardMaterial color={surface(light, '#160f2e', '#f4f1f8')} />
      </mesh>
      <mesh position={[-4.0, 2, 0.8]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[8, 4]} />
        <meshStandardMaterial color={surface(light, '#120c26', '#ebe7f2')} />
      </mesh>
      {/* acoustic foam panels behind the streamer */}
      {[0.9, 1.5, 2.1].map((x) =>
        [1.4, 2.0].map((y) => (
          <mesh key={`${x}${y}`} position={[x, y, -2.4]}>
            <boxGeometry args={[0.5, 0.5, 0.05]} />
            <meshStandardMaterial color={light ? '#a78bfa' : '#3b0764'} roughness={1} />
          </mesh>
        )),
      )}
      {/* neon strip */}
      <mesh position={[0, 2.9, -2.39]}>
        <boxGeometry args={[8, 0.03, 0.03]} />
        <meshBasicMaterial color="#e879f9" toneMapped={false} />
      </mesh>
      <mesh position={POS.poster}>
        <planeGeometry args={[0.9, 0.63]} />
        <meshStandardMaterial map={poster} />
      </mesh>
      <SignPlaque position={[0.6, 3.35, -2.405]} size={[5.2, 0.66]} />
      <mesh position={[0.6, 3.35, -2.39]}>
        <planeGeometry args={[5.2, 0.66]} />
        <meshBasicMaterial map={sign} transparent toneMapped={false} />
      </mesh>
      {/* desk */}
      <group position={[0.6, 0, 0.2]}>
        <mesh position={[0, 0.74, 0]}>
          <boxGeometry args={[2.4, 0.05, 0.8]} />
          <meshStandardMaterial color={light ? '#cbd5e1' : '#1e1b2e'} />
        </mesh>
        {[-1.1, 1.1].map((x) => (
          <mesh key={x} position={[x, 0.36, 0]}>
            <boxGeometry args={[0.06, 0.72, 0.7]} />
            <meshStandardMaterial color="#334155" />
          </mesh>
        ))}
        {/* RGB keyboard */}
        <mesh position={[0, 0.78, -0.15]}>
          <boxGeometry args={[0.5, 0.025, 0.16]} />
          <meshBasicMaterial color="#c026d3" toneMapped={false} />
        </mesh>
        {/* monitors facing the streamer */}
        {[-0.5, 0.5].map((x) => (
          <mesh key={x} position={[x, 1.08, 0.2]} rotation={[0, Math.PI, 0]}>
            <boxGeometry args={[0.7, 0.42, 0.04]} />
            <meshStandardMaterial color="#0f172a" />
          </mesh>
        ))}
      </group>
      {/* chair */}
      <group position={[SEAT[0], 0, SEAT[2] - 0.1]}>
        <mesh position={[0, 0.45, 0]}>
          <boxGeometry args={[0.55, 0.08, 0.55]} />
          <meshStandardMaterial color="#7e22ce" />
        </mesh>
        <mesh position={[0, 0.95, -0.27]}>
          <boxGeometry args={[0.55, 0.9, 0.08]} />
          <meshStandardMaterial color="#7e22ce" />
        </mesh>
        <mesh position={[0, 0.22, 0]}>
          <cylinderGeometry args={[0.04, 0.04, 0.44, 8]} />
          <meshStandardMaterial color="#334155" />
        </mesh>
      </group>
      {/* wall shelf for the router */}
      <mesh position={[3.5, 1.42, -2.25]}>
        <boxGeometry args={[0.7, 0.04, 0.3]} />
        <meshStandardMaterial color={light ? '#94a3b8' : '#334155'} />
      </mesh>
    </group>
  )
}

/** The window: the sky changes from afternoon sun to evening, and so does the light coming in. */
function WindowLight() {
  const sky = useRef<THREE.MeshBasicMaterial>(null)
  const sun = useRef<THREE.DirectionalLight>(null)
  useFrame(() => {
    const v = view()
    const col = v.phase === 'sunny' ? '#fef3c7' : v.phase === 'cloudy' ? '#94a3b8' : '#1e3a8a'
    sky.current?.color.set(col)
    if (sun.current) sun.current.intensity = v.daylight / 40
  })
  return (
    <group>
      <mesh position={[-3.98, 1.8, -0.4]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[1.8, 1.3]} />
        <meshBasicMaterial ref={sky} color="#fef3c7" toneMapped={false} />
      </mesh>
      <directionalLight ref={sun} position={[-6, 3, -0.4]} intensity={2} color="#fff7ed" />
    </group>
  )
}

/* ---------------- devices ---------------- */
function Streamer() {
  const grp = useRef<THREE.Group>(null)
  const face = useRef<THREE.MeshStandardMaterial>(null)
  const pos = useMemo(() => new THREE.Vector3(), [])
  useFrame(({ clock }, dt) => {
    const v = view()
    const target = v.standing ? AWAY : SEAT
    if (grp.current) {
      pos.set(target[0], target[1], target[2])
      grp.current.position.lerp(pos, Math.min(1, dt * 4))
      grp.current.position.y = v.standing ? 0.0 : Math.sin(clock.elapsedTime * 2) * 0.01
    }
    // the face is lit by the window and the ring light
    if (face.current) {
      const b = Math.min(1.2, v.face / 67)
      face.current.color.setRGB(0.96 * b, 0.82 * b, 0.69 * b)
      face.current.emissive.set(v.face > 80 ? '#ffffff' : '#000')
      face.current.emissiveIntensity = v.face > 80 ? (v.face - 80) / 40 : 0
    }
  })
  return (
    <group ref={grp} position={SEAT}>
      <mesh position={[0, 0.85, 0]}>
        <capsuleGeometry args={[0.2, 0.45, 4, 12]} />
        <meshStandardMaterial color="#7c3aed" />
      </mesh>
      <mesh position={[0, 1.38, 0]}>
        <sphereGeometry args={[0.15, 20, 16]} />
        <meshStandardMaterial ref={face} color="#f5d0b0" />
      </mesh>
      <mesh position={[0, 1.45, -0.02]}>
        <sphereGeometry args={[0.155, 20, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color="#1f2937" />
      </mesh>
      {/* headphones */}
      <mesh position={[0, 1.42, 0]} rotation={[0, 0, Math.PI / 2]}>
        <torusGeometry args={[0.17, 0.02, 6, 20, Math.PI]} />
        <meshBasicMaterial color="#e879f9" toneMapped={false} />
      </mesh>
    </group>
  )
}

/** Camera on the desk: turns to follow the streamer when AI framing is on. */
function LiveCamera() {
  const head = useRef<THREE.Group>(null)
  const autoFrame = useStream((s) => s.cfg.autoFrame)
  useFrame((_, dt) => {
    const v = view()
    const t = v.standing && autoFrame ? Math.atan2(AWAY[0] - POS.camera[0], -(AWAY[2] - POS.camera[2])) * -1 : 0
    if (head.current) head.current.rotation.y += (t - head.current.rotation.y) * Math.min(1, dt * 4)
  })
  return (
    <group position={POS.camera}>
      <mesh position={[0, -0.12, 0]}>
        <cylinderGeometry args={[0.015, 0.02, 0.24, 8]} />
        <meshStandardMaterial color="#334155" />
      </mesh>
      <group ref={head}>
        <mesh>
          <boxGeometry args={[0.2, 0.12, 0.12]} />
          <meshStandardMaterial color="#0f172a" />
        </mesh>
        <mesh position={[0, 0, -0.08]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.045, 0.045, 0.05, 20]} />
          <meshStandardMaterial color="#1e293b" metalness={0.6} />
        </mesh>
        <mesh position={[0.07, 0.04, 0.062]}>
          <circleGeometry args={[0.012, 12]} />
          <meshBasicMaterial color={autoFrame ? '#22d3ee' : '#ef4444'} toneMapped={false} />
        </mesh>
      </group>
    </group>
  )
}

function RingLight() {
  const mat = useRef<THREE.MeshStandardMaterial>(null)
  const lamp = useRef<THREE.PointLight>(null)
  useFrame(() => {
    const v = view()
    if (mat.current) mat.current.emissiveIntensity = 0.3 + (v.ring / 100) * 2.2
    if (lamp.current) lamp.current.intensity = (v.ring / 100) * 5
  })
  return (
    <group position={POS.ring}>
      <mesh position={[0, -0.2, 0]}>
        <cylinderGeometry args={[0.012, 0.012, 0.42, 8]} />
        <meshStandardMaterial color="#334155" />
      </mesh>
      <mesh rotation={[0, 0.35, 0]}>
        <torusGeometry args={[0.2, 0.025, 10, 40]} />
        <meshStandardMaterial ref={mat} color="#fdf4ff" emissive="#fdf4ff" emissiveIntensity={1} />
      </mesh>
      <pointLight ref={lamp} position={[0, 0, -0.3]} color="#fff7ed" intensity={2.5} distance={3} />
    </group>
  )
}

function Sensor() {
  const autoLight = useStream((s) => s.cfg.autoLight)
  return (
    <group position={POS.sensor}>
      <mesh rotation={[0, Math.PI / 2, 0]}>
        <boxGeometry args={[0.16, 0.16, 0.05]} />
        <meshStandardMaterial color="#e2e8f0" />
      </mesh>
      <mesh position={[0.03, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
        <circleGeometry args={[0.04, 16]} />
        <meshBasicMaterial color={autoLight ? '#22d3ee' : '#64748b'} toneMapped={false} />
      </mesh>
    </group>
  )
}

function Mic() {
  return (
    <group position={POS.mic}>
      <mesh position={[0, -0.12, 0]}>
        <cylinderGeometry args={[0.01, 0.01, 0.25, 6]} />
        <meshStandardMaterial color="#334155" />
      </mesh>
      <mesh>
        <capsuleGeometry args={[0.045, 0.1, 4, 12]} />
        <meshStandardMaterial color="#111827" metalness={0.5} />
      </mesh>
    </group>
  )
}

function Pc() {
  const glow = useRef<THREE.MeshBasicMaterial>(null)
  useFrame(({ clock }) => {
    glow.current?.color.setHSL((clock.elapsedTime * 0.08) % 1, 0.9, 0.6)
  })
  return (
    <group position={POS.pc}>
      <mesh>
        <boxGeometry args={[0.25, 0.55, 0.5]} />
        <meshStandardMaterial color="#0f172a" />
      </mesh>
      <mesh position={[0, 0, 0.252]}>
        <planeGeometry args={[0.2, 0.48]} />
        <meshBasicMaterial ref={glow} color="#e879f9" transparent opacity={0.7} toneMapped={false} />
      </mesh>
    </group>
  )
}

function Router() {
  const led = useRef<THREE.MeshBasicMaterial>(null)
  useFrame(({ clock }) => {
    const v = view()
    led.current?.color.set(v.buffering ? (Math.floor(clock.elapsedTime * 4) % 2 ? '#ef4444' : '#450a0a') : Math.floor(clock.elapsedTime * 3) % 2 ? '#22c55e' : '#14532d')
  })
  return (
    <group position={POS.router}>
      <mesh position={[0, 0.06, 0]}>
        <boxGeometry args={[0.36, 0.06, 0.22]} />
        <meshStandardMaterial color="#e2e8f0" />
      </mesh>
      {[-0.13, 0.13].map((x) => (
        <mesh key={x} position={[x, 0.18, -0.08]}>
          <cylinderGeometry args={[0.01, 0.01, 0.22, 6]} />
          <meshStandardMaterial color="#cbd5e1" />
        </mesh>
      ))}
      <mesh position={[0, 0.06, 0.112]}>
        <planeGeometry args={[0.05, 0.02]} />
        <meshBasicMaterial ref={led} color="#22c55e" toneMapped={false} />
      </mesh>
      <mesh position={[0, 0.38, 0]}>
        <planeGeometry args={[0.6, 0.15]} />
        <meshBasicMaterial map={labelTexture('Wi-Fi 8 Mbps', { w: 384, h: 96, bg: '#334155' })} transparent toneMapped={false} />
      </mesh>
    </group>
  )
}

/** Sound travelling to the mic: cyan = voice, red = traffic and keyboard noise. */
function SoundWaves() {
  const rings = useRef<Array<THREE.Mesh | null>>([])
  const voiceFrom = useMemo(() => new THREE.Vector3(SEAT[0], 1.35, SEAT[2]), [])
  const noiseFrom = useMemo(() => new THREE.Vector3(-3.9, 1.6, -0.4), [])
  const to = useMemo(() => new THREE.Vector3(...POS.mic), [])
  useFrame(({ clock }) => {
    const v = view()
    const talking = !v.standing
    const noisy = v.event?.kind === 'noise'
    rings.current.forEach((m, i) => {
      if (!m) return
      const active = i < 3 ? talking : noisy
      m.visible = active && !prefersReducedMotion()
      if (!active) return
      const u = (clock.elapsedTime * 0.6 + (i % 3) / 3) % 1
      m.position.lerpVectors(i < 3 ? voiceFrom : noiseFrom, to, u)
      m.lookAt(to)
      m.scale.setScalar(0.5 + u * 0.7)
      ;(m.material as THREE.MeshBasicMaterial).opacity = 0.75 * (1 - u) * (i < 3 ? 1 : v.noiseBad ? 1 : 0.25)
    })
  })
  return (
    <group>
      {Array.from({ length: 6 }, (_, i) => (
        <mesh key={i} ref={(m) => void (rings.current[i] = m)} visible={false} raycast={() => null}>
          <torusGeometry args={[0.1, 0.01, 6, 24]} />
          <meshBasicMaterial color={i < 3 ? '#22d3ee' : '#ef4444'} transparent toneMapped={false} />
        </mesh>
      ))}
    </group>
  )
}

/* ---------------- hologram: what the viewers see ---------------- */
function Hologram() {
  const { tex, draw } = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 640
    c.height = 400
    const g = c.getContext('2d')!
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    const draw = () => {
      const s = useStream.getState()
      const v = streamView(s, now())
      g.clearRect(0, 0, c.width, c.height)
      g.fillStyle = 'rgba(46, 16, 101, 0.85)'
      g.fillRect(0, 0, c.width, 40)
      g.fillStyle = '#fae8ff'
      g.font = `700 20px ${FONT}`
      g.fillText(v.label.length > 52 ? `${v.label.slice(0, 52)}…` : v.label, 12, 27)
      // the stream itself, below the caption
      g.save()
      g.translate(0, 40)
      drawPreview(g, 640, 360, v, s.cfg, now())
      g.restore()
      g.strokeStyle = '#e879f9'
      g.lineWidth = 5
      g.strokeRect(2, 2, c.width - 4, c.height - 4)
      if (v.ok !== null) {
        g.fillStyle = v.ok ? '#22c55e' : '#ef4444'
        g.font = `800 90px ${FONT}`
        g.fillText(v.ok ? '✓' : '✗', 540, 360)
      }
      t.needsUpdate = true
    }
    draw()
    return { tex: t, draw }
  }, [])
  const acc = useRef(0)
  const grp = useRef<THREE.Group>(null)
  useFrame(({ clock }, dt) => {
    if (grp.current && !prefersReducedMotion()) grp.current.position.y = POS.preview[1] + Math.sin(clock.elapsedTime * 1.2) * 0.03
    acc.current += dt
    if (acc.current < 0.1) return
    acc.current = 0
    draw()
  })
  return (
    <group ref={grp} position={POS.preview} rotation={[0, -0.25, 0]}>
      <mesh>
        <planeGeometry args={[1.6, 1.0]} />
        <meshBasicMaterial map={tex} transparent toneMapped={false} side={THREE.DoubleSide} />
      </mesh>
    </group>
  )
}

/* ---------------- tap targets, arrows ---------------- */
function Targets() {
  const sel = useStream((s) => s.selection)
  const big = coarse()
  const R: Partial<Record<DeviceId, number>> = { preview: 0.75, poster: 0.45, pc: 0.35, ring: 0.28, camera: 0.2, mic: 0.18, sensor: 0.2, router: 0.3 }
  return (
    <group>
      {(Object.keys(POS) as DeviceId[]).map((d) => (
        <group key={d} position={POS[d]}>
          <mesh
            onClick={(e) => {
              if (e.delta > 8) return
              e.stopPropagation()
              useStream.getState().select(d)
            }}
          >
            <sphereGeometry args={[(R[d] ?? 0.3) * (big ? 1.25 : 1), 12, 10]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          </mesh>
          {sel === d && (
            <Html position={[0, (R[d] ?? 0.3) + 0.12, 0]} center zIndexRange={[9, 0]} style={{ pointerEvents: 'none' }}>
              <div className="whitespace-nowrap rounded-md border border-fuchsia-300/70 bg-slate-950/85 px-1.5 py-0.5 text-[10px] font-semibold text-fuchsia-100">{DEVICE_INFO[d].nameTh}</div>
            </Html>
          )}
        </group>
      ))}
    </group>
  )
}

function GuideBeacon() {
  const g = useStreamGuideView((s) => s.g)
  const d = g?.current?.device
  if (!d) return null
  const p = POS[d]
  const lift: Partial<Record<DeviceId, number>> = { camera: 0.22, ring: 0.35, sensor: 0.25, mic: 0.2, pc: 0.45, router: 0.5, preview: 0.65, poster: 0.5 }
  const x = d === 'sensor' ? 0.2 : 0
  return <Beacon pos={[p[0] + x, p[1] + (lift[d] ?? 0.3), p[2] + 0.05]} scale={d === 'preview' || d === 'poster' ? 1.0 : 0.7} />
}

/* ---------------- scene ---------------- */
function Content({ quality }: { quality: 'low' | 'mid' | 'high' }) {
  const light = useLightScene()
  return (
    <>
      <SceneEnv bg="#08051a" fog={[12, 28]} sky="#f5d0fe" ground="#160f2e" hemi={0.9} amb={0.35} />
      <directionalLight position={[2, 6, 5]} intensity={0.9} />
      <Room />
      <WindowLight />
      <Streamer />
      <LiveCamera />
      <RingLight />
      <Sensor />
      <Mic />
      <Pc />
      <Router />
      <SoundWaves />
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

export default function StreamScene({ onReady }: { onReady?: () => void }) {
  const quality = useLab((s) => s.quality)
  const autoQuality = useLab((s) => s.autoQuality)
  const setAutoQuality = useLab((s) => s.setAutoQuality)
  const q = quality === 'auto' ? autoQuality : quality
  return (
    <Canvas
      dpr={q === 'low' ? [1, 1] : q === 'mid' ? [1, 1.5] : [1, 2]}
      camera={{ position: STREAM_CAMERAS.overview.pos, fov: 45, near: 0.05, far: 60 }}
      gl={{ antialias: q !== 'low', powerPreference: 'high-performance' }}
      onCreated={() => onReady?.()}
      onPointerMissed={() => useStream.getState().select(null)}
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
