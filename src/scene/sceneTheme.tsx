/**
 * Light/dark rooms for every lab's 3D scene, following the app theme (⚙️ → ธีมหน้าจอ).
 * Only the room changes (background, floor, walls, lights); equipment keeps its real colours.
 */
import { useLab } from '../store/lab'

export const useLightScene = () => useLab((s) => s.theme === 'light')

const LIGHT_BG = '#e9eef5'

/** Background, fog and base lights. Light mode is a bright daytime room. */
export function SceneEnv({ bg, fog, sky, ground, hemi, amb }: { bg: string; fog: [number, number]; sky: string; ground: string; hemi: number; amb: number }) {
  const light = useLightScene()
  const b = light ? LIGHT_BG : bg
  return (
    <>
      <color attach="background" args={[b]} />
      <fog attach="fog" args={[b, fog[0] * (light ? 1.4 : 1), fog[1] * (light ? 1.4 : 1)]} />
      <hemisphereLight args={light ? ['#ffffff', '#cbd5e1', Math.max(1.3, hemi)] : [sky, ground, hemi]} />
      <ambientLight intensity={light ? Math.max(0.7, amb) : amb} />
    </>
  )
}

/** A room surface: its dark original, or the light counterpart. */
export const surface = (light: boolean, dark: string, lightColor: string) => (light ? lightColor : dark)

/** In a bright room only truly glowing parts (LEDs, beams, screens) should bloom, not the walls. */
export const bloomThreshold = (light: boolean, dark: number) => (light ? 0.98 : dark)

/** Dark plaque behind a neon wall sign so its light text stays readable on a light wall. */
export function SignPlaque({ position, size }: { position: [number, number, number]; size: [number, number] }) {
  const light = useLightScene()
  if (!light) return null
  return (
    <mesh position={position} raycast={() => null}>
      <planeGeometry args={[size[0] * 1.03, size[1] * 1.12]} />
      <meshBasicMaterial color="#0f172a" />
    </mesh>
  )
}
