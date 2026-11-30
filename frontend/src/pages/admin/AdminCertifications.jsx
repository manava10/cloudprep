import { Link } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import { adminApi } from '../../api/endpoints'
import { DomainWeightBar } from '../../components/CertificationList'
import { Badge, Button, EmptyState, ErrorState, PageSkeleton, useLoad } from '../../components/ui'
import { useTitle } from '../../hooks/useTitle'
import { levelLabel } from '../../lib/format'

export default function AdminCertifications() {
  useTitle('Admin · Certifications')
  const { data, error, loading, reload } = useLoad(({ signal }) => adminApi.certifications({ signal }), [])
  if (loading) return <PageSkeleton />
  if (error) return <ErrorState error={error} onRetry={reload} />

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold wide">Certifications and tests</h1>
          <p className="mt-1 max-w-2xl text-ink-soft">
            Add a certification with its exam-guide domains, then create mock tests and questions inside it.
          </p>
        </div>
        <Button to="/admin/certifications/new">Add certification</Button>
      </div>

      <div className="mt-6">
        {data.length === 0 ? (
          <EmptyState title="No certifications yet" action={<Button to="/admin/certifications/new">Add certification</Button>}>
            Start with the exam code, time limit and domains from the official exam guide.
          </EmptyState>
        ) : (
          <ul className="panel divide-y divide-rule">
            {data.map((c) => (
              <li key={c.id}>
                <Link to={`/admin/certifications/${c.id}`} className="group flex items-center gap-5 px-5 py-5 hover:bg-paper/60">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-lg font-bold">{c.name}</span>
                      <Badge tone="pen">{c.code}</Badge>
                      <Badge>{levelLabel(c.level)}</Badge>
                      {!c.active && <Badge tone="fail">Hidden from students</Badge>}
                    </div>
                    <div className="mt-1.5 flex flex-wrap gap-x-5 text-sm text-ink-soft">
                      <span>{c.testCount} tests</span>
                      <span>{c.questionCount} questions</span>
                      <span>{c.attemptCount} attempts</span>
                      <span>
                        {c.durationMinutes} min, {c.questionsPerTest} questions per test, pass {c.passingScore}
                      </span>
                    </div>
                    {c.domains.length > 0 && <DomainWeightBar domains={c.domains} className="mt-3 max-w-md" />}
                  </div>
                  <ChevronRight className="size-5 text-muted group-hover:text-ink" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
