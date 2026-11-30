/**
 * Digital Twin stage 2 scene: a 3D scan studio. A real sneaker on a turntable, the
 * photo positions around it, and its hologram twin rebuilt from those photos — with
 * holes, glare, junk or blockiness that the student can see and fix.
 */
import { CameraControls, Html, PerformanceMonitor } from '@react-three/drei'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Bloom, EffectComposer } from '@react-three/postprocessing'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { Beacon } from '../../scene/GuideMarkers'
import { prefersReducedMotion } from '../../scene/interact'
import { bloomThreshold, SceneEnv, SignPlaque, surface, useLightScene } from '../../scene/sceneTheme'
import { canvasTexture, FONT } from '../../scene/textures'
import { currentLang } from '../../i18n/dom'
import { translate } from '../../i18n/translate'
import { useLab } from '../../store/lab'
import { DEVICE_INFO, type DeviceId } from '../engine/missions'
import { photoCount, reconstruct } from '../engine/scan'
import { useScan } from '../store'
import { useScanGuideView } from '../ui/guide'
import { scanView } from '../view'
import { SCAN_CAMERAS, type V3 } from './cameras'

const POS: Record<DeviceId, V3> = {
  shoe: [0, 0.98, 0],
  turntable: [0, 0.84, 0],
  phone: [0.95, 1.15, 0.6],
  lights: [-1.3, 1.6, 0.7],
  marker: [0.36, 0.87, 0.22],
  pc: [-2.3, 1.05, -1.5],
  twin: [2.3, 1.25, -0.6],
  customer: [-2.4, 1.6, -0.2],
}
const RINGS: Array<{ y: number; r: number }> = [
  { y: 1.2, r: 0.72 },
  { y: 0.93, r: 0.75 },
  { y: 1.55, r: 0.45 },
]
const coarse = () => typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)').matches
const now = () => performance.now()
const view = () => scanView(useScan.getState(), now())

/* ---------------- camera ---------------- */
function CameraRig() {
  const ref = useRef<CameraControls>(null)
  const camera = useScan((s) => s.camera)
  const aspect = useThree((s) => Math.round((s.size.width / Math.max(1, s.size.height)) * 10) / 10)
  useEffect(() => {
    ref.current?.setBoundary(new THREE.Box3(new THREE.Vector3(-3.9, 0.2, -2.3), new THREE.Vector3(6, 7, 16)))
  }, [])
  useEffect(() => {
    const c = ref.current
    if (!c) return
    const p = SCAN_CAMERAS[camera.preset]
    const k = Math.min(2.4, Math.max(1, 1.45 / Math.max(0.3, aspect)))
    const pos = p.pos.map((v, i) => p.target[i] + (v - p.target[i]) * k) as V3
    void c.setLookAt(...pos, ...p.target, !prefersReducedMotion())
  }, [camera, aspect])
  return <CameraControls ref={ref} makeDefault minDistance={0.6} maxDistance={18} maxPolarAngle={Math.PI / 2 - 0.05} smoothTime={0.35} />
}

/* ---------------- the sneaker (real one and its hologram twin) ---------------- */
interface ShoeLook {
  /** hologram material instead of real colours */
  holo?: boolean
  /** parts missing because no photo saw them */
  noTop?: boolean
  noSole?: boolean
  /** blocky low-poly model */
  low?: boolean
  glare?: boolean
  shadow?: boolean
}
function Sneaker({ holo, noTop, noSole, low, glare, shadow }: ShoeLook) {
  const seg = low ? 5 : 18
  const m = (col: string) =>
    holo ? <meshStandardMaterial color="#5eead4" emissive="#14b8a6" emissiveIntensity={0.5} transparent opacity={0.75} flatShading={low} /> : <meshStandardMaterial color={col} roughness={0.7} />
  return (
    <group>
      {/* sole */}
      {!noSole && (
        <mesh position={[0, 0.03, 0]} scale={[1, 0.28, 0.42]}>
          <capsuleGeometry args={[0.1, 0.36, seg / 3 + 2, seg]} />
          {m('#f8fafc')}
        </mesh>
      )}
      {noSole && (
        <mesh position={[0, 0.03, 0]} scale={[1, 0.28, 0.42]} rotation={[0, 0, 0]}>
          <capsuleGeometry args={[0.1, 0.36, seg / 3 + 2, seg]} />
          <meshBasicMaterial color="#5eead4" wireframe transparent opacity={0.35} />
        </mesh>
      )}
      {/* upper */}
      <mesh position={[-0.04, 0.1, 0]} rotation={[0, 0, Math.PI / 2]} scale={[0.75, 1, 0.8]}>
        <capsuleGeometry args={[0.09, 0.26, seg / 3 + 2, seg]} />
        {m('#ef4444')}
      </mesh>
      {/* toe cap */}
      <mesh position={[0.2, 0.06, 0]} scale={[1, 0.6, 0.8]}>
        <sphereGeometry args={[0.09, seg, seg / 2 + 2]} />
        {m('#f8fafc')}
      </mesh>
      {/* collar / opening — rebuilt only when photos looked from above */}
      {!noTop && (
        <mesh position={[-0.12, 0.19, 0]} rotation={[0, 0, -0.15]}>
          <torusGeometry args={[0.07, 0.02, seg / 3 + 3, seg]} />
          {m('#111827')}
        </mesh>
      )}
      {/* laces: melt into a blob on the low-poly model */}
      {low ? (
        <mesh position={[0.06, 0.17, 0]}>
          <boxGeometry args={[0.16, 0.03, 0.08]} />
          {m('#f1f5f9')}
        </mesh>
      ) : (
        [0, 1, 2, 3].map((i) => (
          <mesh key={i} position={[0.12 - i * 0.045, 0.175 + i * 0.006, 0]}>
            <boxGeometry args={[0.012, 0.01, 0.09]} />
            {m('#f1f5f9')}
          </mesh>
        ))
      )}
      {/* logo */}
      {!low && (
        <mesh position={[-0.02, 0.1, 0.073]}>
          <planeGeometry args={[0.12, 0.04]} />
          {holo ? <meshBasicMaterial color="#ccfbf1" transparent opacity={0.8} /> : <meshStandardMaterial color="#f8fafc" />}
        </mesh>
      )}
      {glare &&
        [
          [0.05, 0.12, 0.075],
          [-0.1, 0.09, 0.07],
        ].map((p, i) => (
          <mesh key={i} position={p as V3}>
            <circleGeometry args={[0.025, 12]} />
            <meshBasicMaterial color="#ffffff" toneMapped={false} />
          </mesh>
        ))}
      {shadow && (
        <mesh position={[0, 0.11, 0.074]}>
          <planeGeometry args={[0.2, 0.08]} />
          <meshBasicMaterial color="#0f172a" transparent opacity={0.7} />
        </mesh>
      )}
    </group>
  )
}

/* ---------------- studio ---------------- */
function Room() {
  const light = useLightScene()
  const backdrop = useScan((s) => s.cfg.backdrop)
  const sign = useMemo(
    () =>
      canvasTexture('scan-sign', 2048, 260, (g, w, h) => {
        g.textAlign = 'center'
        g.textBaseline = 'middle'
        g.shadowColor = '#2dd4bf'
        g.shadowBlur = 30
        g.fillStyle = '#ccfbf1'
        g.font = `800 112px ${FONT}`
        g.fillText('3D Scan Studio — Digital Twin', w / 2, h * 0.42)
        g.shadowBlur = 10
        g.font = `600 52px ${FONT}`
        g.fillStyle = '#99f6e4'
        g.fillText('สตูดิโอสแกนของจริงเป็นโมเดล 3 มิติด้วยมือถือ', w / 2, h * 0.84)
      }),
    [],
  )
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0.8]}>
        <planeGeometry args={[10, 8]} />
        <meshStandardMaterial color={surface(light, '#06141a', '#dfe7ea')} roughness={0.9} />
      </mesh>
      <mesh position={[0, 2, -2.42]}>
        <planeGeometry args={[10, 4]} />
        <meshStandardMaterial color={surface(light, '#0a1d24', '#eef5f6')} />
      </mesh>
      <mesh position={[-4.0, 2, 0.8]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[8, 4]} />
        <meshStandardMaterial color={surface(light, '#081a20', '#e6eef0')} />
      </mesh>
      {/* window (the sun option shines through here) */}
      <mesh position={[-3.98, 1.9, 0.2]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[1.6, 1.2]} />
        <meshBasicMaterial color={light ? '#bae6fd' : '#155e75'} toneMapped={false} />
      </mesh>
      <SignPlaque position={[0.3, 3.35, -2.405]} size={[5.2, 0.66]} />
      <mesh position={[0.3, 3.35, -2.39]}>
        <planeGeometry args={[5.2, 0.66]} />
        <meshBasicMaterial map={sign} transparent toneMapped={false} />
      </mesh>
      {/* shooting table */}
      <mesh position={[0, 0.4, 0]}>
        <boxGeometry args={[1.6, 0.8, 1.0]} />
        <meshStandardMaterial color={light ? '#94a3b8' : '#1e293b'} />
      </mesh>
      {backdrop === 'plain' ? (
        // white sweep behind the turntable
        <mesh position={[0, 1.25, -0.55]}>
          <cylinderGeometry args={[0.9, 0.9, 0.9, 24, 1, true, Math.PI * 0.75, Math.PI * 0.5]} />
          <meshStandardMaterial color="#f8fafc" side={THREE.DoubleSide} />
        </mesh>
      ) : (
        // clutter on the table
        <group>
          <mesh position={[-0.55, 0.88, 0.25]}>
            <cylinderGeometry args={[0.06, 0.05, 0.16, 16]} />
            <meshStandardMaterial color="#f59e0b" />
          </mesh>
          <mesh position={[0.55, 0.81, -0.25]} rotation={[0, 0.6, 0]}>
            <boxGeometry args={[0.3, 0.02, 0.22]} />
            <meshStandardMaterial color="#e2e8f0" />
          </mesh>
          <mesh position={[-0.45, 0.81, -0.3]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.008, 0.008, 0.16, 6]} />
            <meshStandardMaterial color="#2563eb" />
          </mesh>
        </group>
      )}
      {/* computer desk */}
      <group position={[-2.3, 0, -1.6]}>
        <mesh position={[0, 0.74, 0]}>
          <boxGeometry args={[1.4, 0.05, 0.7]} />
          <meshStandardMaterial color={light ? '#cbd5e1' : '#1e293b'} />
        </mesh>
        <mesh position={[0, 0.37, 0]}>
          <boxGeometry args={[1.3, 0.72, 0.05]} />
          <meshStandardMaterial color="#334155" />
        </mesh>
      </group>
      {/* hologram pedestal */}
      <mesh position={[POS.twin[0], 0.35, POS.twin[2]]}>
        <cylinderGeometry args={[0.45, 0.5, 0.7, 32]} />
        <meshStandardMaterial color={light ? '#94a3b8' : '#0f172a'} metalness={0.5} />
      </mesh>
      <mesh position={[POS.twin[0], 0.71, POS.twin[2]]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.32, 0.42, 40]} />
        <meshBasicMaterial color="#2dd4bf" toneMapped={false} />
      </mesh>
    </group>
  )
}

/** Light used while shooting: flash on the phone, hard sun from the window, or two softboxes. */
function ShootLights() {
  const lighting = useScan((s) => s.cfg.lighting)
  return (
    <group>
      {lighting === 'sun' && <directionalLight position={[-6, 3, 0.2]} intensity={3} color="#fff7ed" />}
      {lighting === 'flash' && <pointLight position={[POS.phone[0], POS.phone[1], POS.phone[2]]} intensity={6} distance={3} color="#ffffff" />}
      {[POS.lights, [1.4, 1.6, -0.4] as V3].map((p, i) => (
        <group key={i} position={p} rotation={[0, i === 0 ? -0.8 : 0.9, 0]}>
          <mesh>
            <boxGeometry args={[0.5, 0.5, 0.08]} />
            <meshStandardMaterial color="#1f2937" />
          </mesh>
          <mesh position={[0, 0, 0.05]}>
            <planeGeometry args={[0.44, 0.44]} />
            <meshBasicMaterial color={lighting === 'softbox' ? '#fefce8' : '#475569'} toneMapped={false} />
          </mesh>
          {lighting === 'softbox' && <pointLight position={[0, 0, 0.4]} intensity={2} distance={4} color="#fff7ed" />}
          <mesh position={[0, -0.8, -0.05]}>
            <cylinderGeometry args={[0.015, 0.015, 1.6, 6]} />
            <meshStandardMaterial color="#334155" />
          </mesh>
        </group>
      ))}
    </group>
  )
}

function Turntable() {
  const spin = useRef<THREE.Group>(null)
  const marker = useScan((s) => s.cfg.scaleMarker)
  useFrame((_, dt) => {
    const v = view()
    if (spin.current && v.shooting !== null && !prefersReducedMotion()) spin.current.rotation.y += dt * 2.4
  })
  const markerTex = useMemo(
    () =>
      canvasTexture('scan-marker', 256, 256, (g, w) => {
        g.fillStyle = '#fff'
        g.fillRect(0, 0, w, w)
        g.fillStyle = '#111'
        for (let x = 0; x < 8; x++) for (let y = 0; y < 8; y++) if ((x + y) % 2) g.fillRect(x * 32, y * 32, 32, 32)
      }),
    [],
  )
  return (
    <group>
      <group ref={spin} position={POS.turntable}>
        <mesh>
          <cylinderGeometry args={[0.34, 0.36, 0.05, 40]} />
          <meshStandardMaterial color="#e2e8f0" />
        </mesh>
        <group position={[0, 0.14, 0]} scale={1.6}>
          <Sneaker />
        </group>
      </group>
      {marker && (
        <mesh position={POS.marker} rotation={[-Math.PI / 2, 0, 0.3]}>
          <planeGeometry args={[0.16, 0.16]} />
          <meshBasicMaterial map={markerTex} />
        </mesh>
      )}
    </group>
  )
}

/** Where every photo was taken: cyan dots (red = the AI could not place that photo). The phone flies the rings while shooting. */
function PhotoRings() {
  const ref = useRef<THREE.InstancedMesh>(null)
  const phone = useRef<THREE.Group>(null)
  const MAX = 3 * 36
  const col = useMemo(() => new THREE.Color(), [])
  useEffect(() => {
    const m = ref.current
    if (!m) return
    for (let i = 0; i < MAX; i++) m.setColorAt(i, col.set('#22d3ee'))
    ;(m.material as THREE.Material).needsUpdate = true
  }, [MAX, col])
  useFrame(() => {
    const s = useScan.getState()
    const v = view()
    const c = s.cfg
    const r = reconstruct(c)
    const total = photoCount(c)
    const shown = v.shooting === null ? total : Math.floor(total * v.shooting)
    const lost = r.lostPhotos
    const m = ref.current
    if (!m) return
    const o = new THREE.Object3D()
    let k = 0
    for (let ring = 0; ring < c.rings; ring++) {
      const { y, r: rad } = RINGS[ring]
      for (let i = 0; i < c.photosPerRing; i++) {
        const a = (i / c.photosPerRing) * Math.PI * 2
        o.position.set(Math.cos(a) * rad, y, Math.sin(a) * rad)
        o.scale.setScalar(k < shown ? 1 : 0.0001)
        o.updateMatrix()
        m.setMatrixAt(k, o.matrix)
        // spread the unmatched photos evenly so they show as red gaps
        m.setColorAt(k, col.set(lost && k % Math.max(1, Math.round(total / lost)) === 0 ? '#ef4444' : '#22d3ee'))
        if (phone.current && k === Math.max(0, shown - 1)) {
          phone.current.position.set(Math.cos(a) * (rad + 0.12), y, Math.sin(a) * (rad + 0.12))
          phone.current.lookAt(0, y, 0)
        }
        k++
      }
    }
    for (; k < MAX; k++) {
      o.scale.setScalar(0.0001)
      o.updateMatrix()
      m.setMatrixAt(k, o.matrix)
    }
    m.instanceMatrix.needsUpdate = true
    if (m.instanceColor) m.instanceColor.needsUpdate = true
    if (phone.current && v.shooting === null) {
      phone.current.position.set(POS.phone[0], POS.phone[1], POS.phone[2])
      phone.current.lookAt(0, 1.0, 0)
    }
  })
  return (
    <group>
      <instancedMesh ref={ref} args={[undefined, undefined, MAX]} raycast={() => null}>
        <sphereGeometry args={[0.018, 8, 6]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
      <group ref={phone}>
        <mesh>
          <boxGeometry args={[0.08, 0.16, 0.01]} />
          <meshStandardMaterial color="#0f172a" />
        </mesh>
        <mesh position={[0, 0.05, -0.006]}>
          <circleGeometry args={[0.012, 12]} />
          <meshBasicMaterial color="#22d3ee" toneMapped={false} />
        </mesh>
      </group>
    </group>
  )
}

/** The rebuilt model as a hologram, showing exactly what went wrong. */
function Twin() {
  const c = useScan((s) => s.cfg)
  const r = reconstruct(c)
  const spin = useRef<THREE.Group>(null)
  useFrame((_, dt) => {
    if (spin.current && !prefersReducedMotion()) spin.current.rotation.y += dt * 0.5
  })
  return (
    <group position={POS.twin}>
      <group ref={spin}>
        <group scale={2.2} position={[0, -0.35, 0]}>
          <Sneaker holo noTop={c.rings < 3} noSole={c.rings < 2} low={c.detail === 'low'} glare={c.lighting === 'flash'} shadow={c.lighting === 'sun'} />
        </group>
        {r.junk &&
          [
            [0.4, -0.2, 0.2],
            [-0.35, -0.25, -0.15],
            [0.25, -0.3, -0.3],
          ].map((p, i) => (
            <mesh key={i} position={p as V3} rotation={[i, i * 2, 0]}>
              <boxGeometry args={[0.07, 0.04, 0.05]} />
              <meshStandardMaterial color="#f59e0b" transparent opacity={0.7} />
            </mesh>
          ))}
      </group>
    </group>
  )
}

/** The customer's phone with the shop app: replays the five customers. */
function CustomerPhone() {
  const { tex, draw } = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 360
    c.height = 640
    const g = c.getContext('2d')!
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    // translate the whole line first: measuring Thai prefixes one letter at a time would miss the dictionary
    const wrap = (text: string, x: number, y: number, max: number, lh: number) => {
      let line = ''
      for (const ch of currentLang() === 'en' ? translate(text) : text) {
        if (g.measureText(line + ch).width > max) {
          g.fillText(line, x, y)
          y += lh
          line = ch
        } else line += ch
      }
      g.fillText(line, x, y)
    }
    const draw = () => {
      const s = useScan.getState()
      const v = scanView(s, now())
      g.fillStyle = '#0f172a'
      g.fillRect(0, 0, c.width, c.height)
      g.fillStyle = '#ccfbf1'
      g.font = `800 28px ${FONT}`
      g.fillText('👟 NOVA Sneakers', 20, 50)
      g.fillStyle = '#1e293b'
      g.fillRect(20, 76, 320, 260)
      g.font = `800 120px ${FONT}`
      g.fillText('👟', 110, 250)
      g.fillStyle = '#94a3b8'
      g.font = `600 18px ${FONT}`
      g.fillText(`โมเดล 3D · ${v.result.fileMb} MB`, 28, 320)
      if (v.step) {
        g.fillStyle = '#e2e8f0'
        g.font = `700 22px ${FONT}`
        wrap(`${v.step.icon} ${v.step.th}`, 20, 380, 320, 30)
        if (v.ok !== null) {
          g.fillStyle = v.ok ? '#86efac' : '#fca5a5'
          g.font = `800 64px ${FONT}`
          g.fillText(v.ok ? '✓' : '✗', 150, 520)
          if (v.step.id === 'ar' && !v.ok) {
            g.font = `700 20px ${FONT}`
            g.fillText('รองเท้าใหญ่เท่าโซฟา!', 80, 580)
          }
        }
      } else {
        g.fillStyle = '#e2e8f0'
        g.font = `700 22px ${FONT}`
        wrap('🔄 หมุนดู 3D   🪄 ลองวางด้วย AR', 20, 380, 320, 30)
        const r = s.testResults
        g.fillStyle = r && r.score === r.total ? '#86efac' : '#fbbf24'
        g.font = `800 40px ${FONT}`
        g.fillText(r ? `ลูกค้าพอใจ ${r.score}/${r.total}` : 'รอทดสอบ', 20, 480)
      }
      t.needsUpdate = true
    }
    draw()
    return { tex: t, draw }
  }, [])
  const acc = useRef(0)
  const grp = useRef<THREE.Group>(null)
  useFrame(({ clock }, dt) => {
    if (grp.current && !prefersReducedMotion()) grp.current.position.y = POS.customer[1] + Math.sin(clock.elapsedTime * 1.2) * 0.03
    acc.current += dt
    if (acc.current < 0.12) return
    acc.current = 0
    draw()
  })
  return (
    <group ref={grp} position={POS.customer} rotation={[0, 0.35, 0]}>
      <mesh position={[0, 0, -0.02]}>
        <boxGeometry args={[0.6, 1.08, 0.03]} />
        <meshStandardMaterial color="#020617" />
      </mesh>
      <mesh>
        <planeGeometry args={[0.54, 0.96]} />
        <meshBasicMaterial map={tex} toneMapped={false} />
      </mesh>
    </group>
  )
}

/** The computer: shows the point cloud count while rebuilding. */
function Pc() {
  const { tex, draw } = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 512
    c.height = 300
    const g = c.getContext('2d')!
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    const draw = () => {
      const s = useScan.getState()
      const v = scanView(s, now())
      g.fillStyle = '#042f2e'
      g.fillRect(0, 0, c.width, c.height)
      g.fillStyle = '#5eead4'
      g.font = `800 30px ${FONT}`
      g.fillText('AI Photogrammetry', 20, 44)
      g.font = `600 22px ${FONT}`
      g.fillStyle = '#ccfbf1'
      g.fillText(`รูป ${photoCount(s.cfg)} รูป · ต่อไม่ติด ${v.result.lostPhotos}`, 20, 94)
      g.fillText(`ผิวครบ ${Math.round(v.result.coverage * 100)}%`, 20, 134)
      g.fillText(`${v.result.tris.toLocaleString()} สามเหลี่ยม · ${v.result.fileMb} MB`, 20, 174)
      // point cloud sparkle
      for (let i = 0; i < 80; i++) {
        g.fillStyle = `rgba(94,234,212,${0.3 + ((i * 37) % 7) / 10})`
        g.fillRect(300 + ((i * 53) % 190), 200 + ((i * 29) % 80), 3, 3)
      }
      t.needsUpdate = true
    }
    draw()
    return { tex: t, draw }
  }, [])
  const acc = useRef(0)
  useFrame((_, dt) => {
    acc.current += dt
    if (acc.current < 0.3) return
    acc.current = 0
    draw()
  })
  return (
    <group position={POS.pc}>
      <mesh position={[0, 0, -0.03]}>
        <boxGeometry args={[0.9, 0.55, 0.04]} />
        <meshStandardMaterial color="#0f172a" />
      </mesh>
      <mesh>
        <planeGeometry args={[0.86, 0.5]} />
        <meshBasicMaterial map={tex} toneMapped={false} />
      </mesh>
    </group>
  )
}

/* ---------------- tap targets, arrows ---------------- */
function Targets() {
  const sel = useScan((s) => s.selection)
  const big = coarse()
  const R: Partial<Record<DeviceId, number>> = { shoe: 0.25, turntable: 0.38, phone: 0.15, lights: 0.32, marker: 0.12, pc: 0.45, twin: 0.55, customer: 0.6 }
  return (
    <group>
      {(Object.keys(POS) as DeviceId[]).map((d) => (
        <group key={d} position={POS[d]}>
          <mesh
            onClick={(e) => {
              if (e.delta > 8) return
              e.stopPropagation()
              useScan.getState().select(d)
            }}
          >
            <sphereGeometry args={[(R[d] ?? 0.3) * (big ? 1.25 : 1), 12, 10]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          </mesh>
          {sel === d && (
            <Html position={[0, (R[d] ?? 0.3) + 0.12, 0]} center zIndexRange={[9, 0]} style={{ pointerEvents: 'none' }}>
              <div className="whitespace-nowrap rounded-md border border-teal-300/70 bg-slate-950/85 px-1.5 py-0.5 text-[10px] font-semibold text-teal-100">{DEVICE_INFO[d].nameTh}</div>
            </Html>
          )}
        </group>
      ))}
    </group>
  )
}

function GuideBeacon() {
  const g = useScanGuideView((s) => s.g)
  const d = g?.current?.device
  if (!d) return null
  const p = POS[d]
  const lift: Partial<Record<DeviceId, number>> = { shoe: 0.4, turntable: 0.5, phone: 0.2, lights: 0.4, marker: 0.15, pc: 0.45, twin: 0.65, customer: 0.7 }
  return <Beacon pos={[p[0], p[1] + (lift[d] ?? 0.3), p[2] + 0.05]} scale={d === 'twin' || d === 'customer' || d === 'pc' ? 1.0 : 0.7} />
}

/* ---------------- scene ---------------- */
function Content({ quality }: { quality: 'low' | 'mid' | 'high' }) {
  const light = useLightScene()
  return (
    <>
      <SceneEnv bg="#04121a" fog={[12, 28]} sky="#ccfbf1" ground="#0f2733" hemi={1.0} amb={0.4} />
      <directionalLight position={[2, 6, 5]} intensity={1.1} />
      <Room />
      <ShootLights />
      <Turntable />
      <PhotoRings />
      <Twin />
      <CustomerPhone />
      <Pc />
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

export default function ScanScene({ onReady }: { onReady?: () => void }) {
  const quality = useLab((s) => s.quality)
  const autoQuality = useLab((s) => s.autoQuality)
  const setAutoQuality = useLab((s) => s.setAutoQuality)
  const q = quality === 'auto' ? autoQuality : quality
  return (
    <Canvas
      dpr={q === 'low' ? [1, 1] : q === 'mid' ? [1, 1.5] : [1, 2]}
      camera={{ position: SCAN_CAMERAS.overview.pos, fov: 45, near: 0.05, far: 60 }}
      gl={{ antialias: q !== 'low', powerPreference: 'high-performance' }}
      onCreated={() => onReady?.()}
      onPointerMissed={() => useScan.getState().select(null)}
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
