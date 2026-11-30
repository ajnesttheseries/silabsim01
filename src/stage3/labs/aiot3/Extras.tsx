/** AIoT Stage 3 props: a small greenhouse driven by the kit, the cloud, and a phone dashboard. */
import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { FONT } from '../../../scene/textures'
import { pickOn } from '../../framework/pick'
import { useDevice } from '../../link/device'
import { adcToLux } from '../../link/protocol'

const GH: [number, number, number] = [-0.82, 0.75, -0.05]

function Plant({ x, z }: { x: number; z: number }) {
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 0.04, 0]} castShadow>
        <cylinderGeometry args={[0.035, 0.028, 0.07, 14]} />
        <meshStandardMaterial color="#b45309" />
      </mesh>
      {[0, 1, 2, 3].map((i) => (
        <mesh key={i} position={[Math.cos(i * 1.6) * 0.02, 0.1 + i * 0.015, Math.sin(i * 1.6) * 0.02]} rotation={[0.4, i * 1.6, 0]} castShadow>
          <sphereGeometry args={[0.03, 10, 8]} />
          <meshStandardMaterial color="#16a34a" />
        </mesh>
      ))}
    </group>
  )
}

/** Phone dashboard: a canvas screen redrawn with the live readings */
function PhoneScreen() {
  const { canvas, tex } = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 256
    c.height = 448
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    return { canvas: c, tex: t }
  }, [])
  const last = useRef(0)
  useFrame(() => {
    const now = performance.now()
    if (now - last.current < 500) return
    last.current = now
    const s = useDevice.getState().state
    const g = canvas.getContext('2d')!
    g.fillStyle = '#0b1224'
    g.fillRect(0, 0, 256, 448)
    g.fillStyle = '#22d3ee'
    g.font = `700 22px ${FONT}`
    g.fillText('Greenhouse', 20, 44)
    const rows: Array<[string, string, string]> = [
      ['อุณหภูมิ', s.temp === null ? '—' : `${s.temp.toFixed(1)} °C`, '#fb923c'],
      ['ความชื้น', s.hum === null ? '—' : `${s.hum} %`, '#38bdf8'],
      ['แสง', `${adcToLux(s.light)} lux`, '#facc15'],
      ['พัดลม', s.relay ? 'เปิด' : 'ปิด', s.relay ? '#4ade80' : '#94a3b8'],
      ['ช่องลม', `${Math.round(s.servo)}°`, '#e2e8f0'],
    ]
    rows.forEach(([k, v, c], i) => {
      const y = 90 + i * 66
      g.fillStyle = '#16213f'
      g.fillRect(16, y, 224, 56)
      g.fillStyle = '#94a3b8'
      g.font = `500 16px ${FONT}`
      g.fillText(k, 28, y + 22)
      g.fillStyle = c
      g.font = `700 22px ${FONT}`
      g.fillText(v, 28, y + 47)
    })
    tex.needsUpdate = true
  })
  return (
    <group position={[0.92, 1.05, 0.05]} rotation={[0, -0.5, 0]} onClick={pickOn('phone')}>
      <mesh castShadow>
        <boxGeometry args={[0.16, 0.29, 0.012]} />
        <meshStandardMaterial color="#111827" />
      </mesh>
      <mesh position={[0, 0, 0.007]}>
        <planeGeometry args={[0.145, 0.26]} />
        <meshBasicMaterial map={tex} toneMapped={false} />
      </mesh>
    </group>
  )
}

export function Aiot3Extras() {
  const roof = useRef<THREE.Group>(null)
  const growMat = useRef<THREE.MeshStandardMaterial>(null)
  const cloud = useRef<THREE.Group>(null)
  const pulse = useRef<THREE.Mesh>(null)
  const fan = useRef<THREE.Mesh>(null)
  useFrame(({ clock }, dt) => {
    const d = useDevice.getState()
    const s = d.state
    if (roof.current) roof.current.rotation.x = THREE.MathUtils.damp(roof.current.rotation.x, -(s.servo / 180) * 1.1, 8, dt)
    if (growMat.current) growMat.current.emissiveIntensity = s.led ? 2.4 : 0
    if (fan.current && s.relay) fan.current.rotation.z += dt * 20
    if (cloud.current) cloud.current.position.y = 1.62 + Math.sin(clock.elapsedTime * 0.8) * 0.02
    if (pulse.current) {
      const k = (Date.now() - d.lastAt) / 600
      pulse.current.visible = k < 1
      pulse.current.position.y = 0.95 + Math.min(1, k) * 0.6
    }
  })
  return (
    <group>
      {/* greenhouse */}
      <group position={GH} onClick={pickOn('greenhouse')}>
        <mesh position={[0, 0.005, 0]} receiveShadow>
          <boxGeometry args={[0.36, 0.01, 0.3]} />
          <meshStandardMaterial color="#78350f" />
        </mesh>
        <mesh position={[0, 0.15, 0]}>
          <boxGeometry args={[0.36, 0.3, 0.3]} />
          <meshPhysicalMaterial color="#e0f2fe" transparent opacity={0.18} roughness={0.1} depthWrite={false} />
        </mesh>
        <Plant x={-0.08} z={-0.05} />
        <Plant x={0.08} z={0.06} />
        <Plant x={0.07} z={-0.08} />
        {/* grow light bar = the kit LED */}
        <mesh position={[0, 0.27, 0]}>
          <boxGeometry args={[0.28, 0.015, 0.03]} />
          <meshStandardMaterial ref={growMat} color="#f0abfc" emissive="#e879f9" emissiveIntensity={0} toneMapped={false} />
        </mesh>
        {/* roof vent = the servo */}
        <group ref={roof} position={[0, 0.3, -0.15]}>
          <mesh position={[0, 0, 0.075]}>
            <boxGeometry args={[0.36, 0.008, 0.15]} />
            <meshPhysicalMaterial color="#bae6fd" transparent opacity={0.45} depthWrite={false} />
          </mesh>
        </group>
        {/* exhaust fan = the relay */}
        <mesh position={[0.181, 0.15, 0]} rotation={[0, Math.PI / 2, 0]}>
          <circleGeometry args={[0.06, 20]} />
          <meshStandardMaterial color="#1f2937" side={THREE.DoubleSide} />
        </mesh>
        <mesh ref={fan} position={[0.185, 0.15, 0]} rotation={[0, Math.PI / 2, 0]}>
          <boxGeometry args={[0.1, 0.015, 0.003]} />
          <meshStandardMaterial color="#94a3b8" />
        </mesh>
      </group>
      {/* cloud */}
      <group ref={cloud} position={[0, 1.62, -0.7]} onClick={pickOn('cloud')}>
        {[
          [0, 0, 0, 0.16],
          [-0.15, -0.03, 0, 0.11],
          [0.15, -0.03, 0, 0.12],
          [0.06, 0.07, 0, 0.11],
        ].map(([x, y, z, r], i) => (
          <mesh key={i} position={[x, y, z]}>
            <sphereGeometry args={[r, 20, 16]} />
            <meshStandardMaterial color="#e0f2fe" emissive="#22d3ee" emissiveIntensity={0.25} />
          </mesh>
        ))}
      </group>
      <mesh ref={pulse} position={[0, 1, -0.5]} raycast={() => null}>
        <sphereGeometry args={[0.025, 12, 12]} />
        <meshBasicMaterial color="#22d3ee" toneMapped={false} />
      </mesh>
      <PhoneScreen />
    </group>
  )
}
