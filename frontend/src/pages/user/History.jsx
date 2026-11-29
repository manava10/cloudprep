import { attemptApi } from '../../api/endpoints'
import AttemptTable from '../../components/AttemptTable'
import { Button, EmptyState, ErrorState, PageSkeleton, useLoad } from '../../components/ui'

export default function History() {
  const { data, error, loading, reload } = useLoad(() => attemptApi.history(), [], 'history')
  if (loading) return <PageSkeleton />
  if (error) return <ErrorState error={error} onRetry={reload} />
  return (
    <div>
      <h1 className="text-3xl font-bold wide">My attempts</h1>
      <p className="mt-1 text-ink-soft">Every test you've started, newest first. Open a report to review your answers.</p>
      <div className="mt-6">
        {data.length ? (
          <AttemptTable attempts={data} />
        ) : (
          <EmptyState title="No attempts yet" action={<Button to="/tests">Browse mock tests</Button>}>
            Start a mock test and your score reports will be kept here.
          </EmptyState>
        )}
      </div>
    </div>
  )
}
