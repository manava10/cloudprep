import { Link } from 'react-router-dom'
import { adminApi } from '../../api/endpoints'
import { Badge, Button, ErrorState, PageSkeleton, useLoad } from '../../components/ui'
import { formatDateTime, pct } from '../../lib/format'

export default function AdminOverview() {
  const { data, error, loading, reload } = useLoad(() => adminApi.stats(), [])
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
          <div className="mt-3 panel overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-[15px]">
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
                  <tr key={a.id}>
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
    <div className="px-5 py-5">
      <dt className="text-sm text-ink-soft">{label}</dt>
      <dd className="mt-1 text-3xl font-bold tnum wide">{value}</dd>
      {note && <dd className="text-xs text-muted">{note}</dd>}
    </div>
  )
}
