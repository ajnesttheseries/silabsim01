/**
 * NOVA-1 robot geometry, shared by the Digital Twin lab (real robot + hologram)
 * and the System Integrator lab. Each part asks `mat` for its material, so a
 * caller can render the same body as metal, hologram or wireframe.
 * Dimensions in metres, feet at y = 0, facing +z (the robot's right side is −x).
 */
import type { ReactNode } from 'react'
import type { TwinPart } from '../twin/engine/robot'

export type Mat = (part: TwinPart, key: string) => ReactNode

export function Capsule({ r, len, y, x = 0, mat }: { r: number; len: number; y: number; x?: number; mat: ReactNode }) {
  return (
    <mesh position={[x, y, 0]}>
      <capsuleGeometry args={[r, len, 6, 12]} />
      {mat}
    </mesh>
  )
}

/** Arm hanging from a shoulder pivot (angle applied by the parent). */
export function Arm({ mat, side }: { mat: Mat; side: 'R' | 'L' }) {
  return (
    <group>
      <Capsule r={0.055} len={0.2} y={-0.16} mat={mat('arms', `ua${side}`)} />
      <mesh position={[0, -0.3, 0]}>
        <sphereGeometry args={[0.058, 14, 10]} />
        {mat('arms', `el${side}`)}
      </mesh>
      <Capsule r={0.05} len={0.18} y={-0.43} mat={mat('arms', `fa${side}`)} />
      <mesh position={[0, -0.58, 0]}>
        <sphereGeometry args={[0.065, 14, 10]} />
        {mat('arms', `ha${side}`)}
      </mesh>
    </group>
  )
}

export function Leg({ mat, x, side }: { mat: Mat; x: number; side: 'R' | 'L' }) {
  return (
    <group>
      <Capsule x={x} r={0.066} len={0.24} y={0.66} mat={mat('legs', `th${side}`)} />
      <mesh position={[x, 0.48, 0]}>
        <sphereGeometry args={[0.076, 16, 12]} />
        {mat('legs', `kn${side}`)}
      </mesh>
      <Capsule x={x} r={0.06} len={0.24} y={0.29} mat={mat('legs', `sh${side}`)} />
      <mesh position={[x, 0.035, 0.03]}>
        <boxGeometry args={[0.13, 0.07, 0.24]} />
        {mat('legs', `ft${side}`)}
      </mesh>
    </group>
  )
}

export function Torso({ mat }: { mat: Mat }) {
  return (
    <group>
      <mesh position={[0, 1.14, 0]}>
        <boxGeometry args={[0.44, 0.5, 0.26]} />
        {mat('torso', 'chest')}
      </mesh>
      <mesh position={[0, 1.43, 0]}>
        <cylinderGeometry args={[0.05, 0.06, 0.08, 12]} />
        {mat('torso', 'neck')}
      </mesh>
      {[-0.29, 0.29].map((x) => (
        <mesh key={x} position={[x, 1.37, 0]}>
          <sphereGeometry args={[0.08, 16, 12]} />
          {mat('torso', `sho${x}`)}
        </mesh>
      ))}
    </group>
  )
}

export function Head({ mat, eyes }: { mat: Mat; eyes: string }) {
  return (
    <group position={[0, 1.6, 0]}>
      <mesh scale={[1, 0.85, 0.9]}>
        <sphereGeometry args={[0.17, 24, 18]} />
        {mat('head', 'skull')}
      </mesh>
      <mesh position={[0, 0.02, 0.14]}>
        <boxGeometry args={[0.24, 0.09, 0.03]} />
        <meshStandardMaterial color="#0f172a" />
      </mesh>
      {[-0.055, 0.055].map((x) => (
        <mesh key={x} position={[x, 0.02, 0.158]}>
          <circleGeometry args={[0.022, 16]} />
          <meshBasicMaterial color={eyes} toneMapped={false} />
        </mesh>
      ))}
      <mesh position={[0, 0.2, 0]}>
        <cylinderGeometry args={[0.008, 0.008, 0.1, 6]} />
        {mat('head', 'ant')}
      </mesh>
      <mesh position={[0, 0.26, 0]}>
        <sphereGeometry args={[0.025, 10, 8]} />
        <meshBasicMaterial color="#fb923c" toneMapped={false} />
      </mesh>
    </group>
  )
}
