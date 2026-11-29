import { useEffect, useRef, useState } from 'react'
import { formatDate } from '../lib/format'

/**
 * Scaled scores of submitted attempts over time, with the pass mark as a dashed line.
 * Exam-mode attempts are filled dots, practice-mode attempts are hollow.
 */
export default function ScoreTrend({ attempts, passingScore = 700 }) {
  // Draw at the real container width so labels stay 11px on phones instead of shrinking.
  const box = useRef(null)
  const [W, setW] = useState(640)
  useEffect(() => {
    const el = box.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(([e]) => setW(Math.max(280, Math.round(e.contentRect.width))))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const H = W < 480 ? 200 : 220
  const pad = { l: 40, r: 64, t: 20, b: 30 }
  const iw = W - pad.l - pad.r
  const ih = H - pad.t - pad.b
  const y = (v) => pad.t + ih - ((v - 100) / 900) * ih
  const n = attempts.length
  const x = (i) => pad.l + (n === 1 ? iw / 2 : (i / (n - 1)) * iw)
  const pts = attempts.map((a, i) => [x(i), y(a.scaledScore)])
  const path = pts.map(([px, py], i) => `${i ? 'L' : 'M'}${px.toFixed(1)},${py.toFixed(1)}`).join(' ')
  const labelEvery = Math.ceil(n / (W < 480 ? 3 : 6))

  return (
    <div ref={box}>
    <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} className="block max-w-full" role="img"
      aria-label={`Score trend: ${attempts.map((a) => a.scaledScore).join(', ')}. Pass mark ${passingScore}.`}>
      {[100, 400, 700, 1000].filter((v) => v !== passingScore).map((v) => (
        <g key={v}>
          <line x1={pad.l} x2={W - pad.r} y1={y(v)} y2={y(v)} stroke="var(--color-rule)" />
          <text x={pad.l - 8} y={y(v) + 4} textAnchor="end" fontSize="11" fill="var(--color-muted)">{v}</text>
        </g>
      ))}
      <line x1={pad.l} x2={W - pad.r} y1={y(passingScore)} y2={y(passingScore)} stroke="var(--color-omr)" strokeDasharray="5 4" strokeWidth="1.5" />
      <text x={W - pad.r + 8} y={y(passingScore) + 4} fontSize="11" fontWeight="600" fill="var(--color-omr)">
        Pass {passingScore}
      </text>

      {n > 1 && <path d={path} fill="none" stroke="var(--color-ink)" strokeWidth="2" strokeLinejoin="round" />}
      {attempts.map((a, i) => {
        const [px, py] = pts[i]
        const exam = a.mode === 'EXAM'
        return (
          <g key={a.id}>
            <title>{`${a.scaledScore}/1000, ${exam ? 'exam' : 'practice'} mode, ${formatDate(a.submittedAt)}`}</title>
            <circle cx={px} cy={py} r="5.5" fill={exam ? 'var(--color-ink)' : 'var(--color-sheet)'} stroke="var(--color-ink)" strokeWidth="2" />
            <text x={px} y={py - 11} textAnchor="middle" fontSize="11.5" fontWeight="700" fill="var(--color-ink)"
              stroke="var(--color-sheet)" strokeWidth="4" paintOrder="stroke">
              {a.scaledScore}
            </text>
            {(i % labelEvery === 0 || i === n - 1) && (
              <text x={px} y={H - 8} textAnchor="middle" fontSize="11" fill="var(--color-muted)">
                {new Date(a.submittedAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}
              </text>
            )}
          </g>
        )
      })}
    </svg>
    </div>
  )
}
