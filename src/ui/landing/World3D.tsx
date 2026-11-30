/**
 * The 3D world behind the home page: five floating lab "islands" (one per career) in a ring
 * around a glowing core. Scrolling the page flies the camera from station to station
 * (prologue → room 1…5 → 4-year journey → finale). Lazy-loaded; original low-poly art only.
 */
import { PerformanceMonitor } from '@react-three/drei'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Bloom, EffectComposer } from '@react-three/postprocessing'
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react'
import * as THREE from 'three'
import { useLab } from '../../store/lab'
import type { RoomId } from './RoomArt'
import { STATIONS, world } from './worldState'

export interface WorldRoom {
  id: RoomId
  accent: string
  label: string
}

const R = 16
const ang = (i: number) => (i * Math.PI * 2) / 5
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
const islandPos = (i: number) => v(R * Math.sin(ang(i)), 0, R * Math.cos(ang(i)))
const speed = () => (world.reduce ? 0.25 : 1)
const clamp01 = (x: number) => Math.max(0, Math.min(1, x))
const easeOut = (x: number) => 1 - Math.pow(1 - clamp01(x), 3)

/** camera position and look-at target for every station */
function stations(portrait: boolean) {
  const pos: THREE.Vector3[] = []
  const tgt: THREE.Vector3[] = []
  pos.push(portrait ? v(0, 17, 56) : v(0, 9, 42))
  tgt.push(portrait ? v(0, 6.5, 0) : v(0, 4.5, 0))
  for (let i = 0; i < 5; i++) {
    const P = islandPos(i)
    const u = P.clone().normalize()
    const right = v(Math.cos(ang(i)), 0, -Math.sin(ang(i)))
    if (portrait) {
      pos.push(P.clone().addScaledVector(u, 15).add(v(0, 7, 0)))
      tgt.push(P.clone().add(v(0, -2.6, 0)))
    } else {
      // copy sits left on even rooms, right on odd ones: put the island on the other side
      const side = i % 2 === 0 ? -1 : 1
      // swing sideways so the core falls out of frame behind the copy side
      pos.push(P.clone().addScaledVector(u, 13).addScaledVector(right, side * 9.5).add(v(0, 6.5, 0)))
      tgt.push(P.clone().addScaledVector(right, side * 5).add(v(0, 1.6, 0)))
    }
  }
  pos.push(portrait ? v(0, 50, 12) : v(0, 32, 17))
  tgt.push(v(0, 0, 0))
  pos.push(portrait ? v(0, 19, 60) : v(0, 12, 47))
  tgt.push(portrait ? v(0, 4, 0) : v(0, 2.5, 0))
  return { pos, tgt }
}

const INTRO = v(0, 20, 38)

function Rig() {
  const { camera, size } = useThree()
  const portrait = size.width / size.height < 0.9
  const curves = useMemo(() => {
    const st = stations(portrait)
    return { pc: new THREE.CatmullRomCurve3(st.pos, false, 'centripetal'), tc: new THREE.CatmullRomCurve3(st.tgt, false, 'centripetal') }
  }, [portrait])
  useEffect(() => {
    const cam = camera as THREE.PerspectiveCamera
    cam.fov = portrait ? 58 : 45
    cam.updateProjectionMatrix()
  }, [portrait, camera])
  const sd = useRef(world.s)
  const m = useRef({ x: 0, y: 0 })
  const p = useMemo(() => new THREE.Vector3(), [])
  const tg = useMemo(() => new THREE.Vector3(), [])
  useFrame((st, dt) => {
    const k = 1 - Math.exp(-Math.min(dt, 0.1) * (world.reduce ? 12 : 3.2))
    sd.current += (world.s - sd.current) * k
    m.current.x += (world.px - m.current.x) * k
    m.current.y += (world.py - m.current.y) * k
    const u = clamp01(sd.current / (STATIONS - 1))
    curves.pc.getPoint(u, p)
    curves.tc.getPoint(u, tg)
    if (!world.reduce) {
      const t = st.clock.elapsedTime
      p.addScaledVector(INTRO, 1 - easeOut(t / 3.6))
      p.x += m.current.x * 0.9
      p.y += -m.current.y * 0.6 + Math.sin(t * 0.4) * 0.15
    }
    camera.position.copy(p)
    camera.lookAt(tg)
  })
  return null
}

// ---------------------------------------------------------------- shared bits

function Neon({ color, opacity = 1 }: { color: string; opacity?: number }) {
  return <meshBasicMaterial color={color} toneMapped={false} transparent={opacity < 1} opacity={opacity} />
}
function Metal({ color = '#141a3a', rough = 0.4 }: { color?: string; rough?: number }) {
  return <meshStandardMaterial color={color} metalness={0.6} roughness={rough} />
}

/** small glowing dots that travel along a curve, like data packets */
function Flow({ curve, count, color, rate = 0.35, size = 0.09 }: { curve: THREE.Curve<THREE.Vector3>; count: number; color: string; rate?: number; size?: number }) {
  const ref = useRef<THREE.InstancedMesh>(null)
  const dummy = useMemo(() => new THREE.Object3D(), [])
  const pt = useMemo(() => new THREE.Vector3(), [])
  useFrame((st) => {
    const mesh = ref.current
    if (!mesh) return
    const t = st.clock.elapsedTime * rate * speed()
    for (let i = 0; i < count; i++) {
      const f = (t + i / count) % 1
      curve.getPoint(f, pt)
      dummy.position.copy(pt)
      dummy.scale.setScalar(0.6 + Math.sin(f * Math.PI) * 0.8)
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
    }
    mesh.instanceMatrix.needsUpdate = true
  })
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, count]} frustumCulled={false}>
      <sphereGeometry args={[size, 8, 8]} />
      <Neon color={color} />
    </instancedMesh>
  )
}

function useLabel(text: string, color: string) {
  const tex = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 1024
    c.height = 192
    const g = c.getContext('2d')!
    g.font = '800 88px "Noto Sans Thai", system-ui, sans-serif'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.shadowColor = color
    g.shadowBlur = 30
    g.fillStyle = '#ffffff'
    g.fillText(text, 512, 100, 1000)
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    return t
  }, [text, color])
  useEffect(() => () => tex.dispose(), [tex])
  return tex
}

/** hexagonal floating platform every lab stands on, with a neon rim */
function Base({ accent, glow }: { accent: string; glow: RefObject<THREE.MeshBasicMaterial | null> }) {
  return (
    <group>
      <mesh position={[0, -0.25, 0]}>
        <cylinderGeometry args={[4.4, 4.6, 0.5, 6]} />
        <Metal color="#0e1433" rough={0.3} />
      </mesh>
      <mesh position={[0, -1.1, 0]}>
        <cylinderGeometry args={[4.6, 2.2, 1.2, 6]} />
        <Metal color="#090d24" />
      </mesh>
      <mesh position={[0, 0.012, 0]} rotation={[-Math.PI / 2, 0, Math.PI / 2]}>
        <ringGeometry args={[4.12, 4.4, 6]} />
        <meshBasicMaterial ref={glow} color={accent} toneMapped={false} transparent opacity={0.7} />
      </mesh>
      <mesh position={[0, -1.75, 0]} rotation={[Math.PI / 2, 0, Math.PI / 2]}>
        <ringGeometry args={[0.6, 2.1, 6]} />
        <Neon color={accent} opacity={0.35} />
      </mesh>
    </group>
  )
}

function Island({ i, room, children }: { i: number; room: WorldRoom; children: ReactNode }) {
  const g = useRef<THREE.Group>(null)
  const light = useRef<THREE.PointLight>(null)
  const glow = useRef<THREE.MeshBasicMaterial>(null)
  const label = useLabel(room.label, room.accent)
  const P = useMemo(() => islandPos(i), [i])
  useFrame((st) => {
    const t = st.clock.elapsedTime
    const near = clamp01(1 - Math.abs(world.s - (i + 1)))
    if (g.current) {
      const rise = world.reduce ? 1 : easeOut((t - 0.5 - i * 0.2) / 1.6)
      g.current.position.y = -12 * (1 - rise) + Math.sin(t * 0.7 + i) * 0.18
    }
    if (light.current) light.current.intensity = 14 + 46 * near
    if (glow.current) glow.current.opacity = 0.45 + 0.55 * near
  })
  return (
    <group position={P} rotation={[0, ang(i), 0]}>
      <group ref={g}>
        <Base accent={room.accent} glow={glow} />
        {children}
        <pointLight ref={light} color={room.accent} position={[0, 4.5, 2.5]} distance={16} decay={1.6} />
        <sprite position={[0, 6.1, 0]} scale={[5.6, 1.05, 1]}>
          <spriteMaterial map={label} transparent depthWrite={false} toneMapped={false} />
        </sprite>
      </group>
    </group>
  )
}

// ---------------------------------------------------------------- 01 AIoT: circuit board that thinks

function AiotLab({ accent }: { accent: string }) {
  const chip = useRef<THREE.MeshBasicMaterial>(null)
  const leds = useRef<(THREE.MeshBasicMaterial | null)[]>([])
  const cloud = useRef<THREE.Mesh>(null)
  const rise = useMemo(() => new THREE.LineCurve3(v(0, 0.6, 0), v(0, 3.4, 0)), [])
  const LED = ['#f43f5e', '#22c55e', '#38bdf8']
  useFrame((st) => {
    const t = st.clock.elapsedTime * speed()
    if (chip.current) chip.current.color.setHSL(0.52, 1, 0.45 + Math.sin(t * 3) * 0.15)
    leds.current.forEach((m, k) => {
      if (m) m.opacity = 0.25 + 0.75 * Math.max(0, Math.sin(t * 2.4 - k * 1.2))
    })
    if (cloud.current) {
      cloud.current.rotation.y = t * 0.5
      cloud.current.rotation.x = t * 0.3
    }
  })
  const traces: [number, number, number, number][] = [
    [-1.6, 0.4, 1.8, 0.06],
    [1.6, -0.4, 1.8, 0.06],
    [-0.9, -1.0, 0.06, 1.2],
    [0.9, 1.0, 0.06, 1.2],
    [-2.0, -0.9, 0.06, 1.0],
    [2.0, 0.9, 0.06, 1.0],
  ]
  return (
    <group>
      <mesh position={[0, 0.12, 0]}>
        <boxGeometry args={[5.4, 0.2, 3.6]} />
        <meshStandardMaterial color="#0b3b2e" metalness={0.3} roughness={0.5} />
      </mesh>
      {traces.map(([x, z, w, d], k) => (
        <mesh key={k} position={[x, 0.235, z]}>
          <boxGeometry args={[w, 0.02, d]} />
          <Neon color={accent} opacity={0.75} />
        </mesh>
      ))}
      <mesh position={[0, 0.4, 0]}>
        <boxGeometry args={[1.4, 0.32, 1.4]} />
        <Metal color="#0a0a12" />
      </mesh>
      <mesh position={[0, 0.565, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.8, 0.8]} />
        <meshBasicMaterial ref={chip} color={accent} toneMapped={false} />
      </mesh>
      {[0, 1, 2, 3].map((side) =>
        [-0.45, -0.22, 0, 0.22, 0.45].map((o, k) => (
          <mesh key={`${side}-${k}`} position={side < 2 ? [o, 0.3, side === 0 ? 0.78 : -0.78] : [side === 2 ? 0.78 : -0.78, 0.3, o]}>
            <boxGeometry args={[0.08, 0.06, 0.08]} />
            <meshStandardMaterial color="#cbd5e1" metalness={1} roughness={0.2} />
          </mesh>
        )),
      )}
      {LED.map((c, k) => (
        <group key={c} position={[-2.0 + k * 0.5, 0.25, 1.25]}>
          <mesh position={[0, 0.25, 0]}>
            <sphereGeometry args={[0.17, 16, 16]} />
            <meshBasicMaterial ref={(m) => void (leds.current[k] = m)} color={c} toneMapped={false} transparent />
          </mesh>
          <mesh position={[0, 0.08, 0]}>
            <cylinderGeometry args={[0.17, 0.17, 0.18, 16]} />
            <meshStandardMaterial color={c} transparent opacity={0.5} />
          </mesh>
        </group>
      ))}
      <mesh position={[1.9, 0.6, 1.0]}>
        <boxGeometry args={[0.6, 0.75, 0.35]} />
        <meshStandardMaterial color="#38bdf8" roughness={0.6} />
      </mesh>
      <mesh position={[1.9, 0.6, 1.18]}>
        <planeGeometry args={[0.4, 0.5]} />
        <meshStandardMaterial color="#e0f2fe" />
      </mesh>
      <mesh ref={cloud} position={[0, 3.7, 0]}>
        <icosahedronGeometry args={[0.85, 1]} />
        <meshBasicMaterial color={accent} wireframe toneMapped={false} />
      </mesh>
      <Flow curve={rise} count={6} color={accent} rate={0.45} size={0.1} />
    </group>
  )
}

// ---------------------------------------------------------------- 02 AV: stage, moving lights, LED wall

function AvLab({ accent }: { accent: string }) {
  const heads = useRef<(THREE.Group | null)[]>([])
  const wall = useRef<THREE.InstancedMesh>(null)
  const COLS = 10
  const ROWS = 6
  const dummy = useMemo(() => new THREE.Object3D(), [])
  const col = useMemo(() => new THREE.Color(), [])
  useLayoutEffect(() => {
    const m = wall.current
    if (!m) return
    for (let r = 0; r < ROWS; r++)
      for (let c = 0; c < COLS; c++) {
        dummy.position.set(-2.25 + c * 0.5, 0.75 + r * 0.5, -1.35)
        dummy.updateMatrix()
        m.setMatrixAt(r * COLS + c, dummy.matrix)
        m.setColorAt(r * COLS + c, col.set('#000'))
      }
    m.instanceMatrix.needsUpdate = true
  }, [dummy, col])
  useFrame((st) => {
    const t = st.clock.elapsedTime * speed()
    heads.current.forEach((h, k) => {
      if (h) {
        h.rotation.z = Math.sin(t * 0.9 + k * 1.3) * 0.55
        h.rotation.x = Math.cos(t * 0.7 + k) * 0.3
      }
    })
    const m = wall.current
    if (!m) return
    for (let r = 0; r < ROWS; r++)
      for (let c = 0; c < COLS; c++) {
        const w = Math.sin(c * 0.6 - t * 2.2 + Math.sin(r * 0.5 + t) * 1.5)
        col.setHSL((0.78 + c * 0.02 + t * 0.03) % 1, 1, 0.25 + 0.3 * (w * 0.5 + 0.5))
        col.multiplyScalar(1.6)
        m.setColorAt(r * COLS + c, col)
      }
    if (m.instanceColor) m.instanceColor.needsUpdate = true
  })
  const BEAMS = [accent, '#22d3ee', '#fbbf24']
  return (
    <group>
      <mesh position={[0, 0.16, 0]}>
        <boxGeometry args={[6.2, 0.32, 3.4]} />
        <Metal color="#111327" />
      </mesh>
      <instancedMesh ref={wall} args={[undefined, undefined, COLS * ROWS]}>
        <boxGeometry args={[0.44, 0.44, 0.06]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
      {[-3, 3].map((x) => (
        <mesh key={x} position={[x, 2.0, -0.4]}>
          <boxGeometry args={[0.16, 3.7, 0.16]} />
          <meshStandardMaterial color="#9ca3af" metalness={0.9} roughness={0.3} />
        </mesh>
      ))}
      <mesh position={[0, 3.85, -0.4]}>
        <boxGeometry args={[6.2, 0.16, 0.16]} />
        <meshStandardMaterial color="#9ca3af" metalness={0.9} roughness={0.3} />
      </mesh>
      {BEAMS.map((c, k) => (
        <group key={k} position={[-2 + k * 2, 3.7, -0.2]} ref={(g) => void (heads.current[k] = g)}>
          <mesh>
            <boxGeometry args={[0.34, 0.3, 0.34]} />
            <Metal color="#1f2937" />
          </mesh>
          <mesh position={[0, -1.75, 0]}>
            <coneGeometry args={[0.95, 3.4, 24, 1, true]} />
            <meshBasicMaterial color={c} transparent opacity={0.17} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} toneMapped={false} />
          </mesh>
          <mesh position={[0, -0.18, 0]}>
            <sphereGeometry args={[0.1, 8, 8]} />
            <Neon color={c} />
          </mesh>
        </group>
      ))}
      {[-2.5, 2.5].map((x) => (
        <group key={x} position={[x, 1.05, 0.9]}>
          <mesh>
            <boxGeometry args={[0.85, 1.5, 0.7]} />
            <Metal color="#0b0b12" rough={0.7} />
          </mesh>
          {[0.35, -0.25].map((y, k) => (
            <mesh key={k} position={[0, y, 0.36]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[k ? 0.3 : 0.16, k ? 0.3 : 0.16, 0.04, 20]} />
              <meshStandardMaterial color="#374151" metalness={0.5} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  )
}

// ---------------------------------------------------------------- 03 Digital twin: robot arm and its hologram

function Arm({ ghost, accent }: { ghost?: boolean; accent: string }) {
  const j1 = useRef<THREE.Group>(null)
  const j2 = useRef<THREE.Group>(null)
  const j3 = useRef<THREE.Group>(null)
  useFrame((st) => {
    const t = st.clock.elapsedTime * speed()
    if (j1.current) j1.current.rotation.y = Math.sin(t * 0.6) * 0.9
    if (j2.current) j2.current.rotation.z = -0.45 + Math.sin(t * 0.9) * 0.35
    if (j3.current) j3.current.rotation.z = 1.0 + Math.sin(t * 1.1 + 1) * 0.45
  })
  const mat = () => (ghost ? <meshBasicMaterial color={accent} wireframe toneMapped={false} /> : <meshStandardMaterial color="#cbd5e1" metalness={0.75} roughness={0.28} />)
  return (
    <group>
      <mesh position={[0, 0.18, 0]}>
        <cylinderGeometry args={[0.6, 0.75, 0.36, 20]} />
        {mat()}
      </mesh>
      <group ref={j1} position={[0, 0.36, 0]}>
        <mesh position={[0, 0.2, 0]}>
          <cylinderGeometry args={[0.36, 0.42, 0.4, 16]} />
          {mat()}
        </mesh>
        <group ref={j2} position={[0, 0.45, 0]}>
          <mesh position={[0, 0.75, 0]}>
            <boxGeometry args={[0.3, 1.5, 0.3]} />
            {mat()}
          </mesh>
          <group ref={j3} position={[0, 1.5, 0]}>
            <mesh>
              <sphereGeometry args={[0.22, 14, 14]} />
              {mat()}
            </mesh>
            <mesh position={[0, 0.6, 0]}>
              <boxGeometry args={[0.22, 1.2, 0.22]} />
              {mat()}
            </mesh>
            <mesh position={[0, 1.25, 0]}>
              <boxGeometry args={[0.55, 0.12, 0.22]} />
              {mat()}
            </mesh>
          </group>
        </group>
      </group>
    </group>
  )
}

function TwinLab({ accent }: { accent: string }) {
  const ring = useRef<THREE.Mesh>(null)
  const arc = useMemo(() => new THREE.QuadraticBezierCurve3(v(-1.7, 1.6, 0.3), v(0, 3.4, 0.6), v(1.7, 1.6, 0.3)), [])
  useFrame((st) => {
    const t = st.clock.elapsedTime * speed()
    if (ring.current) ring.current.position.y = 0.2 + ((t * 0.5) % 1) * 3.2
  })
  return (
    <group>
      <group position={[-1.7, 0, 0]}>
        <mesh position={[0, 0.1, 0]}>
          <cylinderGeometry args={[1.1, 1.2, 0.2, 6]} />
          <Metal color="#1e293b" />
        </mesh>
        <group position={[0, 0.2, 0]}>
          <Arm accent={accent} />
        </group>
      </group>
      <group position={[1.7, 0, 0]}>
        {[0.45, 0.8, 1.15].map((r) => (
          <mesh key={r} position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[r, r + 0.025, 48]} />
            <Neon color={accent} opacity={0.6} />
          </mesh>
        ))}
        <group position={[0, 0.2, 0]}>
          <Arm ghost accent={accent} />
        </group>
        <mesh ref={ring} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[1.25, 0.02, 8, 64]} />
          <Neon color={accent} opacity={0.8} />
        </mesh>
      </group>
      <Flow curve={arc} count={7} color={accent} rate={0.5} />
    </group>
  )
}

// ---------------------------------------------------------------- 04 Integration: modules, pipes and gears

function Gear({ r, teeth, color, dir, position }: { r: number; teeth: number; color: string; dir: number; position: [number, number, number] }) {
  const spin = useRef<THREE.Group>(null)
  useFrame((_, dt) => {
    if (spin.current) spin.current.rotation.y += dt * dir * 0.8 * speed()
  })
  return (
    <group position={position} rotation={[Math.PI / 2, 0, 0]}>
      <group ref={spin}>
        <mesh>
          <cylinderGeometry args={[r, r, 0.22, 28]} />
          <meshStandardMaterial color={color} metalness={0.8} roughness={0.3} emissive={color} emissiveIntensity={0.25} />
        </mesh>
        {Array.from({ length: teeth }, (_, k) => {
          const a = (k / teeth) * Math.PI * 2
          return (
            <mesh key={k} position={[Math.cos(a) * (r + 0.1), 0, Math.sin(a) * (r + 0.1)]} rotation={[0, -a, 0]}>
              <boxGeometry args={[0.22, 0.22, 0.16]} />
              <meshStandardMaterial color={color} metalness={0.8} roughness={0.3} />
            </mesh>
          )
        })}
        <mesh>
          <cylinderGeometry args={[r * 0.35, r * 0.35, 0.26, 16]} />
          <Neon color="#fff7ed" />
        </mesh>
      </group>
    </group>
  )
}

function IntLab({ accent }: { accent: string }) {
  const screen = useRef<THREE.MeshBasicMaterial>(null)
  const pipes = useMemo(
    () => [
      new THREE.CatmullRomCurve3([v(-1.9, 0.35, 0.4), v(-1.1, 0.35, -0.4), v(-0.3, 0.35, -0.9)]),
      new THREE.CatmullRomCurve3([v(0.7, 0.35, -0.9), v(1.4, 0.35, -0.3), v(2.0, 0.35, 0.5)]),
      new THREE.CatmullRomCurve3([v(0.2, 0.9, -0.9), v(0.2, 2.0, -0.6), v(0.2, 2.7, -0.3)]),
    ],
    [],
  )
  useFrame((st) => {
    const t = st.clock.elapsedTime * speed()
    if (screen.current) screen.current.color.setRGB(0.9 + Math.sin(t * 4) * 0.4, 0.7, 0.2)
  })
  return (
    <group>
      {/* photo-booth kiosk */}
      <group position={[-2.1, 0, 0.5]}>
        <mesh position={[0, 1.15, 0]}>
          <boxGeometry args={[1.1, 2.3, 0.8]} />
          <Metal color="#1c1917" />
        </mesh>
        <mesh position={[0, 1.4, 0.41]}>
          <planeGeometry args={[0.8, 1.0]} />
          <meshBasicMaterial ref={screen} toneMapped={false} />
        </mesh>
        <mesh position={[0, 2.05, 0.42]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.1, 0.1, 0.08, 16]} />
          <Neon color="#e0f2fe" />
        </mesh>
      </group>
      {/* AI box */}
      <group position={[0.2, 0, -1.0]}>
        <mesh position={[0, 0.45, 0]}>
          <boxGeometry args={[1.3, 0.9, 1.0]} />
          <Metal color="#111827" />
        </mesh>
        <mesh position={[0, 0.91, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.9, 0.6]} />
          <Neon color={accent} />
        </mesh>
      </group>
      {/* sticker printer */}
      <group position={[2.2, 0, 0.6]}>
        <mesh position={[0, 0.45, 0]}>
          <boxGeometry args={[1.1, 0.9, 0.9]} />
          <meshStandardMaterial color="#e5e7eb" metalness={0.2} roughness={0.5} />
        </mesh>
        <mesh position={[0, 0.65, 0.46]}>
          <planeGeometry args={[0.7, 0.06]} />
          <Neon color={accent} />
        </mesh>
      </group>
      {pipes.map((c, k) => (
        <group key={k}>
          <mesh>
            <tubeGeometry args={[c, 24, 0.05, 8, false]} />
            <meshStandardMaterial color={accent} transparent opacity={0.35} emissive={accent} emissiveIntensity={0.4} />
          </mesh>
          <Flow curve={c} count={4} color="#fff7ed" rate={0.6} size={0.08} />
        </group>
      ))}
      <Gear r={0.6} teeth={10} color={accent} dir={1} position={[-0.45, 3.3, -0.3]} />
      <Gear r={0.4} teeth={7} color="#f97316" dir={-1.5} position={[0.62, 3.75, -0.3]} />
    </group>
  )
}

// ---------------------------------------------------------------- 05 Platform: servers, shield and apps

function PlatLab({ accent }: { accent: string }) {
  const leds = useRef<THREE.InstancedMesh>(null)
  const cards = useRef<THREE.Group>(null)
  const dome = useRef<THREE.MeshBasicMaterial>(null)
  const N = 3 * 2 * 9
  const dummy = useMemo(() => new THREE.Object3D(), [])
  const col = useMemo(() => new THREE.Color(), [])
  useLayoutEffect(() => {
    const m = leds.current
    if (!m) return
    let k = 0
    for (let rack = 0; rack < 3; rack++)
      for (let c = 0; c < 2; c++)
        for (let r = 0; r < 9; r++) {
          dummy.position.set(-1.7 + rack * 1.7 - 0.18 + c * 0.36, 0.45 + r * 0.25, -0.12)
          dummy.updateMatrix()
          m.setMatrixAt(k, dummy.matrix)
          m.setColorAt(k++, col.set('#000'))
        }
    m.instanceMatrix.needsUpdate = true
  }, [dummy, col])
  useFrame((st, dt) => {
    const t = st.clock.elapsedTime * speed()
    const m = leds.current
    if (m) {
      for (let k = 0; k < N; k++) {
        const on = Math.sin(t * (3 + (k % 5)) + k * 1.7) > 0.1
        col.set(on ? (k % 4 === 0 ? accent : '#34d399') : '#0b1020')
        if (on) col.multiplyScalar(1.8)
        m.setColorAt(k, col)
      }
      if (m.instanceColor) m.instanceColor.needsUpdate = true
    }
    if (cards.current) cards.current.rotation.y += dt * 0.35 * speed()
    if (dome.current) dome.current.opacity = 0.12 + 0.1 * (Math.sin(t * 1.6) * 0.5 + 0.5)
  })
  const APPS = ['#f472b6', '#22d3ee', '#fbbf24', '#a78bfa', '#34d399']
  return (
    <group>
      {[0, 1, 2].map((k) => (
        <mesh key={k} position={[-1.7 + k * 1.7, 1.45, -0.6]}>
          <boxGeometry args={[1.0, 2.9, 0.9]} />
          <Metal color="#0b1024" rough={0.35} />
        </mesh>
      ))}
      <group position={[0, 0, -0.04]}>
        <instancedMesh ref={leds} args={[undefined, undefined, N]}>
          <boxGeometry args={[0.2, 0.06, 0.02]} />
          <meshBasicMaterial toneMapped={false} />
        </instancedMesh>
      </group>
      <mesh>
        <sphereGeometry args={[3.9, 18, 9, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshBasicMaterial ref={dome} color={accent} wireframe transparent toneMapped={false} />
      </mesh>
      <group ref={cards} position={[0, 3.4, 0]}>
        {APPS.map((c, k) => {
          const a = (k / APPS.length) * Math.PI * 2
          return (
            <group key={k} position={[Math.sin(a) * 2.6, Math.sin(k * 1.9) * 0.3, Math.cos(a) * 2.6]} rotation={[0, a, 0]}>
              <mesh>
                <boxGeometry args={[0.75, 1.3, 0.05]} />
                <Metal color="#0f172a" />
              </mesh>
              <mesh position={[0, 0.05, 0.03]}>
                <planeGeometry args={[0.62, 1.0]} />
                <Neon color={c} opacity={0.85} />
              </mesh>
            </group>
          )
        })}
      </group>
    </group>
  )
}

// ---------------------------------------------------------------- the core, beams, stars

function Core({ rooms }: { rooms: WorldRoom[] }) {
  const g = useRef<THREE.Group>(null)
  const shell = useRef<THREE.Mesh>(null)
  const r1 = useRef<THREE.Mesh>(null)
  const r2 = useRef<THREE.Mesh>(null)
  const beams = useMemo(
    () =>
      rooms.map((_, i) => {
        const a = v(0, 2.4, 0)
        const b = islandPos(i).add(v(0, 0.4, 0))
        const dir = b.clone().sub(a)
        const len = dir.length()
        const q = new THREE.Quaternion().setFromUnitVectors(v(0, 1, 0), dir.clone().normalize())
        return { mid: a.clone().add(b).multiplyScalar(0.5), len, q, curve: new THREE.LineCurve3(a, b) }
      }),
    [rooms],
  )
  useFrame((st) => {
    const t = st.clock.elapsedTime * speed()
    const intro = world.reduce ? 1 : easeOut((st.clock.elapsedTime - 0.1) / 1.4)
    if (g.current) g.current.scale.setScalar(Math.max(0.001, intro))
    if (shell.current) {
      shell.current.rotation.y = t * 0.25
      shell.current.rotation.x = t * 0.12
    }
    if (r1.current) r1.current.rotation.z = t * 0.5
    if (r2.current) r2.current.rotation.x = Math.PI / 2 + t * 0.35
  })
  return (
    <group>
      <group ref={g} position={[0, 2.4, 0]}>
        <mesh>
          <sphereGeometry args={[1.05, 32, 32]} />
          <meshStandardMaterial color="#1e1b4b" emissive="#8b5cf6" emissiveIntensity={2.6} toneMapped={false} />
        </mesh>
        <mesh ref={shell}>
          <icosahedronGeometry args={[2.1, 1]} />
          <meshBasicMaterial color="#67e8f9" wireframe toneMapped={false} transparent opacity={0.55} />
        </mesh>
        <mesh ref={r1} rotation={[Math.PI / 2.6, 0, 0]}>
          <torusGeometry args={[3.0, 0.025, 8, 96]} />
          <Neon color="#f0abfc" />
        </mesh>
        <mesh ref={r2} rotation={[Math.PI / 2, 0.5, 0]}>
          <torusGeometry args={[3.5, 0.02, 8, 96]} />
          <Neon color="#67e8f9" opacity={0.7} />
        </mesh>
        <pointLight color="#a78bfa" intensity={40} distance={22} decay={1.5} />
      </group>
      <mesh position={[0, -0.6, 0]}>
        <cylinderGeometry args={[1.6, 2.4, 1.2, 6]} />
        <Metal color="#0c1030" />
      </mesh>
      {beams.map((b, i) => (
        <group key={i}>
          <mesh position={b.mid} quaternion={b.q}>
            <cylinderGeometry args={[0.025, 0.025, b.len, 6]} />
            <Neon color={rooms[i].accent} opacity={0.35} />
          </mesh>
          <Flow curve={b.curve} count={3} color={rooms[i].accent} rate={0.18} size={0.12} />
        </group>
      ))}
    </group>
  )
}

function Stars() {
  const ref = useRef<THREE.Points>(null)
  const geo = useMemo(() => {
    const n = 1400
    const a = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) {
      const r = 70 + Math.random() * 70
      const th = Math.random() * Math.PI * 2
      const ph = Math.acos(Math.random() * 1.6 - 0.6)
      a[i * 3] = r * Math.sin(ph) * Math.cos(th)
      a[i * 3 + 1] = r * Math.cos(ph)
      a[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(a, 3))
    return g
  }, [])
  useEffect(() => () => geo.dispose(), [geo])
  useFrame((_, dt) => {
    if (ref.current) ref.current.rotation.y += dt * 0.006 * speed()
  })
  return (
    <points ref={ref} geometry={geo}>
      <pointsMaterial color="#c7d2fe" size={0.45} sizeAttenuation fog={false} transparent opacity={0.85} />
    </points>
  )
}

const LABS: Record<RoomId, (p: { accent: string }) => ReactNode> = {
  aiot: AiotLab,
  av: AvLab,
  twin: TwinLab,
  integrator: IntLab,
  platform: PlatLab,
}

export default function World3D({ rooms }: { rooms: WorldRoom[] }) {
  const [dpr, setDpr] = useState(() => Math.min(window.devicePixelRatio || 1, 1.6))
  const [fx, setFx] = useState(true)
  // light theme: a bright studio instead of night-time neon
  const light = useLab((s) => s.theme) === 'light'
  const sky = light ? '#dfe7f2' : '#04050d'
  return (
    <Canvas className="cin-fadein" dpr={dpr} gl={{ antialias: true, powerPreference: 'high-performance' }} camera={{ fov: 45, near: 0.1, far: 320, position: [0, 29, 80] }}>
      <color attach="background" args={[sky]} />
      <fogExp2 attach="fog" args={[sky, light ? 0.009 : 0.0125]} />
      <PerformanceMonitor
        onDecline={() => {
          setDpr(1)
          setFx(false)
        }}
      />
      <Rig />
      <ambientLight intensity={light ? 0.9 : 0.35} />
      <hemisphereLight args={light ? ['#ffffff', '#b8c4d8', 0.9] : ['#6d7bff', '#05060f', 0.55]} />
      <directionalLight position={[12, 24, 16]} intensity={1.3} />
      {!light && <Stars />}
      <gridHelper key={light ? 'l' : 'd'} args={[260, 130, light ? '#94a3b8' : '#1e3a8a', light ? '#c7d2e0' : '#121a42']} position={[0, -2.6, 0]} />
      <Core rooms={rooms} />
      {rooms.map((r, i) => {
        const Lab = LABS[r.id]
        return (
          <Island key={r.id} i={i} room={r}>
            <Lab accent={r.accent} />
          </Island>
        )
      })}
      {fx && (
        <EffectComposer multisampling={0}>
          <Bloom mipmapBlur luminanceThreshold={light ? 0.9 : 0.55} luminanceSmoothing={0.2} intensity={light ? 0.5 : 1.15} />
        </EffectComposer>
      )}
    </Canvas>
  )
}
