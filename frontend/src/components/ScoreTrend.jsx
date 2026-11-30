import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { formatDate, pct } from '../lib/format'

/**
 * Interactive scaled score trend over time, with pass mark line, hover tooltips,
 * and click-to-open-report navigation. Exam-mode attempts are filled dots; practice-mode are hollow.
 */
export default function ScoreTrend({ attempts, passingScore = 700 }) {
  const navigate = useNavigate()
  const box = useRef(null)
  const [W, setW] = useState(640)
  const [activeIdx, setActiveIdx] = useState(null)

  // Always plot chronologically (oldest -> newest) regardless of caller ordering.
  const ordered = useMemo(
    () =>
      [...(attempts || [])]
        .filter((a) => a.scaledScore != null && a.submittedAt)
        .sort((a, b) => new Date(a.submittedAt) - new Date(b.submittedAt)),
    [attempts],
  )

  useEffect(() => {
    const el = box.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(([e]) => setW(Math.max(280, Math.round(e.contentRect.width))))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  if (!ordered.length) return null

  const H = W < 480 ? 200 : 220
  const pad = { l: 42, r: 66, t: 22, b: 30 }
  const iw = W - pad.l - pad.r
  const ih = H - pad.t - pad.b
  const y = (v) => pad.t + ih - ((v - 100) / 900) * ih
  const n = ordered.length
  const x = (i) => pad.l + (n === 1 ? iw / 2 : (i / (n - 1)) * iw)
  const pts = ordered.map((a, i) => [x(i), y(a.scaledScore)])
  const path = pts.map(([px, py], i) => `${i ? 'L' : 'M'}${px.toFixed(1)},${py.toFixed(1)}`).join(' ')
  const labelEvery = Math.ceil(n / (W < 480 ? 3 : 6))
  const hovered = activeIdx != null ? ordered[activeIdx] : null
  const hoveredPt = activeIdx != null ? pts[activeIdx] : null

  return (
    <div>
      <div ref={box} className="relative" onMouseLeave={() => setActiveIdx(null)}>
        <svg
          viewBox={`0 0 ${W} ${H}`}
          width={W}
          height={H}
          className="block max-w-full overflow-visible"
          role="img"
          aria-label={`Score trend: ${ordered.map((a) => a.scaledScore).join(', ')}. Pass mark ${passingScore}.`}
        >
          {[100, 400, 700, 1000]
            .filter((v) => Math.abs(v - passingScore) > 35)
            .map((v) => (
              <g key={v}>
                <line x1={pad.l} x2={W - pad.r} y1={y(v)} y2={y(v)} stroke="var(--color-rule)" />
                <text x={pad.l - 8} y={y(v) + 4} textAnchor="end" fontSize="11" fill="var(--color-muted)">
                  {v}
                </text>
              </g>
            ))}

          <line
            x1={pad.l}
            x2={W - pad.r}
            y1={y(passingScore)}
            y2={y(passingScore)}
            stroke="var(--color-omr)"
            strokeDasharray="5 4"
            strokeWidth="1.5"
          />
          <text x={W - pad.r + 8} y={y(passingScore) + 4} fontSize="11" fontWeight="600" fill="var(--color-omr)">
            Pass {passingScore}
          </text>

          {n > 1 && <path d={path} fill="none" stroke="var(--color-ink)" strokeWidth="2" strokeLinejoin="round" />}

          {ordered.map((a, i) => {
            const [px, py] = pts[i]
            const exam = a.mode === 'EXAM'
            const isActive = activeIdx === i
            const dotColor = a.passed ? 'var(--color-pass)' : 'var(--color-ink)'
            const openReport = () => navigate(`/attempts/${a.id}/result`)
            return (
              <g
                key={a.id}
                role="button"
                tabIndex={0}
                className="cursor-pointer outline-none"
                aria-label={`${a.testTitle}, ${a.scaledScore} out of 1000, ${exam ? 'exam' : 'practice'} mode, ${formatDate(a.submittedAt)}. Open score report`}
                onMouseEnter={() => setActiveIdx(i)}
                onFocus={() => setActiveIdx(i)}
                onBlur={() => setActiveIdx(null)}
                onClick={openReport}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    openReport()
                  }
                }}
              >
                {/* Invisible generous hit area */}
                <circle cx={px} cy={py} r="14" fill="transparent" />
                {isActive && <circle cx={px} cy={py} r="9.5" fill="var(--color-pen-wash)" />}
                <circle
                  cx={px}
                  cy={py}
                  r={isActive ? '6.5' : '5.5'}
                  fill={exam ? dotColor : 'var(--color-sheet)'}
                  stroke={dotColor}
                  strokeWidth="2.2"
                />
                {n <= 10 && (
                  <text
                    x={px}
                    y={py - 11}
                    textAnchor="middle"
                    fontSize="11.5"
                    fontWeight="700"
                    fill="var(--color-ink)"
                    stroke="var(--color-sheet)"
                    strokeWidth="4"
                    paintOrder="stroke"
                  >
                    {a.scaledScore}
                  </text>
                )}
                {(i % labelEvery === 0 || i === n - 1) && (
                  <text x={px} y={H - 8} textAnchor="middle" fontSize="11" fill="var(--color-muted)">
                    {new Date(a.submittedAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}
                  </text>
                )}
              </g>
            )
          })}
        </svg>

        {hovered && hoveredPt && (
          <div
            className="pointer-events-none absolute z-10 w-52 rounded-[6px] border border-rule-strong bg-sheet px-3 py-2 text-xs shadow-lg"
            style={{
              left: `${Math.min(Math.max(hoveredPt[0] - 104, 4), Math.max(4, W - 212))}px`,
              top: hoveredPt[1] < 90 ? `${hoveredPt[1] + 16}px` : `${Math.max(4, hoveredPt[1] - 84)}px`,
            }}
          >
            <div className="truncate font-bold text-ink">{hovered.testTitle}</div>
            <div className="mt-0.5 flex items-baseline justify-between gap-2 tnum">
              <span className={hovered.passed ? 'font-bold text-pass' : 'font-bold text-omr'}>
                {hovered.scaledScore}/1000 ({pct(hovered.scorePercent)})
              </span>
              <span className="text-muted">{hovered.mode === 'EXAM' ? 'Exam' : 'Practice'}</span>
            </div>
            <div className="mt-1 flex items-center justify-between text-[11px] text-muted">
              <span>{formatDate(hovered.submittedAt)}</span>
              <span className="font-semibold text-pen">Click to view →</span>
            </div>
          </div>
        )}
      </div>

      <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-ink-soft">
        <li className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-full bg-ink" /> Exam mode
        </li>
        <li className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-full border-2 border-ink bg-sheet" /> Practice mode
        </li>
        <li className="flex items-center gap-1.5">
          <span className="h-0.5 w-4 border-t-2 border-dashed border-omr" /> Pass mark ({passingScore})
        </li>
        <li className="ml-auto text-muted">Click any dot to open its report</li>
      </ul>
    </div>
  )
}
