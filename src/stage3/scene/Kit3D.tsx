/** The SI Lab kit in 3D, driven by the live board state (real or virtual). */
import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { labelTexture } from '../../scene/textures'
import { useDevice } from '../link/device'
import { KIT_PARTS, type KitPart } from './kitParts'

const Y = 0.75 // desk top

function Label({ text, pos }: { text: string; pos: [number, number, number] }) {
  const tex = useMemo(() => labelTexture(text, { w: 320, h: 72, bg: 'rgba(8,13,30,0.85)', fg: '#e0f2fe' }), [text])
  return (
    <sprite position={pos} scale={[0.16, 0.036, 1]} raycast={() => null}>
      <spriteMaterial map={tex} depthWrite={false} transparent />
    </sprite>
  )
}

export function Kit3D({ onPick, labels = true }: { onPick: (p: KitPart) => void; labels?: boolean }) {
  const pick = (p: KitPart) => (e: { stopPropagation: () => void }) => {
    e.stopPropagation()
    onPick(p)
  }
  const fan = useRef<THREE.Mesh>(null)
  const horn = useRef<THREE.Group>(null)
  const knob = useRef<THREE.Mesh>(null)
  const cap = useRef<THREE.Mesh>(null)
  const ring = useRef<THREE.Mesh>(null)
  const ledMat = useRef<THREE.MeshStandardMaterial>(null)
  const pixMats = useRef<THREE.MeshStandardMaterial[]>([])
  const act = useRef<THREE.MeshBasicMaterial>(null)
  const col = useMemo(() => new THREE.Color(), [])

  useFrame(({ clock }, dt) => {
    const s = useDevice.getState().state
    const t = clock.elapsedTime
    if (fan.current && s.relay) fan.current.rotation.z += dt * 22
    if (horn.current) horn.current.rotation.y = THREE.MathUtils.damp(horn.current.rotation.y, THREE.MathUtils.degToRad(s.servo - 90), 14, dt)
    if (knob.current) knob.current.rotation.y = -((s.pot / 4095) * 270 - 135) * (Math.PI / 180)
    if (cap.current) cap.current.position.y = Y + 0.035 - (s.btn ? 0.008 : 0)
    if (ledMat.current) ledMat.current.emissiveIntensity = s.led ? 3.2 : 0.05
    col.set(/^#[0-9a-f]{6}$/i.test(s.rgb) ? s.rgb : '#000000')
    const on = col.r + col.g + col.b > 0.02
    pixMats.current.forEach((m) => {
      m.emissive.copy(col)
      m.emissiveIntensity = on ? 2.6 : 0
      m.color.set(on ? col : '#1e293b')
    })
    if (ring.current) {
      const k = s.buzz ? (t * 2.5) % 1 : 0
      ring.current.visible = !!s.buzz
      ring.current.scale.setScalar(1 + k * 3)
      ;(ring.current.material as THREE.MeshBasicMaterial).opacity = 0.8 * (1 - k)
    }
    // on-board activity LED blinks while the board reports
    if (act.current) act.current.color.set(Date.now() - useDevice.getState().lastAt < 300 ? '#60a5fa' : '#1e3a8a')
  })

  const P = KIT_PARTS
  return (
    <group>
      {/* breadboard */}
      <mesh position={[0, Y + 0.012, 0.02]} receiveShadow>
        <boxGeometry args={[0.72, 0.024, 0.3]} />
        <meshStandardMaterial color="#f1f5f9" roughness={0.8} />
      </mesh>
      <mesh position={[0, Y + 0.0245, 0.02]} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
        <planeGeometry args={[0.7, 0.01]} />
        <meshBasicMaterial color="#94a3b8" />
      </mesh>

      {/* ESP32 DevKit */}
      <group position={P.esp32.pos} onClick={pick('esp32')}>
        <mesh castShadow>
          <boxGeometry args={[0.28, 0.012, 0.11]} />
          <meshStandardMaterial color="#0b2a6b" roughness={0.6} />
        </mesh>
        <mesh position={[0.06, 0.012, 0]} castShadow>
          <boxGeometry args={[0.1, 0.012, 0.075]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.8} roughness={0.3} />
        </mesh>
        <mesh position={[0.125, 0.008, 0]}>
          <boxGeometry args={[0.03, 0.004, 0.075]} />
          <meshStandardMaterial color="#111827" />
        </mesh>
        <mesh position={[-0.13, 0.012, 0]}>
          <boxGeometry args={[0.03, 0.016, 0.04]} />
          <meshStandardMaterial color="#9ca3af" metalness={0.7} />
        </mesh>
        <mesh position={[-0.08, 0.009, 0.035]}>
          <sphereGeometry args={[0.006, 10, 10]} />
          <meshBasicMaterial ref={act} color="#1e3a8a" toneMapped={false} />
        </mesh>
      </group>

      {/* DHT22 */}
      <group position={P.dht.pos} onClick={pick('dht')}>
        <mesh castShadow>
          <boxGeometry args={[0.055, 0.075, 0.03]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.5} />
        </mesh>
        {[-0.018, 0, 0.018].map((y) => (
          <mesh key={y} position={[0, y, 0.016]} raycast={() => null}>
            <boxGeometry args={[0.04, 0.006, 0.002]} />
            <meshStandardMaterial color="#cbd5e1" />
          </mesh>
        ))}
      </group>

      {/* LDR */}
      <group position={P.ldr.pos} onClick={pick('ldr')}>
        <mesh castShadow>
          <cylinderGeometry args={[0.016, 0.016, 0.01, 20]} />
          <meshStandardMaterial color="#b45309" roughness={0.4} />
        </mesh>
        <mesh position={[0, 0.0055, 0]} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
          <circleGeometry args={[0.013, 20]} />
          <meshStandardMaterial color="#fde68a" />
        </mesh>
      </group>

      {/* potentiometer */}
      <group position={P.pot.pos} onClick={pick('pot')}>
        <mesh castShadow>
          <boxGeometry args={[0.05, 0.02, 0.05]} />
          <meshStandardMaterial color="#1d4ed8" />
        </mesh>
        <mesh ref={knob} position={[0, 0.025, 0]} castShadow>
          <cylinderGeometry args={[0.018, 0.02, 0.03, 18]} />
          <meshStandardMaterial color="#111827" roughness={0.4} />
        </mesh>
        <mesh position={[0, 0.041, 0.012]} raycast={() => null}>
          <boxGeometry args={[0.003, 0.002, 0.012]} />
          <meshBasicMaterial color="#f8fafc" />
        </mesh>
      </group>

      {/* push button */}
      <group onClick={pick('btn')}>
        <mesh position={[P.btn.pos[0], Y + 0.02, P.btn.pos[2]]} castShadow>
          <boxGeometry args={[0.04, 0.02, 0.04]} />
          <meshStandardMaterial color="#111827" />
        </mesh>
        <mesh ref={cap} position={[P.btn.pos[0], Y + 0.035, P.btn.pos[2]]} castShadow>
          <cylinderGeometry args={[0.012, 0.012, 0.012, 16]} />
          <meshStandardMaterial color="#ef4444" />
        </mesh>
      </group>

      {/* LED */}
      <group position={P.led.pos} onClick={pick('led')}>
        <mesh castShadow>
          <sphereGeometry args={[0.012, 16, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshStandardMaterial ref={ledMat} color="#f87171" emissive="#ef4444" emissiveIntensity={0.05} transparent opacity={0.9} />
        </mesh>
        <mesh position={[0, -0.01, 0]}>
          <cylinderGeometry args={[0.012, 0.012, 0.02, 16]} />
          <meshStandardMaterial color="#fca5a5" transparent opacity={0.7} />
        </mesh>
      </group>

      {/* buzzer */}
      <group position={P.buzz.pos} onClick={pick('buzz')}>
        <mesh castShadow>
          <cylinderGeometry args={[0.02, 0.02, 0.018, 24]} />
          <meshStandardMaterial color="#0f172a" />
        </mesh>
        <mesh ref={ring} position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
          <ringGeometry args={[0.022, 0.026, 32]} />
          <meshBasicMaterial color="#facc15" transparent toneMapped={false} />
        </mesh>
      </group>

      {/* relay + fan */}
      <group onClick={pick('relay')}>
        <mesh position={[P.relay.pos[0] - 0.08, Y + 0.025, P.relay.pos[2]]} castShadow>
          <boxGeometry args={[0.07, 0.04, 0.05]} />
          <meshStandardMaterial color="#1d4ed8" />
        </mesh>
        <group position={[P.relay.pos[0] + 0.06, Y + 0.08, P.relay.pos[2]]}>
          <mesh castShadow>
            <boxGeometry args={[0.13, 0.13, 0.03]} />
            <meshStandardMaterial color="#1f2937" />
          </mesh>
          <mesh ref={fan} position={[0, 0, 0.018]}>
            <boxGeometry args={[0.11, 0.018, 0.004]} />
            <meshStandardMaterial color="#64748b" />
          </mesh>
          <mesh position={[0, 0, 0.018]} rotation={[0, 0, Math.PI / 2]} raycast={() => null}>
            <boxGeometry args={[0.11, 0.018, 0.004]} />
            <meshStandardMaterial color="#64748b" />
          </mesh>
        </group>
      </group>

      {/* servo SG90 with horn */}
      <group position={P.servo.pos} onClick={pick('servo')}>
        <mesh castShadow>
          <boxGeometry args={[0.06, 0.05, 0.03]} />
          <meshStandardMaterial color="#2563eb" />
        </mesh>
        <group ref={horn} position={[0.015, 0.03, 0]}>
          <mesh position={[0.04, 0, 0]} castShadow>
            <boxGeometry args={[0.09, 0.006, 0.012]} />
            <meshStandardMaterial color="#f8fafc" />
          </mesh>
          <mesh>
            <cylinderGeometry args={[0.008, 0.008, 0.01, 12]} />
            <meshStandardMaterial color="#e2e8f0" />
          </mesh>
        </group>
      </group>

      {/* WS2812 strip */}
      <group onClick={pick('rgb')}>
        <mesh position={[P.rgb.pos[0], Y + 0.028, P.rgb.pos[2]]}>
          <boxGeometry args={[0.42, 0.004, 0.025]} />
          <meshStandardMaterial color="#e5e7eb" />
        </mesh>
        {Array.from({ length: 8 }, (_, i) => (
          <mesh key={i} position={[P.rgb.pos[0] - 0.18 + i * 0.052, Y + 0.034, P.rgb.pos[2]]}>
            <boxGeometry args={[0.02, 0.008, 0.02]} />
            <meshStandardMaterial
              ref={(m) => {
                if (m) pixMats.current[i] = m
              }}
              color="#1e293b"
              emissive="#000000"
              toneMapped={false}
            />
          </mesh>
        ))}
      </group>

      {labels &&
        (Object.keys(P) as KitPart[]).map((k) => (
          <Label key={k} text={P[k].name.split(' ')[0]} pos={[P[k].pos[0], P[k].pos[1] + (k === 'relay' ? 0.2 : 0.09), P[k].pos[2]]} />
        ))}
    </group>
  )
}
