/** Integrator Stage 3 props: a hospital bed with a nurse-call pad, the nurse-station screen, the database server, message pulses. */
import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { FONT } from '../../../scene/textures'
import { pickOn } from '../../framework/pick'
import { useDevice } from '../../link/device'
import { pressButton, useInt3 } from './state'

const BED: [number, number, number] = [-0.84, 0.75, 0.04]
const STATION: [number, number, number] = [-0.42, 0.75, -0.4]
const SERVER: [number, number, number] = [-0.95, 0.75, -0.36]
const FROM = new THREE.Vector3(-0.84, 0.95, 0.04)
const TO_STATION = new THREE.Vector3(-0.42, 1.08, -0.38)
const TO_BOARD = new THREE.Vector3(-0.04, 0.82, 0)
const PULSE_COLOR = { ok: '#34d399', queued: '#fbbf24', lost: '#f43f5e' }

function Bed() {
  const btnMat = useRef<THREE.MeshStandardMaterial>(null)
  const lampMat = useRef<THREE.MeshStandardMaterial>(null)
  const col = useMemo(() => new THREE.Color(), [])
  useFrame(() => {
    const s = useDevice.getState().state
    if (btnMat.current) btnMat.current.emissiveIntensity = s.btn ? 2.5 : 0.4
    if (lampMat.current) {
      const on = s.rgb !== '#000000'
      col.set(on ? s.rgb : '#334155')
      lampMat.current.color.copy(col)
      lampMat.current.emissive.copy(col)
      lampMat.current.emissiveIntensity = on ? 2.2 : 0
    }
  })
  const press = (e: { stopPropagation: () => void }) => {
    e.stopPropagation()
    pressButton()
  }
  return (
    <group position={BED} onClick={pickOn('bed')}>
      {[
        [-0.15, -0.07],
        [-0.15, 0.07],
        [0.15, -0.07],
        [0.15, 0.07],
      ].map(([x, z]) => (
        <mesh key={`${x}${z}`} position={[x, 0.025, z]}>
          <cylinderGeometry args={[0.008, 0.008, 0.05, 8]} />
          <meshStandardMaterial color="#94a3b8" metalness={0.6} roughness={0.4} />
        </mesh>
      ))}
      <mesh position={[0, 0.062, 0]} castShadow>
        <boxGeometry args={[0.34, 0.025, 0.17]} />
        <meshStandardMaterial color="#cbd5e1" metalness={0.4} roughness={0.5} />
      </mesh>
      <mesh position={[0, 0.088, 0]} castShadow>
        <boxGeometry args={[0.32, 0.03, 0.155]} />
        <meshStandardMaterial color="#f1f5f9" />
      </mesh>
      <mesh position={[-0.12, 0.11, 0]}>
        <boxGeometry args={[0.06, 0.02, 0.12]} />
        <meshStandardMaterial color="#ffffff" />
      </mesh>
      <mesh position={[0.05, 0.107, 0]}>
        <boxGeometry args={[0.2, 0.012, 0.16]} />
        <meshStandardMaterial color="#7dd3fc" />
      </mesh>
      <mesh position={[-0.172, 0.1, 0]} castShadow>
        <boxGeometry args={[0.015, 0.12, 0.17]} />
        <meshStandardMaterial color="#64748b" />
      </mesh>
      <mesh position={[0.172, 0.08, 0]}>
        <boxGeometry args={[0.015, 0.07, 0.17]} />
        <meshStandardMaterial color="#64748b" />
      </mesh>
      {/* nurse-call pad on the bed: its red button presses the board's button */}
      <group position={[-0.06, 0.118, 0.06]}>
        <mesh>
          <boxGeometry args={[0.04, 0.012, 0.06]} />
          <meshStandardMaterial color="#e2e8f0" />
        </mesh>
        <mesh position={[0, 0.009, 0]} onClick={press}>
          <cylinderGeometry args={[0.012, 0.012, 0.008, 16]} />
          <meshStandardMaterial ref={btnMat} color="#ef4444" emissive="#ef4444" emissiveIntensity={0.4} />
        </mesh>
      </group>
      {/* call light above the bed = the kit's RGB strip */}
      <mesh position={[-0.172, 0.22, 0]}>
        <cylinderGeometry args={[0.004, 0.004, 0.12, 6]} />
        <meshStandardMaterial color="#94a3b8" />
      </mesh>
      <mesh position={[-0.172, 0.29, 0]}>
        <sphereGeometry args={[0.025, 16, 12]} />
        <meshStandardMaterial ref={lampMat} color="#334155" emissive="#000000" toneMapped={false} />
      </mesh>
    </group>
  )
}

/** Nurse-station screen: a canvas redrawn with the latest call */
function Station() {
  const { canvas, tex } = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 512
    c.height = 320
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    return { canvas: c, tex: t }
  }, [])
  const last = useRef({ at: 0, key: '' })
  useFrame(() => {
    const now = performance.now()
    if (now - last.current.at < 400) return
    last.current.at = now
    const s = useInt3.getState()
    const msg = s.chat[s.chat.length - 1]
    const key = `${s.apiDown}|${msg?.id}|${s.stats.db}|${s.queue.length}`
    if (key === last.current.key) return
    last.current.key = key
    const g = canvas.getContext('2d')!
    g.fillStyle = '#0b1224'
    g.fillRect(0, 0, 512, 320)
    g.fillStyle = '#fbbf24'
    g.font = `700 30px ${FONT}`
    g.fillText('สถานีพยาบาล · วอร์ด 3', 24, 48)
    g.fillStyle = s.apiDown ? '#7f1d1d' : '#064e3b'
    g.fillRect(24, 68, 220, 40)
    g.fillStyle = '#f8fafc'
    g.font = `600 22px ${FONT}`
    g.fillText(s.apiDown ? 'API ล่ม' : 'API ปกติ', 38, 96)
    g.fillStyle = '#16213f'
    g.fillRect(24, 124, 464, 100)
    g.fillStyle = msg ? '#fde68a' : '#64748b'
    g.font = `700 28px ${FONT}`
    g.fillText(msg ? msg.text : 'ยังไม่มีการเรียก', 40, 168)
    if (msg) {
      g.fillStyle = '#94a3b8'
      g.font = `500 20px ${FONT}`
      g.fillText(new Date(msg.at).toLocaleTimeString('en-GB', { hour12: false }), 40, 204)
    }
    g.fillStyle = '#cbd5e1'
    g.font = `500 22px ${FONT}`
    g.fillText(`บันทึกแล้ว ${s.stats.db} แถว`, 24, 262)
    g.fillText(`รอในคิว ${s.queue.length}`, 24, 294)
    tex.needsUpdate = true
  })
  return (
    <group position={STATION} rotation={[0, 0.3, 0]} onClick={pickOn('station')}>
      <mesh position={[0, 0.005, 0]}>
        <boxGeometry args={[0.16, 0.01, 0.1]} />
        <meshStandardMaterial color="#1f2937" />
      </mesh>
      <mesh position={[0, 0.11, 0]}>
        <cylinderGeometry args={[0.012, 0.012, 0.2, 10]} />
        <meshStandardMaterial color="#374151" />
      </mesh>
      <mesh position={[0, 0.33, 0]} castShadow>
        <boxGeometry args={[0.42, 0.27, 0.02]} />
        <meshStandardMaterial color="#111827" />
      </mesh>
      <mesh position={[0, 0.33, 0.011]}>
        <planeGeometry args={[0.4, 0.25]} />
        <meshBasicMaterial map={tex} toneMapped={false} />
      </mesh>
    </group>
  )
}

function Server() {
  const mats = useRef<Array<THREE.MeshStandardMaterial | null>>([])
  useFrame(() => {
    const s = useInt3.getState()
    const k = (Date.now() - s.pulse.at) / 900
    const glow = s.apiDown ? 0.15 : s.pulse.svc && k < 1 ? 2.2 : 0.6
    for (const m of mats.current) if (m) m.emissiveIntensity = glow
  })
  return (
    <group position={SERVER} onClick={pickOn('server')}>
      {[0, 1, 2].map((i) => (
        <mesh key={i} position={[0, 0.022 + i * 0.042, 0]} castShadow>
          <cylinderGeometry args={[0.055, 0.055, 0.036, 24]} />
          <meshStandardMaterial
            ref={(m) => {
              mats.current[i] = m
            }}
            color="#1e1b4b"
            emissive="#a78bfa"
            emissiveIntensity={0.6}
          />
        </mesh>
      ))}
    </group>
  )
}

export function Int3Extras() {
  const pulse = useRef<THREE.Mesh>(null)
  const pulseMat = useRef<THREE.MeshBasicMaterial>(null)
  useFrame(() => {
    const p = useInt3.getState().pulse
    if (!pulse.current || !pulseMat.current) return
    const k = (Date.now() - p.at) / 700
    pulse.current.visible = k >= 0 && k < 1
    if (!pulse.current.visible) return
    pulse.current.position.lerpVectors(FROM, p.svc ? TO_STATION : TO_BOARD, k)
    pulse.current.position.y += Math.sin(k * Math.PI) * 0.08
    pulseMat.current.color.set(PULSE_COLOR[p.kind])
  })
  return (
    <group>
      <Bed />
      <Station />
      <Server />
      <mesh ref={pulse} visible={false} raycast={() => null}>
        <sphereGeometry args={[0.02, 12, 12]} />
        <meshBasicMaterial ref={pulseMat} color="#34d399" toneMapped={false} />
      </mesh>
    </group>
  )
}
