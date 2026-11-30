/** The 3D room every Stage 3 lab shares: a workbench with the SI Lab kit, plus the lab's own props. */
import { CameraControls, PerformanceMonitor } from '@react-three/drei'
import { Canvas, useThree } from '@react-three/fiber'
import { Bloom, EffectComposer } from '@react-three/postprocessing'
import { useEffect, useMemo, useRef, type ComponentType } from 'react'
import * as THREE from 'three'
import { Beacon } from '../../scene/GuideMarkers'
import { prefersReducedMotion } from '../../scene/interact'
import { bloomThreshold, SceneEnv, SignPlaque, surface, useLightScene } from '../../scene/sceneTheme'
import { canvasTexture, FONT } from '../../scene/textures'
import { useLab } from '../../store/lab'
import type { V3 } from '../framework/types'
import { Kit3D } from './Kit3D'
import type { KitPart } from './kitParts'

export interface S3SceneProps {
  title: string
  accentHex: string
  cameras: Record<string, { pos: V3; target: V3; th: string }>
  camera: { preset: string; nonce: number }
  /** where the yellow guide arrow points (null = nowhere) */
  beacon: V3 | null
  Extras?: ComponentType
  onPick: (p: string | null) => void
  onReady?: () => void
}

function CameraRig({ cameras, camera }: Pick<S3SceneProps, 'cameras' | 'camera'>) {
  const ref = useRef<CameraControls>(null)
  const aspect = useThree((s) => Math.round((s.size.width / Math.max(1, s.size.height)) * 10) / 10)
  useEffect(() => {
    ref.current?.setBoundary(new THREE.Box3(new THREE.Vector3(-4, 0.3, -2), new THREE.Vector3(4, 4, 6)))
  }, [])
  useEffect(() => {
    const c = ref.current
    const p = cameras[camera.preset] ?? Object.values(cameras)[0]
    if (!c || !p) return
    // narrow (phone) screens: step back so the same things stay in view
    const k = Math.min(2.2, Math.max(1, 1.4 / Math.max(0.3, aspect)))
    const pos = p.pos.map((v, i) => p.target[i] + (v - p.target[i]) * k) as V3
    void c.setLookAt(...pos, ...p.target, !prefersReducedMotion())
  }, [camera, aspect, cameras])
  return <CameraControls ref={ref} makeDefault minDistance={0.3} maxDistance={7} maxPolarAngle={Math.PI / 2 - 0.05} smoothTime={0.35} />
}

function Room({ title, accentHex }: { title: string; accentHex: string }) {
  const light = useLightScene()
  const sign = useMemo(
    () =>
      canvasTexture(`s3-sign:${title}`, 2048, 220, (g, w, h) => {
        g.textAlign = 'center'
        g.textBaseline = 'middle'
        g.shadowColor = accentHex
        g.shadowBlur = 28
        g.fillStyle = '#f0f9ff'
        g.font = `800 104px ${FONT}`
        g.fillText(title, w / 2, h / 2)
      }),
    [title, accentHex],
  )
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[14, 14]} />
        <meshStandardMaterial color={surface(light, '#0b1224', '#dfe6ef')} roughness={0.95} />
      </mesh>
      <mesh position={[0, 2, -1.6]} receiveShadow>
        <planeGeometry args={[14, 4]} />
        <meshStandardMaterial color={surface(light, '#0d1630', '#eef2f7')} roughness={1} />
      </mesh>
      <SignPlaque position={[0, 2.05, -1.585]} size={[3.6, 0.39]} />
      <mesh position={[0, 2.05, -1.58]} raycast={() => null}>
        <planeGeometry args={[3.6, 0.39]} />
        <meshBasicMaterial map={sign} transparent toneMapped={false} />
      </mesh>
      {/* workbench */}
      <mesh position={[0, 0.72, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.2, 0.06, 1]} />
        <meshStandardMaterial color={surface(light, '#1e293b', '#cbd5e1')} roughness={0.7} />
      </mesh>
      <mesh position={[0, 0.751, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow raycast={() => null}>
        <planeGeometry args={[1.5, 0.7]} />
        <meshStandardMaterial color="#14532d" roughness={0.9} />
      </mesh>
      {[-1, 1].map((x) =>
        [-1, 1].map((z) => (
          <mesh key={`${x}${z}`} position={[x * 1.02, 0.35, z * 0.44]} castShadow>
            <boxGeometry args={[0.06, 0.7, 0.06]} />
            <meshStandardMaterial color={surface(light, '#334155', '#94a3b8')} />
          </mesh>
        )),
      )}
    </group>
  )
}

export default function S3Scene(p: S3SceneProps) {
  const quality = useLab((s) => s.quality)
  const autoQuality = useLab((s) => s.autoQuality)
  const setAutoQuality = useLab((s) => s.setAutoQuality)
  const light = useLightScene()
  const q = quality === 'auto' ? autoQuality : quality
  const Extras = p.Extras
  return (
    <Canvas
      shadows={q === 'high'}
      dpr={q === 'low' ? [1, 1] : q === 'mid' ? [1, 1.5] : [1, 2]}
      camera={{ position: Object.values(p.cameras)[0]?.pos ?? [0, 1.6, 1.6], fov: 45, near: 0.02, far: 40 }}
      gl={{ antialias: q !== 'low', powerPreference: 'high-performance' }}
      onCreated={() => p.onReady?.()}
      onPointerMissed={() => p.onPick(null)}
      style={{ touchAction: 'none' }}
    >
      <PerformanceMonitor
        onDecline={() => quality === 'auto' && setAutoQuality(autoQuality === 'high' ? 'mid' : 'low')}
        onIncline={() => quality === 'auto' && autoQuality === 'low' && setAutoQuality('mid')}
        flipflops={3}
        onFallback={() => quality === 'auto' && setAutoQuality('low')}
      />
      <SceneEnv bg="#060a18" fog={[6, 16]} sky="#6d7bff" ground="#05060f" hemi={0.55} amb={0.35} />
      <directionalLight position={[1.5, 3, 2]} intensity={1.4} castShadow={q === 'high'} shadow-mapSize={[1024, 1024]} />
      <pointLight position={[0, 1.6, 0.6]} intensity={0.6} color={p.accentHex} />
      <CameraRig cameras={p.cameras} camera={p.camera} />
      <Room title={p.title} accentHex={p.accentHex} />
      <Kit3D onPick={(k: KitPart) => p.onPick(k)} labels={q !== 'low'} />
      {Extras && <Extras />}
      {p.beacon && <Beacon pos={p.beacon} scale={0.35} />}
      {q !== 'low' && (
        <EffectComposer multisampling={0}>
          <Bloom mipmapBlur luminanceThreshold={bloomThreshold(light, 0.7)} intensity={0.9} />
        </EffectComposer>
      )}
    </Canvas>
  )
}
