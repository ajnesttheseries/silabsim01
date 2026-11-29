/**
 * AIoT stage 2 scene: a smart bedroom. The NOVA lamp on the desk listens for
 * "เฮ้ไบต์ เปิดไฟ"; a floating hologram shows the "picture of the sound" the AI sees.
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
import { DEVICE_INFO, type DeviceId } from '../engine/missions'
import { evaluate, MODELS, SPEAKER_TH, type Speaker } from '../engine/voice'
import { drawSpectro } from '../spectro'
import { useVoice } from '../store'
import { useVoiceGuideView } from '../ui/guide'
import { voiceView } from '../view'
import { VOICE_CAMERAS, type V3 } from './cameras'

const POS: Record<DeviceId, V3> = {
  mic: [1.5, 0.9, -1.7],
  board: [1.95, 0.82, -1.72],
  lamp: [2.45, 1.05, -2.0],
  laptop: [0.85, 0.92, -1.85],
  tv: [-0.7, 1.55, -2.52],
  router: [3.4, 1.62, -2.42],
  screen: [1.5, 2.2, -1.65],
}
const SPEAK_AT: V3 = [0.7, 0, 0.3]
const coarse = () => typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)').matches
const now = () => performance.now()

/* ---------------- camera ---------------- */
function CameraRig() {
  const ref = useRef<CameraControls>(null)
  const camera = useVoice((s) => s.camera)
  const aspect = useThree((s) => Math.round((s.size.width / Math.max(1, s.size.height)) * 10) / 10)
  useEffect(() => {
    ref.current?.setBoundary(new THREE.Box3(new THREE.Vector3(-6, 0.2, -2.4), new THREE.Vector3(6, 7, 16)))
  }, [])
  useEffect(() => {
    const c = ref.current
    if (!c) return
    const p = VOICE_CAMERAS[camera.preset]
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
      canvasTexture('voice-sign', 2048, 260, (g, w, h) => {
        g.textAlign = 'center'
        g.textBaseline = 'middle'
        g.shadowColor = '#22d3ee'
        g.shadowBlur = 30
        g.fillStyle = '#cffafe'
        g.font = `800 112px ${FONT}`
        g.fillText('Smart Bedroom — Edge AI Lab', w / 2, h * 0.42)
        g.shadowBlur = 10
        g.font = `600 52px ${FONT}`
        g.fillStyle = '#a5f3fc'
        g.fillText('ห้องนอนอัจฉริยะ · โคมไฟที่ฟังเสียงเราได้', w / 2, h * 0.84)
      }),
    [],
  )
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0.8]} receiveShadow>
        <planeGeometry args={[10, 8]} />
        <meshStandardMaterial color={surface(light, '#0b1324', '#dde3ec')} roughness={0.9} />
      </mesh>
      {/* soft rug */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0.4, 0.004, 0.2]}>
        <circleGeometry args={[1.3, 40]} />
        <meshStandardMaterial color={light ? '#c7d2fe' : '#1e1b4b'} roughness={1} />
      </mesh>
      <mesh position={[0, 2, -2.6]}>
        <planeGeometry args={[10, 4]} />
        <meshStandardMaterial color={surface(light, '#101a33', '#f1f5f9')} />
      </mesh>
      <mesh position={[-4.2, 2, 0.8]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[8, 4]} />
        <meshStandardMaterial color={surface(light, '#0d1630', '#e7ecf3')} />
      </mesh>
      {/* window with the night/day sky */}
      <mesh position={[-4.18, 2.0, -0.4]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[1.8, 1.2]} />
        <meshBasicMaterial color={light ? '#bae6fd' : '#1e3a8a'} toneMapped={false} />
      </mesh>
      {/* neon trim */}
      <mesh position={[0, 0.03, -2.58]}>
        <boxGeometry args={[10, 0.03, 0.03]} />
        <meshBasicMaterial color="#22d3ee" toneMapped={false} />
      </mesh>
      <SignPlaque position={[0.6, 3.35, -2.585]} size={[5.2, 0.66]} />
      <mesh position={[0.6, 3.35, -2.57]}>
        <planeGeometry args={[5.2, 0.66]} />
        <meshBasicMaterial map={sign} transparent toneMapped={false} />
      </mesh>
      {/* bed */}
      <group position={[-2.7, 0, -1.2]}>
        <mesh position={[0, 0.22, 0]}>
          <boxGeometry args={[1.5, 0.44, 2.2]} />
          <meshStandardMaterial color={light ? '#94a3b8' : '#334155'} />
        </mesh>
        <mesh position={[0, 0.5, 0.05]}>
          <boxGeometry args={[1.42, 0.14, 2.05]} />
          <meshStandardMaterial color="#e2e8f0" />
        </mesh>
        <mesh position={[0, 0.6, -0.8]}>
          <boxGeometry args={[1.1, 0.12, 0.38]} />
          <meshStandardMaterial color="#f8fafc" />
        </mesh>
        <mesh position={[0, 0.59, 0.35]}>
          <boxGeometry args={[1.46, 0.06, 1.3]} />
          <meshStandardMaterial color="#38bdf8" />
        </mesh>
        <mesh position={[0, 0.75, -1.12]}>
          <boxGeometry args={[1.5, 1.0, 0.08]} />
          <meshStandardMaterial color={light ? '#64748b' : '#1e293b'} />
        </mesh>
      </group>
      {/* desk */}
      <group position={[1.6, 0, -1.9]}>
        <mesh position={[0, 0.76, 0]}>
          <boxGeometry args={[2.3, 0.05, 0.9]} />
          <meshStandardMaterial color={light ? '#cbd5e1' : '#1f2a44'} />
        </mesh>
        {[-1.05, 1.05].map((x) =>
          [-0.38, 0.38].map((z) => (
            <mesh key={`${x}${z}`} position={[x, 0.37, z]}>
              <boxGeometry args={[0.05, 0.74, 0.05]} />
              <meshStandardMaterial color="#475569" metalness={0.5} />
            </mesh>
          )),
        )}
      </group>
      {/* wall shelf for the router */}
      <mesh position={[3.4, 1.5, -2.42]}>
        <boxGeometry args={[0.7, 0.04, 0.3]} />
        <meshStandardMaterial color={light ? '#94a3b8' : '#334155'} />
      </mesh>
    </group>
  )
}

/* ---------------- devices ---------------- */
function Lamp() {
  const shade = useRef<THREE.MeshStandardMaterial>(null)
  const bulb = useRef<THREE.PointLight>(null)
  useFrame(() => {
    const v = voiceView(useVoice.getState(), now())
    if (shade.current) {
      shade.current.emissive.set(v.lampOn ? '#fde68a' : '#000')
      shade.current.emissiveIntensity = v.lampOn ? 1.6 : 0
    }
    if (bulb.current) bulb.current.intensity = v.lampOn ? 6 : 0
  })
  const [x, , z] = POS.lamp
  return (
    <group position={[x, 0.785, z]}>
      <mesh position={[0, 0.02, 0]}>
        <cylinderGeometry args={[0.13, 0.15, 0.04, 24]} />
        <meshStandardMaterial color="#e2e8f0" metalness={0.3} />
      </mesh>
      <mesh position={[0, 0.25, 0]}>
        <cylinderGeometry args={[0.015, 0.015, 0.46, 8]} />
        <meshStandardMaterial color="#cbd5e1" metalness={0.6} />
      </mesh>
      <mesh position={[0, 0.5, 0]}>
        <coneGeometry args={[0.2, 0.22, 24, 1, true]} />
        <meshStandardMaterial ref={shade} color="#f8fafc" side={THREE.DoubleSide} />
      </mesh>
      {/* the AI ring: cyan while listening */}
      <mesh position={[0, 0.045, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.13, 0.15, 32]} />
        <meshBasicMaterial color="#22d3ee" toneMapped={false} />
      </mesh>
      <pointLight ref={bulb} position={[0, 0.4, 0]} color="#fde68a" intensity={0} distance={3.5} />
    </group>
  )
}

function Board() {
  const chip = useRef<THREE.MeshStandardMaterial>(null)
  const deploy = useVoice((s) => s.cfg.deploy)
  const trained = useVoice((s) => s.trained)
  const onBoard = deploy === 'edge' && !!trained && MODELS[trained.model].kb <= 512
  useFrame(({ clock }) => {
    if (!chip.current) return
    chip.current.emissive.set(onBoard ? '#22d3ee' : '#000')
    chip.current.emissiveIntensity = onBoard ? 0.8 + Math.sin(clock.elapsedTime * 3) * 0.3 : 0
  })
  return (
    <group position={POS.board}>
      <mesh>
        <boxGeometry args={[0.26, 0.02, 0.18]} />
        <meshStandardMaterial color="#065f46" />
      </mesh>
      <mesh position={[0, 0.02, 0]}>
        <boxGeometry args={[0.08, 0.02, 0.08]} />
        <meshStandardMaterial ref={chip} color="#0f172a" metalness={0.5} />
      </mesh>
      <mesh position={[0, 0.07, 0]}>
        <planeGeometry args={[0.36, 0.08]} />
        <meshBasicMaterial map={labelTexture(onBoard ? 'AI อยู่ในบอร์ด ✓' : 'บอร์ด AI', { w: 384, h: 96, bg: onBoard ? '#155e75' : '#334155' })} transparent toneMapped={false} />
      </mesh>
    </group>
  )
}

function Mic() {
  const ring = useRef<THREE.MeshBasicMaterial>(null)
  useFrame(({ clock }) => {
    const v = voiceView(useVoice.getState(), now())
    const active = !!v.speaker || !!v.sound
    if (ring.current) ring.current.opacity = active ? 0.6 + Math.sin(clock.elapsedTime * 10) * 0.35 : 0.2
  })
  return (
    <group position={POS.mic}>
      {[-0.05, 0.05].map((x) => (
        <mesh key={x} position={[x, 0, 0]}>
          <capsuleGeometry args={[0.025, 0.06, 4, 10]} />
          <meshStandardMaterial color="#94a3b8" metalness={0.7} roughness={0.3} />
        </mesh>
      ))}
      <mesh position={[0, -0.06, 0]}>
        <cylinderGeometry args={[0.07, 0.08, 0.03, 20]} />
        <meshStandardMaterial color="#1e293b" />
      </mesh>
      <mesh position={[0, 0, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.11, 0.008, 6, 32]} />
        <meshBasicMaterial ref={ring} color="#22d3ee" transparent opacity={0.2} toneMapped={false} />
      </mesh>
    </group>
  )
}

/** The laptop trains the AI: its screen shows the learning progress and the accuracy. */
function Laptop() {
  const { tex, draw } = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 512
    c.height = 320
    const g = c.getContext('2d')!
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    const draw = () => {
      const s = useVoice.getState()
      const v = voiceView(s, now())
      g.fillStyle = '#0b1220'
      g.fillRect(0, 0, c.width, c.height)
      g.fillStyle = '#67e8f9'
      g.font = `800 34px ${FONT}`
      g.fillText('🧠 ฝึก AI', 20, 46)
      g.font = `600 24px ${FONT}`
      g.fillStyle = '#cbd5e1'
      if (v.training !== null) {
        g.fillText(`กำลังฝึก… ${Math.round(v.training * 100)}%`, 20, 100)
        g.fillStyle = '#1e293b'
        g.fillRect(20, 120, 470, 24)
        g.fillStyle = '#22d3ee'
        g.fillRect(20, 120, 470 * v.training, 24)
        // loss curve falling as it learns
        g.strokeStyle = '#f0abfc'
        g.lineWidth = 4
        g.beginPath()
        for (let i = 0; i <= 60 * v.training; i++) g.lineTo(20 + i * 7.8, 300 - 140 * Math.exp(-i / 14))
        g.stroke()
      } else if (s.trained) {
        const m = evaluate(s.trained, s.cfg.threshold)
        g.fillText(`โมเดล${MODELS[s.trained.model].th} · ฝึก ${s.trained.epochs} รอบ`, 20, 96)
        g.fillStyle = m.testAcc >= 0.9 ? '#86efac' : '#fbbf24'
        g.font = `800 64px ${FONT}`
        g.fillText(`${Math.round(m.testAcc * 100)}%`, 20, 186)
        g.font = `600 22px ${FONT}`
        g.fillStyle = '#94a3b8'
        g.fillText('ความแม่นยำในชุดทดสอบ', 20, 220)
        g.fillText(`ข้อมูลฝึก ${Math.round(m.trainAcc * 100)}%`, 20, 256)
      } else g.fillText('ยังไม่ได้ฝึก', 20, 100)
      t.needsUpdate = true
    }
    draw()
    return { tex: t, draw }
  }, [])
  const acc = useRef(0)
  useFrame((_, dt) => {
    acc.current += dt
    if (acc.current < 0.12) return
    acc.current = 0
    draw()
  })
  const [x, y, z] = POS.laptop
  return (
    <group position={[x, y - 0.13, z]}>
      <mesh position={[0, 0.0, 0.05]}>
        <boxGeometry args={[0.56, 0.02, 0.38]} />
        <meshStandardMaterial color="#94a3b8" metalness={0.6} />
      </mesh>
      <group position={[0, 0.18, -0.14]} rotation={[-0.25, 0, 0]}>
        <mesh>
          <boxGeometry args={[0.56, 0.36, 0.015]} />
          <meshStandardMaterial color="#334155" metalness={0.6} />
        </mesh>
        <mesh position={[0, 0, 0.009]}>
          <planeGeometry args={[0.52, 0.32]} />
          <meshBasicMaterial map={tex} toneMapped={false} />
        </mesh>
      </group>
    </group>
  )
}

/** TV with a cartoon playing — and, during the evening of the day test, the source of "not a command" sounds. */
function Tv() {
  const { tex, draw } = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 384
    c.height = 224
    const g = c.getContext('2d')!
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    const draw = (time: number, on: boolean) => {
      g.fillStyle = on ? '#0c4a6e' : '#020617'
      g.fillRect(0, 0, c.width, c.height)
      if (on) {
        for (let i = 0; i < 5; i++) {
          g.fillStyle = ['#f472b6', '#facc15', '#34d399', '#60a5fa', '#fb923c'][i]
          g.beginPath()
          g.arc(60 + i * 65 + Math.sin(time * 2 + i) * 16, 120 + Math.cos(time * 3 + i) * 40, 22, 0, Math.PI * 2)
          g.fill()
        }
        g.fillStyle = '#fff'
        g.font = `700 22px ${FONT}`
        g.fillText('📺 การ์ตูนตอนเย็น', 14, 30)
      }
      t.needsUpdate = true
    }
    draw(0, false)
    return { tex: t, draw }
  }, [])
  const acc = useRef(0)
  useFrame(({ clock }, dt) => {
    acc.current += dt
    if (acc.current < 0.1) return
    acc.current = 0
    const v = voiceView(useVoice.getState(), now())
    draw(clock.elapsedTime, v.sound === 'tv' || v.sound === 'music' || v.sound === 'chat')
  })
  return (
    <group position={POS.tv}>
      <mesh position={[0, 0, -0.03]}>
        <boxGeometry args={[1.62, 0.94, 0.05]} />
        <meshStandardMaterial color="#0f172a" />
      </mesh>
      <mesh>
        <planeGeometry args={[1.54, 0.86]} />
        <meshBasicMaterial map={tex} toneMapped={false} />
      </mesh>
    </group>
  )
}

function Router() {
  const led = useRef<THREE.MeshBasicMaterial>(null)
  useFrame(({ clock }) => {
    if (led.current) led.current.color.set(Math.floor(clock.elapsedTime * 3) % 2 ? '#22c55e' : '#14532d')
  })
  return (
    <group position={POS.router}>
      <mesh>
        <boxGeometry args={[0.36, 0.06, 0.22]} />
        <meshStandardMaterial color="#e2e8f0" />
      </mesh>
      {[-0.13, 0.13].map((x) => (
        <mesh key={x} position={[x, 0.12, -0.08]}>
          <cylinderGeometry args={[0.01, 0.01, 0.22, 6]} />
          <meshStandardMaterial color="#cbd5e1" />
        </mesh>
      ))}
      <mesh position={[0, 0.0, 0.112]}>
        <planeGeometry args={[0.04, 0.02]} />
        <meshBasicMaterial ref={led} color="#22c55e" toneMapped={false} />
      </mesh>
      <mesh position={[0, 0.3, 0]}>
        <planeGeometry args={[0.6, 0.15]} />
        <meshBasicMaterial map={labelTexture('Wi-Fi → ☁️ คลาวด์', { w: 384, h: 96, bg: '#334155' })} transparent toneMapped={false} />
      </mesh>
    </group>
  )
}

/* ---------------- people and sound waves ---------------- */
const LOOK: Record<Speaker, { h: number; shirt: string; hair: string }> = {
  kid: { h: 1.05, shirt: '#fb923c', hair: '#1f2937' },
  adult: { h: 1.6, shirt: '#3b82f6', hair: '#111827' },
  elder: { h: 1.45, shirt: '#a855f7', hair: '#e5e7eb' },
}
function Person({ who }: { who: Speaker }) {
  const g = useRef<THREE.Group>(null)
  const l = LOOK[who]
  // HTML labels ignore three.js visibility, so the bubble is rendered only while speaking
  const [talking, setTalking] = useState(false)
  const was = useRef(false)
  useFrame(({ clock }) => {
    const v = voiceView(useVoice.getState(), now())
    const on = v.speaker === who
    if (on !== was.current) {
      was.current = on
      setTalking(on)
    }
    if (!g.current) return
    g.current.visible = on
    g.current.position.y = on ? Math.abs(Math.sin(clock.elapsedTime * 6)) * 0.02 : 0
  })
  return (
    <group ref={g} position={SPEAK_AT} rotation={[0, -0.55, 0]} visible={false}>
      <mesh position={[0, l.h * 0.36, 0]}>
        <capsuleGeometry args={[l.h * 0.11, l.h * 0.42, 4, 12]} />
        <meshStandardMaterial color={l.shirt} />
      </mesh>
      <mesh position={[0, l.h * 0.84, 0]}>
        <sphereGeometry args={[l.h * 0.1, 20, 16]} />
        <meshStandardMaterial color="#f5d0b0" />
      </mesh>
      <mesh position={[0, l.h * 0.9, -0.02]}>
        <sphereGeometry args={[l.h * 0.1, 20, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color={l.hair} />
      </mesh>
      {talking && (
        <Html position={[0, l.h + 0.2, 0]} center zIndexRange={[9, 0]} style={{ pointerEvents: 'none' }}>
          <div className="whitespace-nowrap rounded-2xl border border-cyan-300/70 bg-slate-950/85 px-2 py-1 text-xs font-bold text-cyan-100">
            🗣️ {SPEAKER_TH[who].split(' ')[0]}: "เฮ้ไบต์ เปิดไฟ"
          </div>
        </Html>
      )}
    </group>
  )
}

/** Rings of sound travelling to the microphone: cyan for a command, pink for TV/music. */
function SoundWaves() {
  const rings = useRef<Array<THREE.Mesh | null>>([])
  const from = useMemo(() => new THREE.Vector3(SPEAK_AT[0], 1.1, SPEAK_AT[2]), [])
  const tvFrom = useMemo(() => new THREE.Vector3(POS.tv[0], POS.tv[1], POS.tv[2] + 0.1), [])
  const to = useMemo(() => new THREE.Vector3(...POS.mic), [])
  useFrame(({ clock }) => {
    const v = voiceView(useVoice.getState(), now())
    const cmd = !!v.speaker
    const noise = !!v.sound
    rings.current.forEach((m, i) => {
      if (!m) return
      const active = i < 4 ? cmd : noise
      m.visible = active && !prefersReducedMotion()
      if (!active) return
      const u = (clock.elapsedTime * 0.7 + (i % 4) / 4) % 1
      m.position.lerpVectors(i < 4 ? from : tvFrom, to, u)
      m.lookAt(to)
      m.scale.setScalar(0.6 + u * 0.8)
      ;(m.material as THREE.MeshBasicMaterial).opacity = 0.8 * (1 - u)
    })
  })
  return (
    <group>
      {Array.from({ length: 8 }, (_, i) => (
        <mesh key={i} ref={(m) => void (rings.current[i] = m)} visible={false} raycast={() => null}>
          <torusGeometry args={[0.12, 0.012, 6, 28]} />
          <meshBasicMaterial color={i < 4 ? '#22d3ee' : '#f472b6'} transparent toneMapped={false} />
        </mesh>
      ))}
    </group>
  )
}

/* ---------------- hologram: the picture of the sound ---------------- */
function Hologram() {
  const { tex, draw } = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 1024
    c.height = 512
    const g = c.getContext('2d')!
    const sp = document.createElement('canvas')
    sp.width = 640
    sp.height = 300
    const sg = sp.getContext('2d')!
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    let lastKind = ''
    const draw = () => {
      const s = useVoice.getState()
      const v = voiceView(s, now())
      g.clearRect(0, 0, c.width, c.height)
      g.fillStyle = 'rgba(8, 47, 73, 0.78)'
      g.fillRect(0, 0, c.width, c.height)
      g.strokeStyle = '#22d3ee'
      g.lineWidth = 6
      g.strokeRect(6, 6, c.width - 12, c.height - 12)
      g.fillStyle = '#cffafe'
      g.font = `800 34px ${FONT}`
      g.fillText(v.label.length > 46 ? `${v.label.slice(0, 46)}…` : v.label, 28, 54)
      const kind = v.speaker ?? v.sound ?? 'kid'
      if (kind !== lastKind) {
        drawSpectro(sg, sp.width, sp.height, kind)
        lastKind = kind
      }
      g.globalAlpha = v.speaker || v.sound ? 1 : 0.35
      g.drawImage(sp, 28, 84)
      g.globalAlpha = 1
      g.fillStyle = '#a5f3fc'
      g.font = `600 22px ${FONT}`
      g.fillText('ภาพของเสียง: เวลา →  ·  เสียงสูง ↑  ·  สว่าง = ดัง', 28, 420)
      // a scanning line: the AI "reads" the picture left to right
      const x = 28 + ((now() / 12) % sp.width)
      g.fillStyle = 'rgba(255,255,255,0.55)'
      g.fillRect(x, 84, 3, sp.height)
      // side readout
      const t2 = s.trained ? evaluate(s.trained, s.cfg.threshold) : null
      const row = (y: number, k: string, val: string, col: string) => {
        g.fillStyle = '#67e8f9'
        g.font = `600 22px ${FONT}`
        g.fillText(k, 700, y)
        g.fillStyle = col
        g.font = `800 40px ${FONT}`
        g.fillText(val, 700, y + 44)
      }
      row(110, 'AI ฝึกแล้ว', t2 ? `${Math.round(t2.testAcc * 100)}%` : '—', t2 && t2.testAcc >= 0.9 ? '#86efac' : '#fbbf24')
      row(210, 'ความมั่นใจที่ตั้ง', s.cfg.threshold.toFixed(2), '#e0f2fe')
      row(310, 'AI อยู่ที่', s.cfg.deploy === 'edge' ? '📟 บอร์ด' : s.cfg.deploy === 'cloud' ? '☁️ คลาวด์' : '—', s.cfg.deploy === 'edge' ? '#86efac' : '#e0f2fe')
      const r = s.testResults
      g.fillStyle = '#67e8f9'
      g.font = `600 22px ${FONT}`
      g.fillText('หนึ่งวันในห้องนอน', 700, 420)
      g.fillStyle = r && r.score === r.total ? '#86efac' : '#fbbf24'
      g.font = `800 40px ${FONT}`
      g.fillText(r ? `${r.score}/${r.total}` : '—', 700, 466)
      if (v.ok !== null) {
        g.fillStyle = v.ok ? '#22c55e' : '#ef4444'
        g.font = `800 120px ${FONT}`
        g.fillText(v.ok ? '✓' : '✗', 540, 250)
      }
      t.needsUpdate = true
    }
    draw()
    return { tex: t, draw }
  }, [])
  const acc = useRef(0)
  const grp = useRef<THREE.Group>(null)
  useFrame(({ clock }, dt) => {
    if (grp.current && !prefersReducedMotion()) grp.current.position.y = POS.screen[1] + Math.sin(clock.elapsedTime * 1.2) * 0.03
    acc.current += dt
    if (acc.current < 0.08) return
    acc.current = 0
    draw()
  })
  return (
    <group ref={grp} position={POS.screen}>
      <mesh>
        <planeGeometry args={[2.0, 1.0]} />
        <meshBasicMaterial map={tex} transparent toneMapped={false} side={THREE.DoubleSide} />
      </mesh>
      {/* projector beam from the desk */}
      <mesh position={[0, -0.7, 0]}>
        <coneGeometry args={[0.5, 0.4, 24, 1, true]} />
        <meshBasicMaterial color="#22d3ee" transparent opacity={0.08} side={THREE.DoubleSide} toneMapped={false} />
      </mesh>
    </group>
  )
}

/* ---------------- tap targets, arrows ---------------- */
function Targets() {
  const sel = useVoice((s) => s.selection)
  const big = coarse()
  const R: Partial<Record<DeviceId, number>> = { tv: 0.7, screen: 0.8, laptop: 0.3, lamp: 0.3, mic: 0.2, board: 0.2, router: 0.3 }
  return (
    <group>
      {(Object.keys(POS) as DeviceId[]).map((d) => (
        <group key={d} position={POS[d]}>
          <mesh
            onClick={(e) => {
              if (e.delta > 8) return
              e.stopPropagation()
              useVoice.getState().select(d)
            }}
          >
            <sphereGeometry args={[(R[d] ?? 0.3) * (big ? 1.25 : 1), 12, 10]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          </mesh>
          {sel === d && (
            <Html position={[0, (R[d] ?? 0.3) + 0.12, 0]} center zIndexRange={[9, 0]} style={{ pointerEvents: 'none' }}>
              <div className="whitespace-nowrap rounded-md border border-cyan-300/70 bg-slate-950/85 px-1.5 py-0.5 text-[10px] font-semibold text-cyan-100">{DEVICE_INFO[d].nameTh}</div>
            </Html>
          )}
        </group>
      ))}
    </group>
  )
}

function GuideBeacon() {
  const g = useVoiceGuideView((s) => s.g)
  const d = g?.current?.device
  if (!d) return null
  const p = POS[d]
  const lift: Partial<Record<DeviceId, number>> = { mic: 0.2, board: 0.18, lamp: 0.45, laptop: 0.35, tv: 0.65, router: 0.45, screen: 0.65 }
  return <Beacon pos={[p[0], p[1] + (lift[d] ?? 0.3), p[2] + 0.05]} scale={d === 'tv' || d === 'screen' ? 1.1 : 0.7} />
}

/* ---------------- scene ---------------- */
function Content({ quality }: { quality: 'low' | 'mid' | 'high' }) {
  const light = useLightScene()
  return (
    <>
      <SceneEnv bg="#050a18" fog={[12, 28]} sky="#cffafe" ground="#101a33" hemi={1.0} amb={0.4} />
      <directionalLight position={[2, 6, 5]} intensity={1.3} />
      <pointLight position={[-3.5, 2.2, -0.4]} intensity={light ? 2 : 4} distance={6} color={light ? '#fef9c3' : '#818cf8'} />
      <Room />
      <Lamp />
      <Board />
      <Mic />
      <Laptop />
      <Tv />
      <Router />
      {(['kid', 'adult', 'elder'] as Speaker[]).map((w) => (
        <Person key={w} who={w} />
      ))}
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

export default function VoiceScene({ onReady }: { onReady?: () => void }) {
  const quality = useLab((s) => s.quality)
  const autoQuality = useLab((s) => s.autoQuality)
  const setAutoQuality = useLab((s) => s.setAutoQuality)
  const q = quality === 'auto' ? autoQuality : quality
  return (
    <Canvas
      dpr={q === 'low' ? [1, 1] : q === 'mid' ? [1, 1.5] : [1, 2]}
      camera={{ position: VOICE_CAMERAS.overview.pos, fov: 45, near: 0.05, far: 60 }}
      gl={{ antialias: q !== 'low', powerPreference: 'high-performance' }}
      onCreated={() => onReady?.()}
      onPointerMissed={() => useVoice.getState().select(null)}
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
