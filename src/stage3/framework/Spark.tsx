/** Tiny live line chart (no chart library), shared by the Stage 3 panels. */
export function Spark({ values, min, max, color = '#22d3ee', height = 56, label }: { values: number[]; min?: number; max?: number; color?: string; height?: number; label: string }) {
  const w = 300
  const lo = min ?? Math.min(...values, 0)
  const hi = max ?? Math.max(...values, lo + 1)
  const pts = values.map((v, i) => `${(i / Math.max(1, values.length - 1)) * w},${height - ((v - lo) / Math.max(1e-6, hi - lo)) * (height - 6) - 3}`).join(' ')
  return (
    <svg viewBox={`0 0 ${w} ${height}`} className="h-14 w-full" role="img" aria-label={label} preserveAspectRatio="none">
      <rect x={0} y={0} width={w} height={height} rx={8} className="fill-ink-800/70" />
      {values.length > 1 && <polyline points={pts} fill="none" stroke={color} strokeWidth={2.5} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />}
    </svg>
  )
}

/** Half-circle gauge */
export function Gauge({ value, min, max, unit, label, color = '#22d3ee' }: { value: number | null; min: number; max: number; unit: string; label: string; color?: string }) {
  const k = value === null ? 0 : Math.max(0, Math.min(1, (value - min) / (max - min)))
  const a = Math.PI * (1 - k)
  const x = 50 + 38 * Math.cos(a)
  const y = 50 - 38 * Math.sin(a)
  return (
    <figure className="rounded-xl bg-ink-800/70 p-2 text-center">
      <svg viewBox="0 0 100 58" className="mx-auto h-16 w-28" role="img" aria-label={`${label} ${value ?? '—'} ${unit}`}>
        <path d="M12 50 A38 38 0 0 1 88 50" fill="none" stroke="currentColor" strokeWidth={8} className="text-white/10" strokeLinecap="round" />
        <path d={`M12 50 A38 38 0 0 1 ${x.toFixed(2)} ${y.toFixed(2)}`} fill="none" stroke={color} strokeWidth={8} strokeLinecap="round" />
      </svg>
      <figcaption className="-mt-2">
        <span className="font-mono text-lg font-bold text-white">{value === null ? '—' : value}</span>
        <span className="text-xs text-slate-300"> {unit}</span>
        <span className="block text-[11px] text-slate-400">{label}</span>
      </figcaption>
    </figure>
  )
}
