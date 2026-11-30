/**
 * Stylised SVG "set pieces" for the five simulated labs on the home page.
 * Each room has a mid layer (the main set) and a foreground layer (floating props);
 * the page moves them at different speeds for the parallax effect.
 */
export type RoomId = 'aiot' | 'av' | 'twin' | 'integrator' | 'platform'

const glow = (id: string, color: string, std = 6) => (
  <filter id={id} x="-50%" y="-50%" width="200%" height="200%">
    <feGaussianBlur stdDeviation={std} result="b" />
    <feFlood floodColor={color} floodOpacity="0.9" />
    <feComposite in2="b" operator="in" />
    <feMerge>
      <feMergeNode />
      <feMergeNode in="SourceGraphic" />
    </feMerge>
  </filter>
)

/** The robot NOVA-1 as a flat silhouette (shared by twin and integrator rooms). */
function Robot({ x, y, s = 1, fill, stroke, dashed = false }: { x: number; y: number; s?: number; fill: string; stroke: string; dashed?: boolean }) {
  const st = { fill, stroke, strokeWidth: 2.5, strokeDasharray: dashed ? '6 5' : undefined }
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <rect x="-34" y="-150" width="68" height="56" rx="18" {...st} />
      <rect x="-22" y="-132" width="44" height="16" rx="8" fill={dashed ? 'none' : '#0b1026'} stroke={stroke} strokeWidth={2} />
      <circle cx="-10" cy="-124" r="4" fill={stroke} />
      <circle cx="10" cy="-124" r="4" fill={stroke} />
      <rect x="-44" y="-88" width="88" height="96" rx="20" {...st} />
      <rect x="-80" y="-82" width="26" height="80" rx="13" {...st} />
      <rect x="54" y="-82" width="26" height="80" rx="13" {...st} />
      <rect x="-36" y="12" width="28" height="86" rx="14" {...st} />
      <rect x="8" y="12" width="28" height="86" rx="14" {...st} />
      <circle cx="0" cy="-48" r="12" fill="none" stroke={stroke} strokeWidth={2} />
    </g>
  )
}

function AiotMid() {
  return (
    <svg viewBox="0 0 800 520" className="h-full w-full" preserveAspectRatio="xMidYMid slice" aria-hidden>
      <defs>
        {glow('g-aiot', '#22d3ee', 8)}
        <pattern id="holes" width="22" height="22" patternUnits="userSpaceOnUse">
          <circle cx="11" cy="11" r="2.4" fill="#0e7490" />
        </pattern>
        <linearGradient id="board" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#0c4a6e" />
          <stop offset="1" stopColor="#082f49" />
        </linearGradient>
      </defs>
      {/* circuit traces */}
      <g stroke="#22d3ee" strokeOpacity="0.35" strokeWidth="2" fill="none">
        {[60, 120, 180, 240, 300].map((y, i) => (
          <path key={y} d={`M0 ${y} H${200 + i * 30} l40 40 H800`} className="cin-dash" />
        ))}
      </g>
      {/* breadboard */}
      <g transform="translate(250 250) rotate(-8)">
        <rect width="420" height="190" rx="16" fill="#f1f5f9" />
        <rect x="14" y="14" width="392" height="162" fill="url(#holes)" />
        <rect x="0" y="86" width="420" height="18" fill="#e2e8f0" />
        {/* microcontroller */}
        <rect x="-170" y="10" width="150" height="110" rx="10" fill="url(#board)" stroke="#22d3ee" strokeWidth="2" />
        <rect x="-120" y="40" width="50" height="50" rx="6" fill="#020617" filter="url(#g-aiot)" stroke="#67e8f9" />
        {/* LED */}
        <g transform="translate(120 40)" filter="url(#g-aiot)">
          <circle r="20" fill="#f43f5e" className="cin-blink" />
          <rect x="-4" y="18" width="3" height="30" fill="#94a3b8" />
          <rect x="4" y="18" width="3" height="22" fill="#94a3b8" />
        </g>
        {/* sensor */}
        <rect x="250" y="20" width="60" height="70" rx="8" fill="#ffffff" stroke="#0891b2" strokeWidth="3" />
        {[0, 1, 2, 3].map((i) => (
          <rect key={i} x="258" y={30 + i * 14} width="44" height="6" rx="3" fill="#bae6fd" />
        ))}
        {/* wires */}
        <path d="M-20 60 C 40 0, 80 0, 116 30" stroke="#ef4444" strokeWidth="5" fill="none" />
        <path d="M-20 90 C 80 160, 200 140, 270 90" stroke="#22c55e" strokeWidth="5" fill="none" />
      </g>
      {/* voice lamp (stage 2) */}
      <g transform="translate(650 150)" filter="url(#g-aiot)">
        <path d="M-40 0 L40 0 L22 -50 L-22 -50 Z" fill="#fde68a" />
        <rect x="-3" y="0" width="6" height="90" fill="#cbd5e1" />
        <ellipse cx="0" cy="92" rx="34" ry="8" fill="#e2e8f0" />
        {[0, 1, 2].map((i) => (
          <path key={i} d={`M-90 ${20 + i * 22} q -20 -10 0 -20`} stroke="#67e8f9" strokeWidth="3" fill="none" className="cin-blink" style={{ animationDelay: `${i * 0.3}s` }} />
        ))}
      </g>
    </svg>
  )
}

function AvMid() {
  return (
    <svg viewBox="0 0 800 520" className="h-full w-full" preserveAspectRatio="xMidYMid slice" aria-hidden>
      <defs>
        {glow('g-av', '#e879f9', 10)}
        <linearGradient id="beam" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f0abfc" stopOpacity="0.85" />
          <stop offset="1" stopColor="#f0abfc" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="beam2" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#67e8f9" stopOpacity="0.8" />
          <stop offset="1" stopColor="#67e8f9" stopOpacity="0" />
        </linearGradient>
      </defs>
      {/* truss */}
      <rect x="80" y="60" width="640" height="14" fill="#94a3b8" opacity="0.5" />
      {/* beams */}
      {[180, 320, 480, 620].map((x, i) => (
        <g key={x} transform={`translate(${x} 74)`}>
          <polygon points="-10,0 10,0 90,380 -90,380" fill={i % 2 ? 'url(#beam2)' : 'url(#beam)'} className="cin-beam" style={{ animationDelay: `${i * -1.1}s` }} />
          <rect x="-14" y="-12" width="28" height="20" rx="4" fill="#1e1b4b" stroke="#f0abfc" />
        </g>
      ))}
      {/* LED wall */}
      <g transform="translate(250 150)" filter="url(#g-av)">
        <rect width="300" height="150" rx="8" fill="#1e1b4b" />
        {Array.from({ length: 14 }, (_, i) => (
          <rect key={i} x={14 + i * 20} y={150 - 20 - ((i * 37) % 90)} width="12" height={20 + ((i * 37) % 90)} rx="3" fill={i % 3 ? '#e879f9' : '#22d3ee'} className="cin-blink" style={{ animationDelay: `${i * 0.15}s` }} />
        ))}
      </g>
      {/* stage and speakers */}
      <rect x="60" y="400" width="680" height="40" rx="6" fill="#312e81" />
      {[90, 650].map((x) => (
        <g key={x} transform={`translate(${x} 300)`}>
          <rect width="60" height="100" rx="8" fill="#0f172a" stroke="#a78bfa" />
          <circle cx="30" cy="34" r="16" fill="#1e293b" stroke="#c4b5fd" />
          <circle cx="30" cy="74" r="10" fill="#1e293b" stroke="#c4b5fd" />
        </g>
      ))}
      {/* singer */}
      <g transform="translate(400 330)">
        <circle cy="-40" r="16" fill="#f5d0b0" />
        <rect x="-18" y="-22" width="36" height="70" rx="16" fill="#db2777" />
      </g>
    </svg>
  )
}

function TwinMid() {
  return (
    <svg viewBox="0 0 800 520" className="h-full w-full" preserveAspectRatio="xMidYMid slice" aria-hidden>
      <defs>{glow('g-twin', '#2dd4bf', 8)}</defs>
      <Robot x={250} y={360} s={1.3} fill="#e2e8f0" stroke="#94a3b8" />
      {/* data link between the real robot and its twin */}
      <path d="M330 220 C 420 150, 480 150, 560 220" stroke="#5eead4" strokeWidth="3" fill="none" className="cin-dash" />
      <g filter="url(#g-twin)">
        <Robot x={560} y={360} s={1.3} fill="rgba(45,212,191,0.12)" stroke="#5eead4" dashed />
      </g>
      {/* hologram table */}
      <ellipse cx="560" cy="500" rx="140" ry="20" fill="none" stroke="#2dd4bf" strokeWidth="3" filter="url(#g-twin)" />
      {/* scan rings (stage 2: phone 3D scan) */}
      {[0, 1, 2].map((i) => (
        <ellipse key={i} cx="560" cy={250 + i * 70} rx="120" ry="18" fill="none" stroke="#99f6e4" strokeOpacity="0.5" strokeWidth="1.5" className="cin-blink" style={{ animationDelay: `${i * 0.4}s` }} />
      ))}
    </svg>
  )
}

function IntegratorMid() {
  return (
    <svg viewBox="0 0 800 520" className="h-full w-full" preserveAspectRatio="xMidYMid slice" aria-hidden>
      <defs>{glow('g-int', '#fbbf24', 8)}</defs>
      {/* bus lines */}
      <g stroke="#fbbf24" strokeWidth="3" fill="none" opacity="0.8">
        <path d="M0 140 H800" className="cin-dash" />
        <path d="M0 160 H800" className="cin-dash" style={{ animationDirection: 'reverse' }} />
      </g>
      {[160, 320, 480, 640].map((x, i) => (
        <g key={x} transform={`translate(${x} 150)`}>
          <line y1="0" y2="70" stroke="#fde68a" strokeWidth="2" />
          <rect x="-26" y="70" width="52" height="34" rx="6" fill="#1c1917" stroke="#fbbf24" />
          <text x="0" y="93" textAnchor="middle" fontSize="14" fill="#fde68a" fontFamily="monospace">
            ID {i + 1}
          </text>
        </g>
      ))}
      <Robot x={400} y={430} s={1.05} fill="#fef3c7" stroke="#d97706" />
      {/* AI face box (stage 2: photo booth) */}
      <g filter="url(#g-int)">
        <rect x="350" y="210" width="100" height="84" rx="6" fill="none" stroke="#22c55e" strokeWidth="4" />
        <rect x="350" y="188" width="100" height="22" fill="#22c55e" />
        <text x="400" y="204" textAnchor="middle" fontSize="13" fill="#052e16" fontWeight="bold">
          😁 98%
        </text>
      </g>
    </svg>
  )
}

function PlatformMid() {
  return (
    <svg viewBox="0 0 800 520" className="h-full w-full" preserveAspectRatio="xMidYMid slice" aria-hidden>
      <defs>
        {glow('g-plat', '#818cf8', 10)}
        <linearGradient id="rack" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1e1b4b" />
          <stop offset="1" stopColor="#0f172a" />
        </linearGradient>
      </defs>
      {/* cloud */}
      <g transform="translate(400 120)" filter="url(#g-plat)">
        <circle cx="-60" cy="10" r="46" fill="#c7d2fe" />
        <circle cx="0" cy="-10" r="62" fill="#e0e7ff" />
        <circle cx="66" cy="12" r="44" fill="#c7d2fe" />
        <rect x="-100" y="10" width="210" height="46" rx="23" fill="#e0e7ff" />
      </g>
      {/* data streams */}
      {[200, 300, 400, 500, 600].map((x, i) => (
        <path key={x} d={`M400 170 C ${400 + (x - 400) * 0.4} 250, ${x} 260, ${x} 330`} stroke={i % 2 ? '#818cf8' : '#f472b6'} strokeWidth="3" fill="none" className="cin-dash" style={{ animationDelay: `${i * 0.2}s` }} />
      ))}
      {/* server racks */}
      {[160, 260, 360, 460, 560].map((x, i) => (
        <g key={x} transform={`translate(${x} 330)`}>
          <rect width="80" height="160" rx="8" fill="url(#rack)" stroke="#6366f1" />
          {[0, 1, 2, 3, 4, 5].map((r) => (
            <g key={r}>
              <rect x="10" y={14 + r * 24} width="60" height="14" rx="3" fill="#312e81" />
              <circle cx="62" cy={21 + r * 24} r="3" fill={(r + i) % 4 ? '#22c55e' : '#f59e0b'} className="cin-blink" style={{ animationDelay: `${(r + i) * 0.17}s` }} />
            </g>
          ))}
        </g>
      ))}
      {/* phone with clips (stage 2) */}
      <g transform="translate(690 300)" filter="url(#g-plat)">
        <rect width="70" height="130" rx="14" fill="#0b1026" stroke="#a5b4fc" strokeWidth="3" />
        <text x="35" y="78" textAnchor="middle" fontSize="34">
          🐱
        </text>
      </g>
    </svg>
  )
}

/** Floating props in front of each set (moves fastest). */
const FG: Record<RoomId, string[]> = {
  aiot: ['💡', '🌡️', '🎙️', '📡'],
  av: ['🎵', '🎚️', '🎤', '✨'],
  twin: ['📊', '🧊', '📱', '🛰️'],
  integrator: ['🔌', '🤖', '📷', '⚙️'],
  platform: ['☁️', '🛡️', '📈', '▶️'],
}

export function RoomMid({ id }: { id: RoomId }) {
  if (id === 'aiot') return <AiotMid />
  if (id === 'av') return <AvMid />
  if (id === 'twin') return <TwinMid />
  if (id === 'integrator') return <IntegratorMid />
  return <PlatformMid />
}

export function RoomFg({ id }: { id: RoomId }) {
  const spots = [
    [8, 18],
    [86, 26],
    [14, 74],
    [80, 80],
  ]
  return (
    <div className="relative h-full w-full">
      {FG[id].map((e, i) => (
        <span key={i} className="anim-float absolute text-4xl opacity-80 sm:text-5xl" style={{ left: `${spots[i][0]}%`, top: `${spots[i][1]}%`, animationDelay: `${i * 0.6}s`, filter: 'drop-shadow(0 0 14px rgba(255,255,255,0.35))' }}>
          {e}
        </span>
      ))}
    </div>
  )
}
