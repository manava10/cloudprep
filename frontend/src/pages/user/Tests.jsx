import { catalogApi } from '../../api/endpoints'
import CertificationList from '../../components/CertificationList'
import { EmptyState, ErrorState, PageSkeleton, useLoad } from '../../components/ui'
import { useTitle } from '../../hooks/useTitle'

export default function Tests() {
  useTitle('Mock tests')
  const { data, error, loading, reload } = useLoad(({ signal }) => catalogApi.certifications({ signal }), [], 'certs')
  if (loading) return <PageSkeleton />
  if (error) return <ErrorState error={error} onRetry={reload} />
  return (
    <div>
      <h1 className="text-3xl font-bold wide">Mock tests</h1>
      <p className="mt-1 max-w-2xl text-ink-soft">Choose a certification to see its mock tests and your best scores.</p>
      <div className="mt-6">
        {data.length ? (
          <CertificationList certifications={data} />
        ) : (
          <EmptyState title="No certifications yet">An admin hasn't published any mock tests yet. Check back soon.</EmptyState>
        )}
      </div>
    </div>
  )
}
