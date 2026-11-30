/** Digital Twin Stage 3 props: a robot arm driven by the kit servo, its ghost twin, a shelf and a light curtain. */
import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import * as THREE from 'three'
import { pickOn } from '../../framework/pick'
import { useDevice } from '../../link/device'
import { useTwin3, useTwinLive } from './state'
import { ZONE } from './twin'

/** the arm's base on the desk (left end, clear of the kit) */
export const ARM_BASE: [number, number, number] = [-0.84, 0.75, -0.02]
/** shelf: centred in the blocked sector, just inside the arm's reach */
const SHELF_DEG = (ZONE.from + ZONE.to) / 2
const SHELF_R = 0.19
const rad = THREE.MathUtils.degToRad
const SHELF_POS: [number, number, number] = [ARM_BASE[0] + Math.cos(rad(SHELF_DEG)) * SHELF_R, ARM_BASE[1], ARM_BASE[2] - Math.sin(rad(SHELF_DEG)) * SHELF_R]
const CURTAIN_X: [number, number] = [-1.05, -0.645]
const CURTAIN_Z = 0.2
const TEAL = new THREE.Color('#2dd4bf')
const RED = new THREE.Color('#f43f5e')

/** the moving part of the arm, built along +x so rotation.y = angle (0° = +x, 90° = −z) */
function ArmLinks({ material }: { material: THREE.Material }) {
  return (
    <>
      <mesh position={[0, 0.025, 0]} material={material} castShadow>
        <cylinderGeometry args={[0.038, 0.042, 0.05, 20]} />
      </mesh>
      <mesh position={[0, 0.1, 0]} material={material} castShadow>
        <boxGeometry args={[0.04, 0.12, 0.04]} />
      </mesh>
      <mesh position={[0, 0.16, 0]} material={material}>
        <sphereGeometry args={[0.028, 16, 12]} />
      </mesh>
      <mesh position={[0.09, 0.16, 0]} material={material} castShadow>
        <boxGeometry args={[0.18, 0.03, 0.03]} />
      </mesh>
      <mesh position={[0.18, 0.13, 0]} material={material} castShadow>
        <boxGeometry args={[0.022, 0.06, 0.022]} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[0.18, 0.09, s * 0.014]} material={material}>
          <boxGeometry args={[0.012, 0.03, 0.006]} />
        </mesh>
      ))}
    </>
  )
}

function Shelf() {
  return (
    <group position={SHELF_POS} rotation={[0, rad(SHELF_DEG), 0]} onClick={pickOn('shelf')}>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[0, 0.11, s * 0.085]} castShadow>
          <boxGeometry args={[0.05, 0.22, 0.01]} />
          <meshStandardMaterial color="#64748b" />
        </mesh>
      ))}
      {[0.06, 0.14, 0.22].map((y) => (
        <mesh key={y} position={[0, y, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.05, 0.008, 0.17]} />
          <meshStandardMaterial color="#94a3b8" />
        </mesh>
      ))}
      {[
        [0.066, -0.04, '#f59e0b'],
        [0.066, 0.035, '#38bdf8'],
        [0.146, 0, '#a3e635'],
      ].map(([y, z, c]) => (
        <mesh key={`${y}${z}`} position={[0, (y as number) + 0.022, z as number]} castShadow>
          <boxGeometry args={[0.035, 0.036, 0.045]} />
          <meshStandardMaterial color={c as string} />
        </mesh>
      ))}
    </group>
  )
}

export function Twin3Extras() {
  const real = useRef<THREE.Group>(null)
  const ghost = useRef<THREE.Group>(null)
  const beamMat = useRef(new THREE.MeshBasicMaterial({ color: TEAL, transparent: true, opacity: 0.3, depthWrite: false, toneMapped: false })).current
  const postMat = useRef(new THREE.MeshStandardMaterial({ color: '#1f2937', emissive: '#ef4444', emissiveIntensity: 0 })).current
  const lampMat = useRef(new THREE.MeshStandardMaterial({ color: '#22c55e', emissive: '#22c55e', emissiveIntensity: 1.6, toneMapped: false })).current
  const armMat = useRef(new THREE.MeshStandardMaterial({ color: '#f59e0b', metalness: 0.3, roughness: 0.45 })).current
  const ghostMat = useRef(new THREE.MeshBasicMaterial({ color: TEAL, wireframe: true, transparent: true, opacity: 0.55, depthWrite: false, toneMapped: false })).current
  useFrame((_, dt) => {
    const s = useDevice.getState().state
    const m = useTwinLive.getState().m
    const blk = useTwin3.getState().lastBlock
    const flash = blk && Date.now() - blk.at < 1500 ? blk.target : null
    if (real.current) real.current.rotation.y = THREE.MathUtils.damp(real.current.rotation.y, rad(s.servo), 12, dt)
    if (ghost.current) ghost.current.rotation.y = THREE.MathUtils.damp(ghost.current.rotation.y, rad(flash ?? m.sim), 16, dt)
    ghostMat.color.copy(flash !== null ? RED : TEAL)
    const cut = s.btn === 1
    beamMat.color.copy(cut ? RED : TEAL)
    beamMat.opacity = cut ? 0.95 : 0.3
    postMat.emissiveIntensity = cut ? 2.2 : 0
    const stop = cut || m.frozen ? '#ef4444' : '#22c55e'
    lampMat.color.set(stop)
    lampMat.emissive.set(stop)
  })
  const span = CURTAIN_X[1] - CURTAIN_X[0]
  return (
    <group>
      {/* blocked sector on the desk */}
      <mesh position={[ARM_BASE[0], ARM_BASE[1] + 0.003, ARM_BASE[2]]} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
        <ringGeometry args={[0.05, 0.25, 24, 1, rad(ZONE.from), rad(ZONE.to - ZONE.from)]} />
        <meshBasicMaterial color="#f43f5e" transparent opacity={0.28} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>

      {/* the real arm (its joint = the kit servo) */}
      <group position={ARM_BASE} onClick={pickOn('arm')}>
        <mesh position={[0, 0.012, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.06, 0.065, 0.024, 24]} />
          <meshStandardMaterial color="#334155" />
        </mesh>
        <group ref={real} position={[0, 0.024, 0]} rotation={[0, rad(90), 0]}>
          <ArmLinks material={armMat} />
        </group>
        {/* the digital twin (ghost) */}
        <group ref={ghost} position={[0, 0.024, 0]} rotation={[0, rad(90), 0]} scale={1.04}>
          <ArmLinks material={ghostMat} />
        </group>
      </group>

      <Shelf />

      {/* light curtain: two posts and their beams */}
      <group onClick={pickOn('curtain')}>
        {CURTAIN_X.map((x) => (
          <mesh key={x} position={[x, 0.9, CURTAIN_Z]} material={postMat} castShadow>
            <boxGeometry args={[0.025, 0.3, 0.025]} />
          </mesh>
        ))}
        {[0.8, 0.86, 0.92, 0.98].map((y) => (
          <mesh key={y} position={[(CURTAIN_X[0] + CURTAIN_X[1]) / 2, y, CURTAIN_Z]} rotation={[0, 0, Math.PI / 2]} material={beamMat}>
            <cylinderGeometry args={[0.0025, 0.0025, span, 6]} />
          </mesh>
        ))}
        <mesh position={[CURTAIN_X[0], 1.065, CURTAIN_Z]} material={lampMat}>
          <sphereGeometry args={[0.018, 14, 10]} />
        </mesh>
      </group>
    </group>
  )
}
