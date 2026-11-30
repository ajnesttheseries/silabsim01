/** AV Stage 3 props: a miniature stage whose floor shows the simulated light, a truss with the designed fixtures, and a backdrop lit by the real strip. */
import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { pickOn } from '../../framework/pick'
import { useDevice } from '../../link/device'
import { BEAM_DEG, grid, heatColor, hexToRgb, METER, STAGE, TRUSS, type Fixture } from './sim'
import { useAv3 } from './state'

/** where the miniature sits: left end of the desk */
export const STAGE_POS: [number, number, number] = [-0.85, 0.75, -0.05]
/** metres on the real stage → metres on the model (8 m → 0.4 m) */
const S = 0.05
const DECK = 0.03 // platform height
const lx = (x: number) => (x - STAGE.w / 2) * S
const lz = (y: number) => (STAGE.d / 2 - y) * S

function Floor({ fixtures }: { fixtures: Fixture[] }) {
  const { canvas, tex } = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = STAGE.nx
    c.height = STAGE.ny
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    t.magFilter = THREE.LinearFilter
    t.minFilter = THREE.LinearFilter
    return { canvas: c, tex: t }
  }, [])
  useEffect(() => {
    const g = canvas.getContext('2d')
    if (!g) return
    const lux = grid(fixtures)
    lux.forEach((row, j) =>
      row.forEach((v, i) => {
        g.fillStyle = heatColor(v)
        // canvas row 0 is the back of the stage (upstage)
        g.fillRect(i, STAGE.ny - 1 - j, 1, 1)
      }),
    )
    tex.needsUpdate = true
  }, [fixtures, canvas, tex])
  useEffect(() => () => tex.dispose(), [tex])
  return (
    <mesh position={[0, DECK + 0.001, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[STAGE.w * S, STAGE.d * S]} />
      <meshBasicMaterial map={tex} toneMapped={false} />
    </mesh>
  )
}

const UP = new THREE.Vector3(0, 1, 0)
const HALF = ((BEAM_DEG / 2) * Math.PI) / 180

function Beam({ f }: { f: Fixture }) {
  const { pos, quat, len, can } = useMemo(() => {
    const from = new THREE.Vector3(lx(f.x), DECK + TRUSS.h * S, lz(TRUSS.y))
    const to = new THREE.Vector3(lx(f.aimX), DECK, lz(f.aimY))
    const dir = from.clone().sub(to)
    const len = dir.length()
    const quat = new THREE.Quaternion().setFromUnitVectors(UP, dir.clone().normalize())
    return { pos: from.clone().add(to).multiplyScalar(0.5), quat, len, can: from }
  }, [f.x, f.aimX, f.aimY])
  const [r, g, b] = hexToRgb(f.color)
  const color = new THREE.Color(r / 255, g / 255, b / 255)
  const opacity = 0.06 + (f.power / 200) * 0.14
  return (
    <group>
      {/* the can, hanging under the truss and tilted along its beam */}
      <mesh position={can} quaternion={quat} castShadow>
        <cylinderGeometry args={[0.009, 0.012, 0.03, 12]} />
        <meshStandardMaterial color="#1f2937" emissive={color} emissiveIntensity={0.4} />
      </mesh>
      {/* the beam: apex at the can, base on the stage floor */}
      <mesh position={pos} quaternion={quat} raycast={() => null}>
        <coneGeometry args={[Math.tan(HALF) * len, len, 20, 1, true]} />
        <meshBasicMaterial color={color} transparent opacity={opacity} depthWrite={false} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} toneMapped={false} />
      </mesh>
    </group>
  )
}

export function Av3Extras() {
  const fixtures = useAv3((s) => s.fixtures)
  const backdrop = useRef<THREE.MeshStandardMaterial>(null)
  const meter = useRef<THREE.MeshStandardMaterial>(null)
  const col = useMemo(() => new THREE.Color(), [])
  useFrame(() => {
    const s = useDevice.getState().state
    // the backdrop shows what the REAL strip is doing right now
    col.set(/^#[0-9a-f]{6}$/i.test(s.rgb) ? s.rgb : '#000000')
    if (backdrop.current) {
      backdrop.current.emissive.copy(col)
      backdrop.current.emissiveIntensity = 0.9
    }
    // the light meter glows with what the LDR reads
    if (meter.current) meter.current.emissiveIntensity = Math.min(2, s.light / 2000)
  })
  const trussY = DECK + TRUSS.h * S + 0.012
  return (
    <group position={STAGE_POS}>
      {/* platform + simulated light on its floor */}
      <group onClick={pickOn('stage')}>
        <mesh position={[0, DECK / 2, 0]} castShadow receiveShadow>
          <boxGeometry args={[STAGE.w * S + 0.02, DECK, STAGE.d * S + 0.05]} />
          <meshStandardMaterial color="#1c1917" roughness={0.8} />
        </mesh>
        <Floor fixtures={fixtures} />
        {/* backdrop (cyclorama) lit by the real RGB strip */}
        <mesh position={[0, DECK + 0.09, lz(STAGE.d) - 0.012]}>
          <boxGeometry args={[STAGE.w * S, 0.18, 0.006]} />
          <meshStandardMaterial ref={backdrop} color="#111827" emissive="#000000" toneMapped={false} />
        </mesh>
        {/* light meter on the stage = the kit's LDR */}
        <mesh position={[lx(METER.x), DECK + 0.012, lz(METER.y)]}>
          <cylinderGeometry args={[0.008, 0.008, 0.024, 10]} />
          <meshStandardMaterial ref={meter} color="#0e7490" emissive="#22d3ee" emissiveIntensity={0.5} />
        </mesh>
      </group>
      {/* front truss on two legs */}
      <group onClick={pickOn('truss')}>
        <mesh position={[0, trussY, lz(TRUSS.y)]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <boxGeometry args={[0.014, STAGE.w * S + 0.02, 0.014]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.7} roughness={0.35} />
        </mesh>
        {[-1, 1].map((k) => (
          <mesh key={k} position={[k * (STAGE.w * S * 0.5 + 0.005), trussY / 2, lz(TRUSS.y)]} castShadow>
            <boxGeometry args={[0.01, trussY, 0.01]} />
            <meshStandardMaterial color="#94a3b8" metalness={0.6} roughness={0.4} />
          </mesh>
        ))}
      </group>
      {fixtures.map((f) => (
        <Beam key={f.id} f={f} />
      ))}
    </group>
  )
}
