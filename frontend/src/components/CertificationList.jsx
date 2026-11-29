import { Link } from 'react-router-dom'
import { ChevronRight, Clock, ListChecks } from 'lucide-react'
import { Badge } from './ui'
import { levelLabel } from '../lib/format'

/** Rows of certifications with a weight bar showing how the exam is split across domains. */
export default function CertificationList({ certifications }) {
  return (
    <ul className="panel divide-y divide-rule">
      {certifications.map((c) => (
        <li key={c.id}>
          <Link to={`/certifications/${c.id}`} className="group flex items-center gap-5 px-5 py-5 hover:bg-paper/60">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-lg font-bold">{c.name}</span>
                <Badge tone="pen">{c.code}</Badge>
                <Badge>{levelLabel(c.level)}</Badge>
              </div>
              <div className="mt-1.5 flex flex-wrap gap-x-5 gap-y-1 text-sm text-ink-soft">
                <span className="inline-flex items-center gap-1.5"><ListChecks className="size-4" />{c.questionsPerTest} questions</span>
                <span className="inline-flex items-center gap-1.5"><Clock className="size-4" />{c.durationMinutes} min</span>
                <span>
                  {c.testCount} {c.testCount === 1 ? 'mock test' : 'mock tests'}
                </span>
              </div>
              {c.domains?.length > 0 && <DomainWeightBar domains={c.domains} className="mt-3 max-w-md" />}
            </div>
            <ChevronRight className="size-5 shrink-0 text-muted group-hover:text-ink" aria-hidden />
          </Link>
        </li>
      ))}
    </ul>
  )
}

const SHADES = ['bg-ink', 'bg-pen', 'bg-[#7d8ff0]', 'bg-[#bcc6f7]', 'bg-[#4b5277]', 'bg-[#9aa1c0]']

export function DomainWeightBar({ domains, className = '', showLegend = false }) {
  const total = domains.reduce((s, d) => s + d.weightPercent, 0) || 1
  return (
    <div className={className}>
      <div className="flex h-2 overflow-hidden rounded-full bg-rule" role="img"
        aria-label={domains.map((d) => `${d.name} ${d.weightPercent}%`).join(', ')}>
        {domains.map((d, i) => (
          <span key={d.id ?? d.name} className={`${SHADES[i % SHADES.length]} h-full border-r-2 border-sheet last:border-r-0`}
            style={{ width: `${(d.weightPercent / total) * 100}%` }} />
        ))}
      </div>
      {showLegend && (
        <ul className="mt-3 grid gap-x-6 gap-y-1.5 text-sm sm:grid-cols-2">
          {domains.map((d, i) => (
            <li key={d.id ?? d.name} className="flex items-center gap-2">
              <span className={`size-2.5 shrink-0 rounded-full ${SHADES[i % SHADES.length]}`} aria-hidden />
              <span className="text-ink-soft">{d.name}</span>
              <span className="ml-auto tnum font-semibold">{d.weightPercent}%</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
