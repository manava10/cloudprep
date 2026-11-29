/**
 * Half-circle gauge from 100 to 1000 with the pass mark as a tick.
 * `score` is the estimated scaled score (or null when there's no exam-mode attempt yet).
 */
export default function ReadinessGauge({ score, pass = 700 }) {
  const W = 280
  const cx = 140
  const cy = 140
  const r = 112
  const stroke = 18
  const t = (v) => Math.min(1, Math.max(0, (v - 100) / 900))
  const point = (f) => [cx - r * Math.cos(Math.PI * f), cy - r * Math.sin(Math.PI * f)]
  const arc = (f) => {
    const [x0, y0] = point(0)
    const [x1, y1] = point(f)
    return `M ${x0} ${y0} A ${r} ${r} 0 0 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`
  }
  const passF = t(pass)
  const [px] = point(passF)
  const inner = [cx - (r - stroke) * Math.cos(Math.PI * passF), cy - (r - stroke) * Math.sin(Math.PI * passF)]
  const outer = [cx - (r + stroke) * Math.cos(Math.PI * passF), cy - (r + stroke) * Math.sin(Math.PI * passF)]
  const passed = score != null && score >= pass

  return (
    <svg viewBox={`0 0 ${W} 160`} className="block h-auto w-full max-w-[300px]" role="img"
      aria-label={score == null ? 'No exam score yet' : `Estimated score ${score} out of 1000, pass mark ${pass}`}>
      <path d={arc(1)} fill="none" stroke="var(--color-rule)" strokeWidth={stroke} strokeLinecap="round" />
      {score != null && (
        <path
          d={arc(t(score))}
          fill="none"
          stroke={passed ? 'var(--color-pass)' : 'var(--color-ink)'}
          strokeWidth={stroke}
          strokeLinecap="round"
          className="gauge-sweep"
          pathLength="1"
        />
      )}
      <line x1={inner[0]} y1={inner[1]} x2={outer[0]} y2={outer[1]} stroke="var(--color-omr)" strokeWidth="3" strokeLinecap="round" />
      <text x={outer[0] + (px < cx ? -4 : 4)} y={outer[1] - 6} textAnchor={px < cx ? 'end' : 'start'} fontSize="12"
        fontWeight="700" fill="var(--color-omr)">
        Pass {pass}
      </text>
      <text x={cx} y={cy - 18} textAnchor="middle" fontSize="44" fontWeight="800" fill="var(--color-ink)"
        style={{ fontStretch: '118%', fontVariantNumeric: 'tabular-nums' }}>
        {score ?? '–'}
      </text>
      <text x={cx} y={cy + 6} textAnchor="middle" fontSize="13" fill="var(--color-muted)">
        out of 1000
      </text>
      <text x={point(0)[0]} y={cy + 18} textAnchor="middle" fontSize="11" fill="var(--color-muted)">100</text>
      <text x={point(1)[0]} y={cy + 18} textAnchor="middle" fontSize="11" fill="var(--color-muted)">1000</text>
    </svg>
  )
}
