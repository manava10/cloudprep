import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, BookOpen, Timer, Trash2 } from 'lucide-react'
import { attemptApi, catalogApi } from '../../api/endpoints'
import { DomainWeightBar } from '../../components/CertificationList'
import {
  Badge,
  Button,
  ConfirmModal,
  EmptyState,
  ErrorState,
  Modal,
  PageSkeleton,
  invalidateCache,
  primeCache,
  useLoad,
  useToast,
} from '../../components/ui'
import { useTitle } from '../../hooks/useTitle'
import { formatDate, levelLabel } from '../../lib/format'

export default function CertificationPage() {
  const { certId } = useParams()
  const navigate = useNavigate()
  const toast = useToast()
  const { data, error, loading, reload } = useLoad(({ signal }) => catalogApi.certification(certId, { signal }), [certId], `cert:${certId}`)
  const [pending, setPending] = useState(null) // { test, mode }
  const [starting, setStarting] = useState(false)
  const [discardTarget, setDiscardTarget] = useState(null) // { attemptId, title, mode }
  const [discarding, setDiscarding] = useState(false)

  useTitle(data?.certification ? `${data.certification.code} mock tests` : 'Certification')

  if (loading) return <PageSkeleton />
  if (error) return <ErrorState error={error} onRetry={reload} />
  const { certification: c, tests } = data

  const start = async () => {
    setStarting(true)
    try {
      const session = await attemptApi.start(pending.test.id, pending.mode)
      primeCache(`session:${session.id}`, session) // the runner opens instantly with this
      invalidateCache('dashboard', 'history', 'cert:')
      navigate(`/attempts/${session.id}`)
    } catch (err) {
      toast(err.message, 'error')
      setStarting(false)
    }
  }

  const confirmDiscard = async () => {
    if (!discardTarget) return
    setDiscarding(true)
    try {
      await attemptApi.discard(discardTarget.attemptId)
      try {
        localStorage.removeItem(`cloudprep.struck.${discardTarget.attemptId}`)
      } catch {
        /* ignore */
      }
      invalidateCache('dashboard', 'history', 'cert:')
      toast('Unfinished attempt discarded.')
      setDiscardTarget(null)
      reload()
    } catch (err) {
      toast(err.message, 'error')
    } finally {
      setDiscarding(false)
    }
  }

  return (
    <div>
      <Link to="/tests" className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-soft hover:text-ink">
        <ArrowLeft className="size-4" /> All certifications
      </Link>

      <div className="mt-4 grid gap-8 lg:grid-cols-[1fr_340px]">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="pen">{c.code}</Badge>
            <Badge>{levelLabel(c.level)}</Badge>
          </div>
          <h1 className="mt-2 text-3xl font-bold wide sm:text-4xl">{c.name}</h1>
          {c.description && <p className="mt-2 max-w-2xl text-ink-soft">{c.description}</p>}
        </div>
        <div className="panel self-start px-5 py-4">
          <dl className="grid grid-cols-3 gap-2 text-center">
            <div>
              <dt className="text-xs text-ink-soft">Questions</dt>
              <dd className="text-xl font-bold tnum">{c.questionsPerTest}</dd>
            </div>
            <div>
              <dt className="text-xs text-ink-soft">Time limit</dt>
              <dd className="text-xl font-bold tnum">{c.durationMinutes}m</dd>
            </div>
            <div>
              <dt className="text-xs text-ink-soft">Pass mark</dt>
              <dd className="text-xl font-bold tnum">{c.passingScore}</dd>
            </div>
          </dl>
        </div>
      </div>

      {c.domains.length > 0 && (
        <section className="mt-8 panel px-5 py-5">
          <h2 className="font-bold">What the exam covers</h2>
          <DomainWeightBar domains={c.domains} showLegend className="mt-3" />
        </section>
      )}

      <section className="mt-10">
        <h2 className="text-xl font-bold">Mock tests</h2>
        <div className="mt-3 space-y-3">
          {tests.length === 0 && <EmptyState title="No mock tests yet">The first test for {c.code} is still being prepared.</EmptyState>}
          {tests.map((t) => (
            <article key={t.id} className="panel px-5 py-5">
              <div className="flex flex-wrap items-start gap-x-6 gap-y-4">
                <div className="min-w-0 flex-1">
                  <h3 className="text-lg font-bold">{t.title}</h3>
                  {t.description && <p className="mt-1 text-ink-soft">{t.description}</p>}
                  <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm text-ink-soft">
                    <span>{t.questionCount} questions</span>
                    <span>
                      {t.attemptCount === 0 ? 'Not attempted yet' : `${t.attemptCount} ${t.attemptCount === 1 ? 'attempt' : 'attempts'}`}
                    </span>
                    {t.lastAttemptAt && <span>Last tried {formatDate(t.lastAttemptAt)}</span>}
                  </div>
                </div>
                {t.bestScaledScore != null && (
                  <div className="text-right">
                    <div className="text-xs text-ink-soft">Best score</div>
                    <div className="text-2xl font-bold tnum">
                      {t.bestScaledScore}
                      <span className="text-sm font-medium text-muted">/1000</span>
                    </div>
                    {t.bestPassed ? <Badge tone="pass">Pass</Badge> : <Badge tone="fail">Below pass mark</Badge>}
                  </div>
                )}
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-rule pt-4">
                {t.inProgressExamAttemptId ? (
                  <div className="inline-flex items-center gap-1">
                    <Button to={`/attempts/${t.inProgressExamAttemptId}`}>
                      <Timer className="size-4" /> Resume exam
                    </Button>
                    <Button
                      variant="dangerGhost"
                      size="sm"
                      className="h-10 px-2.5"
                      onClick={() => setDiscardTarget({ attemptId: t.inProgressExamAttemptId, title: t.title, mode: 'exam' })}
                      aria-label={`Discard in-progress exam for ${t.title}`}
                      title="Discard unfinished exam"
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                ) : (
                  <Button onClick={() => setPending({ test: t, mode: 'EXAM' })} disabled={!t.questionCount}>
                    <Timer className="size-4" /> {t.attemptCount ? 'Retake in exam mode' : 'Start in exam mode'}
                  </Button>
                )}

                {t.inProgressPracticeAttemptId ? (
                  <div className="inline-flex items-center gap-1">
                    <Button variant="secondary" to={`/attempts/${t.inProgressPracticeAttemptId}`}>
                      <BookOpen className="size-4" /> Resume practice
                    </Button>
                    <Button
                      variant="dangerGhost"
                      size="sm"
                      className="h-10 px-2.5"
                      onClick={() => setDiscardTarget({ attemptId: t.inProgressPracticeAttemptId, title: t.title, mode: 'practice' })}
                      aria-label={`Discard in-progress practice for ${t.title}`}
                      title="Discard unfinished practice"
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                ) : (
                  <Button variant="secondary" onClick={() => setPending({ test: t, mode: 'PRACTICE' })} disabled={!t.questionCount}>
                    <BookOpen className="size-4" /> Practice mode
                  </Button>
                )}
              </div>
            </article>
          ))}
        </div>
      </section>

      <Modal
        open={Boolean(pending)}
        onClose={() => !starting && setPending(null)}
        title={pending?.mode === 'EXAM' ? 'Start in exam mode' : 'Start practice mode'}
        footer={
          <>
            <Button variant="secondary" onClick={() => setPending(null)} disabled={starting}>
              Cancel
            </Button>
            <Button onClick={start} loading={starting}>
              Start test
            </Button>
          </>
        }
      >
        {pending?.mode === 'EXAM' ? (
          <ul className="list-disc space-y-2 pl-5 text-ink-soft">
            <li>
              You have <strong className="text-ink">{c.durationMinutes} minutes</strong> for {pending.test.questionCount} questions.
            </li>
            <li>The timer keeps running if you close the tab. Your answers are saved as you go.</li>
            <li>When time runs out, the test is submitted automatically.</li>
            <li>Correct answers and explanations appear after you submit.</li>
          </ul>
        ) : (
          <ul className="list-disc space-y-2 pl-5 text-ink-soft">
            <li>There is no timer. Take as long as you need.</li>
            <li>Press "Check answer" to see if you're right and read the explanation.</li>
            <li>You get a full score report when you finish.</li>
          </ul>
        )}
      </Modal>

      <ConfirmModal
        open={Boolean(discardTarget)}
        onClose={() => !discarding && setDiscardTarget(null)}
        title={`Discard unfinished ${discardTarget?.mode}?`}
        confirmLabel="Discard attempt"
        danger
        loading={discarding}
        onConfirm={confirmDiscard}
      >
        This permanently deletes your saved progress for <strong className="text-ink">{discardTarget?.title}</strong> so you can
        start fresh.
      </ConfirmModal>
    </div>
  )
}
