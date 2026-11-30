/** Platform Stage 3 props: the platform's server rack with its lock, and the attacker's laptop. */
import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { FONT } from '../../../scene/textures'
import { pickOn } from '../../framework/pick'
import { useDevice } from '../../link/device'
import { usePlat3 } from './state'

const RACK: [number, number, number] = [-0.82, 0.75, -0.05]
const LAPTOP: [number, number, number] = [-0.42, 0.75, -0.4]
const GREEN = new THREE.Color('#22c55e')
const RED = new THREE.Color('#ef4444')
const DIM = new THREE.Color('#1e293b')

/** the rack's front screen: live temperature and the gate's counters */
function RackScreen() {
  const { canvas, tex } = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 256
    c.height = 150
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    return { canvas: c, tex: t }
  }, [])
  const last = useRef(0)
  useFrame(() => {
    const now = performance.now()
    if (now - last.current < 250) return
    last.current = now
    const temp = useDevice.getState().state.temp
    const lab = usePlat3.getState()
    const g = canvas.getContext('2d')!
    g.fillStyle = '#0b1224'
    g.fillRect(0, 0, 256, 150)
    const hot = temp !== null && temp > 60
    g.fillStyle = hot ? '#f87171' : '#a5b4fc'
    g.font = `700 40px ${FONT}`
    g.fillText(temp === null ? '— °C' : `${temp.toFixed(1)} °C`, 16, 52)
    g.font = `600 24px ${FONT}`
    g.fillStyle = '#4ade80'
    g.fillText(`✔ ${lab.verified}`, 16, 100)
    g.fillStyle = '#f87171'
    g.fillText(`✖ ${lab.blockedCount}`, 140, 100)
    g.fillStyle = lab.requireSig ? '#4ade80' : '#fbbf24'
    g.font = `600 18px ${FONT}`
    g.fillText(lab.requireSig ? 'SIGNED ONLY' : 'OPEN', 16, 136)
    tex.needsUpdate = true
  })
  return (
    <mesh position={[0, 0.3, 0.101]}>
      <planeGeometry args={[0.17, 0.1]} />
      <meshBasicMaterial map={tex} toneMapped={false} />
    </mesh>
  )
}

function ServerRack() {
  const leds = useRef<Array<THREE.MeshStandardMaterial | null>>([])
  const lockMat = useRef<THREE.MeshStandardMaterial>(null)
  const shackleMat = useRef<THREE.MeshStandardMaterial>(null)
  const shield = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    const lab = usePlat3.getState()
    const now = Date.now()
    const okRecent = now - lab.lastVerifiedAt < 300
    const blockRecent = now - lab.lastBlockAt < 400
    leds.current.forEach((m, i) => {
      if (!m) return
      const c = blockRecent && i % 2 === 0 ? RED : okRecent || Math.sin(clock.elapsedTime * 3 + i * 1.7) > 0.6 ? GREEN : DIM
      m.color.copy(c)
      m.emissive.copy(c)
      m.emissiveIntensity = c === DIM ? 0 : 2
    })
    const c = lab.requireSig ? GREEN : RED
    for (const m of [lockMat.current, shackleMat.current]) {
      if (!m) continue
      m.color.copy(c)
      m.emissive.copy(c)
      m.emissiveIntensity = 1.4 + (blockRecent ? 1.5 : 0)
    }
    if (shield.current) shield.current.position.y = 0.47 + Math.sin(clock.elapsedTime * 1.2) * 0.008
  })
  return (
    <group position={RACK} onClick={pickOn('server')}>
      <mesh position={[0, 0.18, 0]} castShadow>
        <boxGeometry args={[0.2, 0.36, 0.2]} />
        <meshStandardMaterial color="#1e1b4b" roughness={0.5} metalness={0.3} />
      </mesh>
      {[0, 1, 2].map((i) => (
        <group key={i} position={[0, 0.05 + i * 0.065, 0.101]}>
          <mesh>
            <planeGeometry args={[0.17, 0.05]} />
            <meshStandardMaterial color="#312e81" />
          </mesh>
          <mesh position={[0.065, 0, 0.002]}>
            <circleGeometry args={[0.007, 12]} />
            <meshStandardMaterial ref={(m) => void (leds.current[i] = m)} color="#1e293b" toneMapped={false} />
          </mesh>
          <mesh position={[-0.02, 0, 0.001]}>
            <planeGeometry args={[0.1, 0.008]} />
            <meshStandardMaterial color="#64748b" />
          </mesh>
        </group>
      ))}
      <RackScreen />
      {/* shield + lock: green when only signed data is trusted */}
      <group ref={shield} position={[0, 0.47, 0]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.075, 0.075, 0.012, 6]} />
          <meshStandardMaterial color="#818cf8" metalness={0.4} roughness={0.35} />
        </mesh>
        <mesh position={[0, -0.012, 0.012]}>
          <boxGeometry args={[0.05, 0.04, 0.016]} />
          <meshStandardMaterial ref={lockMat} color="#ef4444" emissive="#ef4444" emissiveIntensity={1.4} toneMapped={false} />
        </mesh>
        <mesh position={[0, 0.008, 0.012]}>
          <torusGeometry args={[0.017, 0.005, 8, 20, Math.PI]} />
          <meshStandardMaterial ref={shackleMat} color="#ef4444" emissive="#ef4444" emissiveIntensity={1.4} toneMapped={false} />
        </mesh>
      </group>
    </group>
  )
}

function AttackerLaptop() {
  const screen = useRef<THREE.MeshStandardMaterial>(null)
  const packet = useRef<THREE.Mesh>(null)
  const from = useMemo(() => new THREE.Vector3(LAPTOP[0], LAPTOP[1] + 0.1, LAPTOP[2]), [])
  const to = useMemo(() => new THREE.Vector3(RACK[0], RACK[1] + 0.3, RACK[2]), [])
  useFrame(({ clock }) => {
    const active = Date.now() < usePlat3.getState().attackUntil
    if (screen.current) {
      const on = active && Math.sin(clock.elapsedTime * 18) > 0
      screen.current.emissive.set(on ? '#ef4444' : '#7f1d1d')
      screen.current.emissiveIntensity = on ? 2.2 : 0.35
    }
    if (packet.current) {
      packet.current.visible = active
      if (active) {
        const k = (clock.elapsedTime * 1.6) % 1
        packet.current.position.lerpVectors(from, to, k)
        packet.current.position.y += Math.sin(k * Math.PI) * 0.12
      }
    }
  })
  return (
    <>
      <group position={LAPTOP} rotation={[0, 0.7, 0]} onClick={pickOn('attacker')}>
        <mesh position={[0, 0.006, 0]} castShadow>
          <boxGeometry args={[0.2, 0.012, 0.14]} />
          <meshStandardMaterial color="#111827" metalness={0.4} />
        </mesh>
        <group position={[0, 0.012, -0.07]} rotation={[-0.25, 0, 0]}>
          <mesh position={[0, 0.065, 0]} castShadow>
            <boxGeometry args={[0.2, 0.13, 0.008]} />
            <meshStandardMaterial color="#111827" metalness={0.4} />
          </mesh>
          <mesh position={[0, 0.065, 0.0045]}>
            <planeGeometry args={[0.18, 0.11]} />
            <meshStandardMaterial ref={screen} color="#0b0b0b" emissive="#7f1d1d" emissiveIntensity={0.35} toneMapped={false} />
          </mesh>
        </group>
      </group>
      <mesh ref={packet} visible={false} raycast={() => null}>
        <sphereGeometry args={[0.018, 12, 12]} />
        <meshBasicMaterial color="#f87171" toneMapped={false} />
      </mesh>
    </>
  )
}

export function Plat3Extras() {
  return (
    <group>
      <ServerRack />
      <AttackerLaptop />
    </group>
  )
}
