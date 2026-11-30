import { Link } from 'react-router-dom'
import { adminApi } from '../../api/endpoints'
import { Badge, Button, ErrorState, PageSkeleton, useLoad } from '../../components/ui'
import { useTitle } from '../../hooks/useTitle'
import { formatDateTime, pct } from '../../lib/format'

export default function AdminOverview() {
  useTitle('Admin overview')
  const { data, error, loading, reload } = useLoad(({ signal }) => adminApi.stats({ signal }), [])
  if (loading) return <PageSkeleton />
  if (error) return <ErrorState error={error} onRetry={reload} />

  return (
    <div className="space-y-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold wide">Overview</h1>
          <p className="mt-1 text-ink-soft">How students are using CloudPrep.</p>
        </div>
        <Button to="/admin/certifications/new">Add certification</Button>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <dl className="panel grid grid-cols-3 divide-x divide-rule">
          <Stat label="Students" value={data.users} note={`${data.verifiedUsers} verified`} />
          <Stat label="Attempts" value={data.attempts} note={`${data.submittedAttempts} submitted`} />
          <Stat label="Average score" value={pct(data.averageScorePercent)} />
        </dl>
        <dl className="panel grid grid-cols-3 divide-x divide-rule">
          <Stat label="Certifications" value={data.certifications} />
          <Stat label="Mock tests" value={data.mockTests} />
          <Stat label="Questions" value={data.questions} />
        </dl>
      </div>

      <section>
        <h2 className="text-xl font-bold">Latest submitted attempts</h2>
        {data.recentAttempts.length === 0 ? (
          <p className="mt-3 panel px-5 py-8 text-center text-ink-soft">No one has submitted a test yet.</p>
        ) : (
          <>
            {/* Mobile card layout */}
            <ul className="mt-3 space-y-2.5 md:hidden">
              {data.recentAttempts.map((a) => (
                <li key={a.id} className="panel px-4 py-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="truncate font-semibold">{a.userName}</div>
                      <div className="truncate text-xs text-muted">{a.userEmail}</div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="font-bold tnum">{pct(a.scorePercent)}</span>
                      {a.passed ? <Badge tone="pass">Pass</Badge> : <Badge tone="fail">Fail</Badge>}
                    </div>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-rule pt-2 text-xs text-ink-soft">
                    <span>
                      {a.testTitle} ({a.certificationCode}) · {a.mode === 'EXAM' ? 'Exam' : 'Practice'}
                    </span>
                    <span className="text-muted">{formatDateTime(a.submittedAt)}</span>
                  </div>
                </li>
              ))}
            </ul>

            {/* Desktop table layout */}
            <div className="mt-3 panel hidden overflow-x-auto md:block">
              <table className="w-full text-left text-[15px]">
                <thead>
                  <tr className="border-b border-rule text-sm text-ink-soft">
                    <th className="px-5 py-3 font-semibold">Student</th>
                    <th className="px-3 py-3 font-semibold">Test</th>
                    <th className="px-3 py-3 font-semibold">Mode</th>
                    <th className="px-3 py-3 text-right font-semibold">Score</th>
                    <th className="px-5 py-3 font-semibold">Submitted</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-rule">
                  {data.recentAttempts.map((a) => (
                    <tr key={a.id} className="hover:bg-paper/50">
                      <td className="px-5 py-3">
                        <div className="font-semibold">{a.userName}</div>
                        <div className="text-sm text-muted">{a.userEmail}</div>
                      </td>
                      <td className="px-3 py-3">
                        {a.testTitle} <span className="text-muted">({a.certificationCode})</span>
                      </td>
                      <td className="px-3 py-3 text-ink-soft">{a.mode === 'EXAM' ? 'Exam' : 'Practice'}</td>
                      <td className="px-3 py-3 text-right">
                        <span className="mr-2 font-bold tnum">{pct(a.scorePercent)}</span>
                        {a.passed ? <Badge tone="pass">Pass</Badge> : <Badge tone="fail">Fail</Badge>}
                      </td>
                      <td className="px-5 py-3 text-ink-soft">{formatDateTime(a.submittedAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      <p className="text-sm text-ink-soft">
        To add or edit questions, open{' '}
        <Link to="/admin/certifications" className="font-semibold text-pen hover:underline">
          Certifications and tests
        </Link>
        , then choose a mock test.
      </p>
    </div>
  )
}

function Stat({ label, value, note }) {
  return (
    <div className="px-4 py-4 sm:px-5 sm:py-5">
      <dt className="text-xs text-ink-soft sm:text-sm">{label}</dt>
      <dd className="mt-1 text-2xl font-bold tnum wide sm:text-3xl">{value}</dd>
      {note && <dd className="text-xs text-muted">{note}</dd>}
    </div>
  )
}
