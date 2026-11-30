import { useMemo, useState } from 'react'
import { RotateCcw, Sliders, Sparkles } from 'lucide-react'
import ReadinessGauge from './ReadinessGauge'
import { Badge, cx } from './ui'

const EXAMS = {
  'CLF-C02': {
    code: 'CLF-C02',
    name: 'Cloud Practitioner',
    pass: 700,
    domains: [
      { name: 'Cloud Concepts', weight: 24 },
      { name: 'Security and Compliance', weight: 30 },
      { name: 'Cloud Technology and Services', weight: 34 },
      { name: 'Billing, Pricing, and Support', weight: 12 },
    ],
  },
  'SAA-C03': {
    code: 'SAA-C03',
    name: 'Solutions Architect – Associate',
    pass: 720,
    domains: [
      { name: 'Design Secure Architectures', weight: 30 },
      { name: 'Design Resilient Architectures', weight: 26 },
      { name: 'Design High-Performing Architectures', weight: 24 },
      { name: 'Design Cost-Optimized Architectures', weight: 20 },
    ],
  },
}

const PRESETS = [
  { label: 'Just starting', values: [65, 52, 58, 60] },
  { label: 'Borderline', values: [72, 68, 66, 75] },
  { label: 'Exam ready', values: [88, 82, 80, 90] },
]

/** Interactive AWS scaled-score calculator with draggable domain sliders. */
export default function ScoreSimulator() {
  const [examKey, setExamKey] = useState('CLF-C02')
  const [scores, setScores] = useState([76, 62, 68, 80])

  const exam = EXAMS[examKey]

  const { weightedPct, scaledScore, passed, bestLever } = useMemo(() => {
    const pct = exam.domains.reduce((sum, d, i) => sum + (d.weight / 100) * (scores[i] ?? 0), 0)
    const scaled = Math.round(100 + 9 * pct)
    const isPass = scaled >= exam.pass
    // Find which domain gives the highest point gain from a +15% improvement (capped at 100%).
    let top = null
    exam.domains.forEach((d, i) => {
      const headroom = Math.min(15, 100 - (scores[i] ?? 0))
      const gain = Math.round((d.weight / 100) * headroom * 9)
      if (!top || gain > top.gain) top = { name: d.name, gain, headroom }
    })
    return { weightedPct: Math.round(pct * 10) / 10, scaledScore: scaled, passed: isPass, bestLever: top }
  }, [exam, scores])

  const update = (idx, val) => {
    setScores((prev) => prev.map((v, i) => (i === idx ? Number(val) : v)))
  }

  return (
    <div className="panel overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule bg-paper/60 px-5 py-4 sm:px-7">
        <div className="flex items-center gap-2">
          <Sliders className="size-4 text-pen" aria-hidden />
          <span className="font-bold">Interactive AWS Score Simulator</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-[7px] border border-rule-strong bg-sheet p-0.5 text-xs" role="tablist" aria-label="Choose AWS exam">
            {Object.values(EXAMS).map((ex) => (
              <button
                key={ex.code}
                type="button"
                role="tab"
                aria-selected={examKey === ex.code}
                onClick={() => setExamKey(ex.code)}
                className={cx(
                  'rounded-[5px] px-2.5 py-1 font-semibold transition-colors',
                  examKey === ex.code ? 'bg-ink text-paper' : 'text-ink-soft hover:text-ink',
                )}
              >
                {ex.code}
              </button>
            ))}
          </div>
          {PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => setScores(p.values)}
              className="rounded-full border border-rule bg-sheet px-2.5 py-1 text-xs font-semibold text-ink-soft transition-colors hover:border-pen hover:text-pen-dark"
            >
              {p.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setScores([76, 62, 68, 80])}
            className="grid size-7 place-items-center rounded text-muted hover:bg-ink/5 hover:text-ink"
            aria-label="Reset sliders"
            title="Reset sliders"
          >
            <RotateCcw className="size-3.5" />
          </button>
        </div>
      </div>

      <div className="grid gap-8 px-5 py-6 sm:px-7 lg:grid-cols-[1.2fr_1fr] lg:items-center">
        <div className="space-y-5">
          {exam.domains.map((d, i) => {
            const val = scores[i] ?? 0
            const weak = val < 70
            return (
              <div key={d.name}>
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <label htmlFor={`sim-${i}`} className="font-semibold text-ink">
                    {d.name}{' '}
                    <span className="font-normal text-muted">({d.weight}% weight)</span>
                  </label>
                  <span className={cx('font-bold tnum', weak ? 'text-omr' : 'text-pass')}>{val}%</span>
                </div>
                <input
                  id={`sim-${i}`}
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  value={val}
                  onChange={(e) => update(i, e.target.value)}
                  className="omr-range mt-2"
                />
              </div>
            )
          })}
        </div>

        <div className="flex flex-col items-center rounded-[10px] border border-rule bg-paper/50 px-5 py-6 text-center">
          <div className="w-full max-w-[250px]">
            <ReadinessGauge score={scaledScore} pass={exam.pass} />
          </div>
          <div className="mt-2 flex items-center gap-2">
            {passed ? <Badge tone="pass">Estimated Pass</Badge> : <Badge tone="fail">{exam.pass - scaledScore} pts below pass</Badge>}
            <span className="text-xs font-semibold text-muted tnum">{weightedPct}% weighted</span>
          </div>
          {bestLever && bestLever.gain > 0 && (
            <p className="mt-3 flex items-start gap-2 rounded-[7px] border border-pen/25 bg-pen-wash/70 px-3 py-2 text-left text-xs text-ink">
              <Sparkles className="mt-0.5 size-3.5 shrink-0 text-pen" aria-hidden />
              <span>
                <strong>Biggest lever:</strong> raising <strong>{bestLever.name}</strong> by +{bestLever.headroom}% adds{' '}
                <strong className="text-pen-dark tnum">+{bestLever.gain} pts</strong> to your scaled score.
              </span>
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
