import { Link } from 'react-router-dom'
import { Trash2 } from 'lucide-react'
import { Badge } from './ui'
import { formatDateTime, formatDuration, pct } from '../lib/format'

export default function AttemptTable({ attempts, onDiscard }) {
  return (
    <>
      {/* Mobile stacked card layout */}
      <ul className="space-y-3 md:hidden">
        {attempts.map((a) => {
          const done = a.status === 'SUBMITTED'
          return (
            <li key={a.id} className="panel px-4 py-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="font-semibold leading-snug">{a.testTitle}</div>
                  <div className="mt-0.5 text-xs text-muted">
                    {a.certificationCode} · {a.mode === 'EXAM' ? 'Exam' : 'Practice'} · {formatDateTime(a.startedAt)}
                  </div>
                </div>
                {!done ? <Badge tone="pen">In progress</Badge> : a.passed ? <Badge tone="pass">Pass</Badge> : <Badge tone="fail">Fail</Badge>}
              </div>
              <div className="mt-3 flex items-center justify-between border-t border-rule pt-3 text-sm">
                <div className="tnum">
                  {done ? (
                    <>
                      <span className="font-bold">{a.scaledScore}</span>
                      <span className="text-muted"> ({pct(a.scorePercent)})</span>
                      {a.timeTakenSeconds != null && <span className="ml-2 text-xs text-ink-soft">· {formatDuration(a.timeTakenSeconds)}</span>}
                    </>
                  ) : (
                    <span className="text-muted">Not submitted</span>
                  )}
                </div>
                <div className="flex items-center gap-3">
                  {!done && onDiscard && (
                    <button
                      type="button"
                      onClick={() => onDiscard(a)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-omr hover:underline"
                    >
                      <Trash2 className="size-3.5" /> Discard
                    </button>
                  )}
                  <Link
                    to={done ? `/attempts/${a.id}/result` : `/attempts/${a.id}`}
                    className="font-semibold text-pen hover:underline"
                  >
                    {done ? 'View report' : 'Resume'}
                  </Link>
                </div>
              </div>
            </li>
          )
        })}
      </ul>

      {/* Desktop table layout */}
      <div className="panel hidden overflow-x-auto md:block">
        <table className="w-full text-left text-[15px]">
          <thead>
            <tr className="border-b border-rule text-sm text-ink-soft">
              <th className="px-5 py-3 font-semibold">Test</th>
              <th className="px-3 py-3 font-semibold">Mode</th>
              <th className="px-3 py-3 font-semibold">Started</th>
              <th className="px-3 py-3 text-right font-semibold">Time</th>
              <th className="px-3 py-3 text-right font-semibold">Score</th>
              <th className="px-3 py-3 font-semibold">Result</th>
              <th className="px-5 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-rule">
            {attempts.map((a) => {
              const done = a.status === 'SUBMITTED'
              return (
                <tr key={a.id} className="hover:bg-paper/50">
                  <td className="px-5 py-3.5">
                    <div className="font-semibold">{a.testTitle}</div>
                    <div className="text-sm text-muted">{a.certificationCode}</div>
                  </td>
                  <td className="px-3 py-3.5 text-ink-soft">{a.mode === 'EXAM' ? 'Exam' : 'Practice'}</td>
                  <td className="px-3 py-3.5 text-ink-soft">{formatDateTime(a.startedAt)}</td>
                  <td className="px-3 py-3.5 text-right tnum text-ink-soft">
                    {done && a.timeTakenSeconds != null ? formatDuration(a.timeTakenSeconds) : <span className="text-muted">–</span>}
                  </td>
                  <td className="px-3 py-3.5 text-right tnum">
                    {done ? (
                      <>
                        <span className="font-bold">{a.scaledScore}</span>
                        <span className="text-muted"> ({pct(a.scorePercent)})</span>
                      </>
                    ) : (
                      <span className="text-muted">–</span>
                    )}
                  </td>
                  <td className="px-3 py-3.5">
                    {!done ? <Badge tone="pen">In progress</Badge> : a.passed ? <Badge tone="pass">Pass</Badge> : <Badge tone="fail">Fail</Badge>}
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <div className="inline-flex items-center gap-3">
                      {!done && onDiscard && (
                        <button
                          type="button"
                          onClick={() => onDiscard(a)}
                          className="inline-flex items-center gap-1 text-sm font-semibold text-omr hover:underline"
                          aria-label={`Discard unfinished ${a.testTitle}`}
                        >
                          <Trash2 className="size-3.5" /> Discard
                        </button>
                      )}
                      <Link
                        to={done ? `/attempts/${a.id}/result` : `/attempts/${a.id}`}
                        className="text-sm font-semibold text-pen hover:underline"
                      >
                        {done ? 'View report' : 'Resume'}
                      </Link>
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </>
  )
}
