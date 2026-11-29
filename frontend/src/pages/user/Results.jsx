import { useMemo, useRef, useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Flag, RotateCcw, X } from 'lucide-react'
import { attemptApi } from '../../api/endpoints'
import { Badge, Bubble, Button, ErrorState, PageSkeleton, cx, invalidateCache, primeCache, useLoad, useToast } from '../../components/ui'
import { LETTERS, choose, formatDateTime, formatDuration, pct, stripChooseHint } from '../../lib/format'

const FILTERS = [
  ['all', 'All'],
  ['incorrect', 'Wrong or skipped'],
  ['unanswered', 'Unanswered'],
  ['flagged', 'Flagged'],
]

export default function Results() {
  const { attemptId } = useParams()
  const navigate = useNavigate()
  const toast = useToast()
  // The report itself (instant when we just submitted: the submit response was cached).
  const load = useLoad(() => attemptApi.result(attemptId), [attemptId], `result:${attemptId}`, { revalidate: false })
  // History is only for "+125 since your last attempt"; it loads in the background.
  const historyLoad = useLoad(() => attemptApi.history().catch(() => []), [], 'history')
  const data = load.data
  const [filter, setFilter] = useState('all')
  const [domain, setDomain] = useState(null)
  const [retaking, setRetaking] = useState(false)
  const reviewRef = useRef(null)

  const shown = useMemo(() => {
    if (!data) return []
    let qs = data.questions
    if (domain) qs = qs.filter((q) => q.domain === domain)
    if (filter === 'incorrect') return qs.filter((q) => !q.correct)
    if (filter === 'unanswered') return qs.filter((q) => !q.answered)
    if (filter === 'flagged') return qs.filter((q) => q.flagged)
    return qs
  }, [data, filter, domain])

  if (load.loading) return <PageSkeleton variant="report" />
  if (load.error) {
    if (load.error.code === 'NOT_SUBMITTED') return <Navigate to={`/attempts/${attemptId}`} replace />
    return <ErrorState error={load.error} onRetry={load.reload} />
  }

  const s = data.summary
  // The attempt at the same test, in the same mode, submitted just before this one.
  const previous = (historyLoad.data || [])
    .filter((a) => a.testId === s.testId && a.mode === s.mode && a.status === 'SUBMITTED' && a.id !== s.id)
    .filter((a) => new Date(a.submittedAt) < new Date(s.submittedAt))
    .sort((a, b) => new Date(b.submittedAt) - new Date(a.submittedAt))[0]
  const delta = previous ? s.scaledScore - previous.scaledScore : null
  const weakest = [...data.domainScores].sort((a, b) => a.percent - b.percent)[0]

  const showInReview = (nextFilter, nextDomain, position) => {
    setFilter(nextFilter)
    setDomain(nextDomain)
    requestAnimationFrame(() => {
      const target = position ? document.getElementById(`q-${position}`) : reviewRef.current
      target?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    })
  }
  const inScope = domain ? data.questions.filter((q) => q.domain === domain) : data.questions
  const counts = {
    all: inScope.length,
    incorrect: inScope.filter((q) => !q.correct).length,
    unanswered: inScope.filter((q) => !q.answered).length,
    flagged: inScope.filter((q) => q.flagged).length,
  }

  const retake = async () => {
    setRetaking(true)
    try {
      const session = await attemptApi.start(s.testId, s.mode)
      primeCache(`session:${session.id}`, session)
      invalidateCache('dashboard', 'history', 'cert:')
      navigate(`/attempts/${session.id}`)
    } catch (e) {
      toast(e.message, 'error')
      setRetaking(false)
    }
  }

  return (
    <div>
      <Link to={`/certifications/${s.certificationId}`} className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-soft hover:text-ink">
        <ArrowLeft className="size-4" /> {s.certificationCode} tests
      </Link>

      {/* ---------- score */}
      <section className="mt-4 panel overflow-hidden">
        <div className="grid gap-8 px-6 py-7 md:grid-cols-[auto_1fr] md:items-center md:gap-12 sm:px-8">
          <div>
            <p className="text-sm text-ink-soft">Estimated score</p>
            <p className="display mt-1 tnum text-7xl">
              {s.scaledScore}
              <span className="ml-1 text-2xl font-semibold text-muted" style={{ fontStretch: '100%' }}>/1000</span>
            </p>
            <div className="mt-3">
              {s.passed ? (
                <span className="inline-block rounded-[4px] border-2 border-pass px-2.5 py-0.5 font-bold text-pass wide">Pass</span>
              ) : (
                <span className="inline-block rounded-[4px] border-2 border-omr px-2.5 py-0.5 font-bold text-omr wide">Below pass mark</span>
              )}
            </div>
            {delta != null && (
              <p className="mt-3 text-sm text-ink-soft">
                <span className={cx('font-bold tnum', delta >= 0 ? 'text-pass' : 'text-omr')}>
                  {delta >= 0 ? '+' : '−'}
                  {Math.abs(delta)}
                </span>{' '}
                since your last attempt ({previous.scaledScore})
              </p>
            )}
          </div>
          <div>
            <h1 className="text-xl font-bold">{s.testTitle}</h1>
            <p className="text-sm text-ink-soft">
              {s.certificationName}, {s.mode === 'EXAM' ? 'exam mode' : 'practice mode'}, submitted {formatDateTime(s.submittedAt)}
              {data.autoSubmitted && ' (time ran out)'}
            </p>
            <ScoreScale score={s.scaledScore} pass={data.passingScore} />
            <dl className="mt-5 grid grid-cols-2 gap-y-3 text-sm sm:grid-cols-4">
              <Fact label="Correct" value={`${s.correctCount} of ${s.totalQuestions}`} />
              <Fact label="Percentage" value={pct(s.scorePercent)} />
              <Fact label="Unanswered" value={data.unansweredCount} />
              <Fact label="Time taken" value={formatDuration(data.timeTakenSeconds)} />
            </dl>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 border-t border-rule bg-paper/50 px-6 py-4 sm:px-8">
          <Button onClick={retake} loading={retaking}>
            <RotateCcw className="size-4" /> Retake this test
          </Button>
          <Button variant="secondary" to="/dashboard">
            Back to dashboard
          </Button>
        </div>
      </section>

      {/* ---------- domains */}
      <section className="mt-10">
        <h2 className="text-xl font-bold">Score by domain</h2>
        <p className="mt-1 text-ink-soft">Below 70% in a domain means it needs more study before the real exam.</p>
        <ul className="mt-4 panel divide-y divide-rule">
          {data.domainScores.map((d) => {
            const weak = d.percent < 70
            return (
              <li key={d.domain} className="grid gap-2 px-5 py-4 sm:grid-cols-[15rem_minmax(0,1fr)_7.5rem] sm:items-center sm:gap-6">
                <div className="font-semibold">{d.domain}</div>
                <div className="h-2.5 overflow-hidden rounded-full bg-rule" aria-hidden>
                  <div className={cx('h-full rounded-full', weak ? 'bg-omr' : 'bg-pass')} style={{ width: `${d.percent}%` }} />
                </div>
                <div className="flex items-center gap-3 text-sm tnum sm:justify-end">
                  <button
                    onClick={() => showInReview('all', d.domain)}
                    className="text-ink-soft underline decoration-rule-strong underline-offset-2 hover:text-ink"
                    title={`Review the ${d.total} ${d.domain} questions`}
                  >
                    {d.correct}/{d.total}
                  </button>
                  <span className={cx('w-14 text-right font-bold', weak ? 'text-omr' : 'text-pass')}>{pct(d.percent)}</span>
                </div>
              </li>
            )
          })}
        </ul>
        {weakest && weakest.percent < 70 && (
          <div className="mt-4 flex flex-wrap items-center gap-4 rounded-[6px] border-l-4 border-omr bg-omr-wash px-5 py-4">
            <p className="min-w-0 flex-1">
              <strong>Focus next: {weakest.domain}.</strong> You got {weakest.correct} of {weakest.total} right here. Read the
              explanations for the ones you missed, then retake the test.
            </p>
            <Button variant="secondary" size="sm" onClick={() => showInReview('incorrect', weakest.domain)}>
              Review {weakest.total - weakest.correct} missed questions
            </Button>
          </div>
        )}
      </section>

      {/* ---------- review */}
      <section className="mt-10 scroll-mt-24" ref={reviewRef}>
        <h2 className="text-xl font-bold">Review answers</h2>
        <ResultSheet questions={data.questions} onPick={(position) => showInReview('all', null, position)} />
        <div className="mt-3 flex flex-wrap gap-1.5" role="tablist" aria-label="Filter questions">
          {FILTERS.map(([key, label]) => (
            <button
              key={key}
              role="tab"
              aria-selected={filter === key}
              onClick={() => setFilter(key)}
              className={cx(
                'rounded-full border px-3.5 py-1.5 text-sm font-semibold',
                filter === key ? 'border-ink bg-ink text-white' : 'border-rule-strong bg-sheet text-ink-soft hover:text-ink',
              )}
            >
              {label} <span className="tnum opacity-70">{counts[key]}</span>
            </button>
          ))}
          {domain && (
            <button
              onClick={() => setDomain(null)}
              className="inline-flex items-center gap-1.5 rounded-full border border-pen bg-pen-wash px-3.5 py-1.5 text-sm font-semibold text-pen-dark"
              aria-label={`Remove ${domain} filter`}
            >
              {domain} <X className="size-3.5" />
            </button>
          )}
        </div>

        <div className="mt-5 space-y-4">
          {shown.length === 0 && <p className="panel px-5 py-8 text-center text-ink-soft">No questions in this filter.</p>}
          {shown.map((q) => (
            <ReviewItem key={q.questionId} q={q} />
          ))}
        </div>
      </section>
    </div>
  )
}

function Fact({ label, value }) {
  return (
    <div>
      <dt className="text-ink-soft">{label}</dt>
      <dd className="text-lg font-bold tnum">{value}</dd>
    </div>
  )
}

/** 100-1000 scale with the pass mark and the student's score. */
function ScoreScale({ score, pass }) {
  const pos = (v) => `${((v - 100) / 900) * 100}%`
  return (
    <div className="mt-5" aria-hidden>
      <div className="relative h-2.5 rounded-full bg-rule">
        <div className="absolute inset-y-0 left-0 rounded-full bg-ink" style={{ width: pos(score) }} />
        <div className="absolute -top-1.5 h-5.5 w-0.5 bg-omr" style={{ left: pos(pass) }} />
      </div>
      <div className="relative mt-1.5 h-4 text-xs text-muted tnum">
        <span className="absolute left-0">100</span>
        <span className="absolute -translate-x-1/2 font-semibold text-omr" style={{ left: pos(pass) }}>
          Pass {pass}
        </span>
        <span className="absolute right-0">1000</span>
      </div>
    </div>
  )
}

/** Every question as a bubble: green right, magenta wrong, empty skipped. Click to jump. */
function ResultSheet({ questions, onPick }) {
  return (
    <div className="mt-4 panel px-5 py-4">
      <ol className="flex flex-wrap gap-1.5" aria-label="Jump to a question">
        {questions.map((q) => (
          <li key={q.questionId}>
            <button
              onClick={() => onPick(q.position)}
              aria-label={`Question ${q.position}, ${!q.answered ? 'skipped' : q.correct ? 'correct' : 'wrong'}${q.flagged ? ', flagged' : ''}`}
              className={cx(
                'relative grid size-8 place-items-center rounded-full border-[1.5px] text-xs font-bold tnum',
                !q.answered
                  ? 'border-ink-soft/50 text-ink-soft hover:border-ink'
                  : q.correct
                    ? 'border-pass bg-pass text-white'
                    : 'border-omr bg-omr text-white',
              )}
            >
              {q.position}
              {q.flagged && <span aria-hidden className="absolute -right-0.5 -top-0.5 size-2.5 rounded-full border-2 border-sheet bg-ink" />}
            </button>
          </li>
        ))}
      </ol>
      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-soft">
        <li className="flex items-center gap-1.5"><span className="size-3 rounded-full bg-pass" />Right</li>
        <li className="flex items-center gap-1.5"><span className="size-3 rounded-full bg-omr" />Wrong</li>
        <li className="flex items-center gap-1.5"><span className="size-3 rounded-full border-[1.5px] border-ink-soft/50" />Skipped</li>
        <li className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-ink" />Flagged</li>
      </ul>
    </div>
  )
}

function ReviewItem({ q }) {
  const status = !q.answered ? 'Unanswered' : q.correct ? 'Correct' : 'Incorrect'
  return (
    <article id={`q-${q.position}`} className={cx('panel scroll-mt-24 border-l-4 px-5 py-5', q.correct ? 'border-l-pass' : 'border-l-omr')}>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="font-bold tnum">Question {q.position}</span>
        <Badge tone={q.correct ? 'pass' : 'fail'}>{status}</Badge>
        <Badge>{q.domain}</Badge>
        {q.flagged && (
          <span className="inline-flex items-center gap-1 text-omr">
            <Flag className="size-3.5 fill-current" /> Flagged
          </span>
        )}
      </div>
      <p className="mt-3 max-w-[72ch] font-medium leading-relaxed">{stripChooseHint(q.text)}</p>
      {q.type === 'MULTIPLE' && (
        <p className="mt-1 text-sm font-semibold text-pen">{choose(q.options.filter((o) => o.correct).length)}.</p>
      )}
      <ul className="mt-4 space-y-2">
        {q.options.map((o, i) => {
          const picked = q.selectedOptionIds.includes(o.id)
          const state = o.correct ? (picked ? 'correct' : 'missed') : picked ? 'wrong' : 'empty'
          return (
            <li key={o.id} className="flex items-start gap-3">
              <Bubble label={LETTERS[i]} state={state} size="sm" square={q.type === 'MULTIPLE'} />
              <span className={cx('pt-0.5 text-[15px]', o.correct && 'font-semibold', !o.correct && !picked && 'text-ink-soft')}>
                {o.text}
                {picked && <span className="ml-2 text-xs font-semibold text-muted">Your answer</span>}
              </span>
            </li>
          )
        })}
      </ul>
      {q.explanation && (
        <div className="mt-4 rounded-[6px] bg-paper px-4 py-3 text-[15px]">
          <span className="font-semibold">Why: </span>
          {q.explanation}
        </div>
      )}
    </article>
  )
}
