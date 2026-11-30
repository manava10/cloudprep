import { useMemo, useState } from 'react'
import { Search } from 'lucide-react'
import { attemptApi } from '../../api/endpoints'
import AttemptTable from '../../components/AttemptTable'
import {
  Button,
  ConfirmModal,
  EmptyState,
  ErrorState,
  PageSkeleton,
  invalidateCache,
  useLoad,
  useToast,
} from '../../components/ui'
import { useTitle } from '../../hooks/useTitle'

export default function History() {
  useTitle('My attempts')
  const toast = useToast()
  const { data, error, loading, reload, setData } = useLoad(({ signal }) => attemptApi.history({ signal }), [], 'history')
  const [query, setQuery] = useState('')
  const [certFilter, setCertFilter] = useState('all')
  const [modeFilter, setModeFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')
  const [discardTarget, setDiscardTarget] = useState(null)
  const [discarding, setDiscarding] = useState(false)

  const certs = useMemo(() => {
    if (!data) return []
    return [...new Set(data.map((a) => a.certificationCode).filter(Boolean))]
  }, [data])

  const filtered = useMemo(() => {
    if (!data) return []
    const q = query.trim().toLowerCase()
    return data.filter((a) => {
      if (certFilter !== 'all' && a.certificationCode !== certFilter) return false
      if (modeFilter !== 'all' && a.mode !== modeFilter) return false
      if (statusFilter === 'in_progress' && a.status !== 'IN_PROGRESS') return false
      if (statusFilter === 'pass' && !(a.status === 'SUBMITTED' && a.passed)) return false
      if (statusFilter === 'fail' && !(a.status === 'SUBMITTED' && !a.passed)) return false
      if (q && !a.testTitle.toLowerCase().includes(q) && !a.certificationCode.toLowerCase().includes(q)) return false
      return true
    })
  }, [data, query, certFilter, modeFilter, statusFilter])

  if (loading) return <PageSkeleton />
  if (error) return <ErrorState error={error} onRetry={reload} />

  const submitted = data.filter((a) => a.status === 'SUBMITTED')
  const passed = submitted.filter((a) => a.passed).length
  const inProgress = data.length - submitted.length
  const hasFilters = query || certFilter !== 'all' || modeFilter !== 'all' || statusFilter !== 'all'

  const confirmDiscard = async () => {
    if (!discardTarget) return
    setDiscarding(true)
    try {
      await attemptApi.discard(discardTarget.id)
      try {
        localStorage.removeItem(`cloudprep.struck.${discardTarget.id}`)
      } catch {
        /* ignore */
      }
      setData((list) => list.filter((a) => a.id !== discardTarget.id))
      invalidateCache('dashboard', 'cert:')
      toast('Unfinished attempt discarded.')
      setDiscardTarget(null)
    } catch (err) {
      toast(err.message, 'error')
    } finally {
      setDiscarding(false)
    }
  }

  return (
    <div>
      <h1 className="text-3xl font-bold wide">My attempts</h1>
      <p className="mt-1 text-ink-soft">Every test you've started, newest first. Open a report to review your answers.</p>

      {data.length > 0 && (
        <>
          <dl className="mt-5 grid grid-cols-3 gap-3 sm:max-w-lg">
            <div className="panel px-4 py-3">
              <dt className="text-xs text-muted">Submitted</dt>
              <dd className="text-xl font-bold tnum">{submitted.length}</dd>
            </div>
            <div className="panel px-4 py-3">
              <dt className="text-xs text-muted">Passed</dt>
              <dd className="text-xl font-bold tnum text-pass">{passed}</dd>
            </div>
            <div className="panel px-4 py-3">
              <dt className="text-xs text-muted">In progress</dt>
              <dd className="text-xl font-bold tnum text-pen">{inProgress}</dd>
            </div>
          </dl>

          <div className="mt-6 flex flex-wrap items-center gap-2">
            <div className="relative min-w-52 flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
              <input
                className="field pl-9"
                placeholder="Search by test or certification"
                aria-label="Search attempts"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
            {certs.length > 1 && (
              <select
                className="field w-auto"
                aria-label="Filter by certification"
                value={certFilter}
                onChange={(e) => setCertFilter(e.target.value)}
              >
                <option value="all">All certifications</option>
                {certs.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            )}
            <select
              className="field w-auto"
              aria-label="Filter by mode"
              value={modeFilter}
              onChange={(e) => setModeFilter(e.target.value)}
            >
              <option value="all">All modes</option>
              <option value="EXAM">Exam mode</option>
              <option value="PRACTICE">Practice mode</option>
            </select>
            <select
              className="field w-auto"
              aria-label="Filter by result"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">All results</option>
              <option value="pass">Passed</option>
              <option value="fail">Failed</option>
              <option value="in_progress">In progress</option>
            </select>
            {hasFilters && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setQuery('')
                  setCertFilter('all')
                  setModeFilter('all')
                  setStatusFilter('all')
                }}
              >
                Reset
              </Button>
            )}
          </div>
        </>
      )}

      <div className="mt-4">
        {data.length === 0 ? (
          <EmptyState title="No attempts yet" action={<Button to="/tests">Browse mock tests</Button>}>
            Start a mock test and your score reports will be kept here.
          </EmptyState>
        ) : filtered.length === 0 ? (
          <p className="panel px-5 py-8 text-center text-ink-soft">No attempts match these filters.</p>
        ) : (
          <AttemptTable attempts={filtered} onDiscard={setDiscardTarget} />
        )}
      </div>

      <ConfirmModal
        open={Boolean(discardTarget)}
        onClose={() => !discarding && setDiscardTarget(null)}
        title="Discard unfinished attempt?"
        confirmLabel="Discard attempt"
        danger
        loading={discarding}
        onConfirm={confirmDiscard}
      >
        This permanently deletes your in-progress answers for <strong className="text-ink">{discardTarget?.testTitle}</strong>. You
        can start a fresh attempt anytime.
      </ConfirmModal>
    </div>
  )
}
