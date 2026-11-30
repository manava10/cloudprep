import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowUp,
  ArrowUpDown,
  Bookmark,
  ChevronDown,
  ChevronUp,
  Clock3,
  Flag,
  Layers,
  Printer,
  RotateCcw,
  X,
} from 'lucide-react'
import { attemptApi } from '../../api/endpoints'
import { AnimatedNumber, ConfettiBurst } from '../../components/InteractiveBits'
import { DifficultyMeter, DocsLink, OptionNote, QuestionImage, RichText, ServiceTags, difficultyLabel } from '../../components/QuestionBits'
import { Badge, Bubble, Button, ErrorState, PageSkeleton, cx, invalidateCache, primeCache, useLoad, useToast } from '../../components/ui'
import { useTitle } from '../../hooks/useTitle'
import { LETTERS, choose, formatDateTime, formatDuration, formatShortDuration, pct, stripChooseHint } from '../../lib/format'
import { isQuestionBookmarked, recordMissedQuestions, toggleBookmarkQuestion } from '../../lib/studyStore'

const FILTERS = [
  ['all', 'All'],
  ['incorrect', 'Wrong or skipped'],
  ['unanswered', 'Unanswered'],
  ['flagged', 'Flagged'],
]

const QUADRANT_LABELS = {
  fast_right: 'Fast & Right',
  slow_right: 'Slow & Right',
  fast_wrong: 'Fast & Wrong (rushed)',
  slow_wrong: 'Slow & Wrong (study gap)',
}

export default function Results() {
  const { attemptId } = useParams()
  const navigate = useNavigate()
  const toast = useToast()
  const load = useLoad(({ signal }) => attemptApi.result(attemptId, { signal }), [attemptId], `result:${attemptId}`, { revalidate: false })
  const historyLoad = useLoad(({ signal }) => attemptApi.history({ signal }).catch(() => []), [], 'history')
  const data = load.data

  const [filter, setFilter] = useState('all')
  const [domain, setDomain] = useState(null)
  const [difficulty, setDifficulty] = useState(null)
  const [service, setService] = useState(null)
  const [quadrant, setQuadrant] = useState(null)
  const [sortBy, setSortBy] = useState('order')
  const [collapsedAll, setCollapsedAll] = useState(false)
  const [collapsedMap, setCollapsedMap] = useState({})
  const [bookmarkTick, setBookmarkTick] = useState(0)
  const [showBackTop, setShowBackTop] = useState(false)
  const [retaking, setRetaking] = useState(false)
  const reviewRef = useRef(null)
  const tabRefs = useRef([])

  useTitle(data?.summary ? `${data.summary.scaledScore}/1000 · ${data.summary.testTitle}` : 'Score report')

  // Auto-save missed questions into Study Studio Mistakes Bank when opening a report.
  useEffect(() => {
    if (!data?.questions?.length) return
    recordMissedQuestions(data.questions, { certificationCode: data.summary?.certificationCode })
  }, [data])

  useEffect(() => {
    const onScroll = () => setShowBackTop(window.scrollY > 700)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const avgSec = data?.averageSecondsPerQuestion || 0

  const classifyQuadrant = (q) => {
    if (!avgSec || !q.timeSpentSeconds) return null
    const slow = q.timeSpentSeconds > avgSec
    if (q.correct) return slow ? 'slow_right' : 'fast_right'
    return slow ? 'slow_wrong' : 'fast_wrong'
  }

  const quadrantCounts = useMemo(() => {
    if (!data || !avgSec) return null
    const counts = { fast_right: 0, slow_right: 0, fast_wrong: 0, slow_wrong: 0 }
    data.questions.forEach((q) => {
      if (!q.timeSpentSeconds) return
      const slow = q.timeSpentSeconds > avgSec
      if (q.correct) counts[slow ? 'slow_right' : 'fast_right']++
      else counts[slow ? 'slow_wrong' : 'fast_wrong']++
    })
    return counts
  }, [data, avgSec])

  const shown = useMemo(() => {
    if (!data) return []
    let qs = data.questions
    if (domain) qs = qs.filter((q) => q.domain === domain)
    if (difficulty) qs = qs.filter((q) => q.difficulty === difficulty)
    if (service) qs = qs.filter((q) => (q.services || []).includes(service))
    if (quadrant && avgSec) {
      qs = qs.filter((q) => {
        if (!q.timeSpentSeconds) return false
        const slow = q.timeSpentSeconds > avgSec
        if (quadrant === 'fast_right') return q.correct && !slow
        if (quadrant === 'slow_right') return q.correct && slow
        if (quadrant === 'fast_wrong') return !q.correct && !slow
        return !q.correct && slow
      })
    }
    if (filter === 'incorrect') qs = qs.filter((q) => !q.correct)
    else if (filter === 'unanswered') qs = qs.filter((q) => !q.answered)
    else if (filter === 'flagged') qs = qs.filter((q) => q.flagged)
    if (sortBy === 'slowest') {
      qs = [...qs].sort((a, b) => (b.timeSpentSeconds || 0) - (a.timeSpentSeconds || 0))
    }
    return qs
  }, [data, filter, domain, difficulty, service, quadrant, avgSec, sortBy])

  if (load.loading) return <PageSkeleton variant="report" />
  if (load.error) {
    if (load.error.code === 'NOT_SUBMITTED') return <Navigate to={`/attempts/${attemptId}`} replace />
    return <ErrorState error={load.error} onRetry={load.reload} />
  }

  const s = data.summary
  const missedTotal = data.questions.filter((q) => !q.correct).length
  const previous = (historyLoad.data || [])
    .filter((a) => a.testId === s.testId && a.mode === s.mode && a.status === 'SUBMITTED' && a.id !== s.id)
    .filter((a) => new Date(a.submittedAt) < new Date(s.submittedAt))
    .sort((a, b) => new Date(b.submittedAt) - new Date(a.submittedAt))[0]
  const delta = previous ? s.scaledScore - previous.scaledScore : null
  const weakest = [...data.domainScores].sort((a, b) => a.percent - b.percent)[0]

  const showInReview = (nextFilter, nextDomain, position, nextDifficulty = null, nextService = null, nextQuadrant = null) => {
    setFilter(nextFilter)
    setDomain(nextDomain)
    setDifficulty(nextDifficulty)
    setService(nextService)
    setQuadrant(nextQuadrant)
    if (position) {
      setSortBy('order')
      setCollapsedAll(false)
      setCollapsedMap((m) => ({ ...m, [position]: false }))
    }
    requestAnimationFrame(() => {
      const target = position ? document.getElementById(`q-${position}`) : reviewRef.current
      target?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    })
  }

  const inScope = data.questions.filter(
    (q) =>
      (!domain || q.domain === domain) &&
      (!difficulty || q.difficulty === difficulty) &&
      (!service || (q.services || []).includes(service)) &&
      (!quadrant || classifyQuadrant(q) === quadrant),
  )
  const counts = {
    all: inScope.length,
    incorrect: inScope.filter((q) => !q.correct).length,
    unanswered: inScope.filter((q) => !q.answered).length,
    flagged: inScope.filter((q) => q.flagged).length,
  }

  const toggleAllCollapsed = () => {
    const next = !collapsedAll
    setCollapsedAll(next)
    setCollapsedMap({})
  }

  const isCollapsed = (pos) => (collapsedMap[pos] !== undefined ? collapsedMap[pos] : collapsedAll)
  const toggleOneCollapsed = (pos) => setCollapsedMap((m) => ({ ...m, [pos]: !isCollapsed(pos) }))

  const onTabKeyDown = (e, i) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault()
      const next = (i + 1) % FILTERS.length
      setFilter(FILTERS[next][0])
      tabRefs.current[next]?.focus()
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault()
      const prev = (i - 1 + FILTERS.length) % FILTERS.length
      setFilter(FILTERS[prev][0])
      tabRefs.current[prev]?.focus()
    }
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

  const handleBookmark = (q) => {
    const nowSaved = toggleBookmarkQuestion(q, { source: 'bookmark', certificationCode: s.certificationCode })
    setBookmarkTick((t) => t + 1)
    toast(nowSaved ? 'Bookmarked to Study Studio flashcards.' : 'Removed bookmark.')
  }

  const slowThreshold = avgSec > 0 ? Math.max(30, avgSec * 2) : Infinity

  return (
    <div>
      <ConfettiBurst active={Boolean(s.passed)} />

      <Link to={`/certifications/${s.certificationId}`} className="no-print inline-flex items-center gap-1.5 text-sm font-semibold text-ink-soft hover:text-ink">
        <ArrowLeft className="size-4" /> {s.certificationCode} tests
      </Link>

      {/* ---------- score */}
      <section className="mt-4 panel overflow-hidden">
        <div className="grid gap-8 px-6 py-7 md:grid-cols-[auto_1fr] md:items-center md:gap-12 sm:px-8">
          <div>
            <p className="text-sm text-ink-soft">Estimated score</p>
            <p className="display mt-1 tnum text-7xl">
              <AnimatedNumber value={s.scaledScore} />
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
            <dl className="mt-5 grid grid-cols-2 gap-y-3 text-sm sm:grid-cols-3 xl:grid-cols-5">
              <Fact label="Correct" value={`${s.correctCount} of ${s.totalQuestions}`} />
              <Fact label="Percentage" value={pct(s.scorePercent)} />
              <Fact label="Unanswered" value={data.unansweredCount} />
              <Fact label="Time taken" value={formatDuration(data.timeTakenSeconds)} />
              {avgSec > 0 && <Fact label="Per question" value={formatShortDuration(avgSec)} />}
            </dl>
          </div>
        </div>
        <div className="no-print flex flex-wrap gap-2 border-t border-rule bg-paper/50 px-6 py-4 sm:px-8">
          <Button onClick={retake} loading={retaking}>
            <RotateCcw className="size-4" /> Retake this test
          </Button>
          {missedTotal > 0 && (
            <Button variant="secondary" to="/study?tab=flashcards&source=mistakes">
              <Layers className="size-4 text-pen" /> Drill {missedTotal} missed as flashcards
            </Button>
          )}
          <Button variant="secondary" to="/dashboard">
            Dashboard
          </Button>
          <Button variant="ghost" className="ml-auto" onClick={() => window.print()}>
            <Printer className="size-4" /> Print / PDF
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
                  <div className={cx('bar-grow h-full rounded-full', weak ? 'bg-omr' : 'bg-pass')} style={{ width: `${d.percent}%` }} />
                </div>
                <div className="flex items-center gap-3 text-sm tnum sm:justify-end">
                  <button
                    type="button"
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
          <div className="mt-4 flex flex-wrap items-center gap-4 rounded-[8px] border-l-4 border-omr bg-omr-wash px-5 py-4">
            <p className="min-w-0 flex-1">
              <strong>Focus next: {weakest.domain}.</strong> You got {weakest.correct} of {weakest.total} right here. Read the
              explanations for the ones you missed, then retake the test.
            </p>
            <Button variant="secondary" size="sm" className="no-print" onClick={() => showInReview('incorrect', weakest.domain)}>
              Review {weakest.total - weakest.correct} missed questions
            </Button>
          </div>
        )}
      </section>

      {/* ---------- Time vs. Accuracy Diagnostic Quadrant */}
      {quadrantCounts && (
        <section className="no-print mt-10">
          <h2 className="text-xl font-bold">Time vs. Accuracy breakdown</h2>
          <p className="mt-1 text-ink-soft">
            Compared against your {formatShortDuration(avgSec)} average per question. Click any box to jump straight to those questions.
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ['fast_right', 'Fast & Right', 'Confident mastery', 'border-pass/40 text-pass', quadrantCounts.fast_right],
              ['slow_right', 'Slow & Right', 'Right, work on speed', 'border-pen/40 text-pen', quadrantCounts.slow_right],
              ['fast_wrong', 'Fast & Wrong', 'Possible misread / rush', 'border-omr/40 text-omr', quadrantCounts.fast_wrong],
              ['slow_wrong', 'Slow & Wrong', 'Top study priority', 'border-omr bg-omr-wash/60 text-omr', quadrantCounts.slow_wrong],
            ].map(([id, title, note, tone, n]) => (
              <button
                key={id}
                type="button"
                disabled={n === 0}
                onClick={() => showInReview('all', null, null, null, null, id)}
                className={cx(
                  'panel-interactive flex flex-col items-start border-l-4 px-4 py-4 text-left disabled:pointer-events-none disabled:opacity-50',
                  tone,
                )}
              >
                <span className="text-xs font-bold uppercase tracking-wide">{title}</span>
                <span className="display mt-1.5 text-3xl text-ink tnum">{n}</span>
                <span className="mt-0.5 text-xs text-ink-soft">{note}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* ---------- difficulty */}
      {data.difficultyScores?.length > 0 && (
        <section className="mt-10">
          <h2 className="text-xl font-bold">Score by difficulty</h2>
          <p className="mt-1 text-ink-soft">Every question is worth the same, so misses on easy ones are the cheapest marks to win back.</p>
          <ul className="mt-4 grid gap-3 sm:grid-cols-3">
            {data.difficultyScores.map((d) => (
              <li key={d.difficulty}>
                <button
                  type="button"
                  onClick={() => showInReview('all', null, null, d.difficulty)}
                  className="panel-interactive flex w-full flex-col items-start px-5 py-4 text-left"
                  title={`Review the ${d.total} ${difficultyLabel(d.difficulty).toLowerCase()} questions`}
                >
                  <DifficultyMeter value={d.difficulty} />
                  <span className="mt-2 flex w-full items-baseline justify-between gap-2">
                    <span className="display text-3xl tnum">{pct(d.percent)}</span>
                    <span className="text-sm text-ink-soft tnum">
                      {d.correct}/{d.total}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* ---------- review */}
      <section className="mt-10 scroll-mt-24" ref={reviewRef}>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold">Review answers</h2>
            <p className="mt-0.5 text-sm text-ink-soft">Click any AWS service tag to filter, or bookmark tricky questions to your Study Studio.</p>
          </div>
          <div className="no-print flex flex-wrap items-center gap-2">
            {avgSec > 0 && (
              <button
                type="button"
                onClick={() => setSortBy((s) => (s === 'order' ? 'slowest' : 'order'))}
                className={cx(
                  'inline-flex items-center gap-1.5 rounded-[6px] border px-3 py-1.5 text-xs font-semibold transition-colors',
                  sortBy === 'slowest'
                    ? 'border-pen bg-pen-wash text-pen-dark'
                    : 'border-rule-strong bg-sheet text-ink-soft hover:text-ink',
                )}
              >
                <ArrowUpDown className="size-3.5" />
                {sortBy === 'slowest' ? 'Sorted: Slowest first' : 'Sort: Exam order'}
              </button>
            )}
            <button
              type="button"
              onClick={toggleAllCollapsed}
              className="inline-flex items-center gap-1.5 rounded-[6px] border border-rule-strong bg-sheet px-3 py-1.5 text-xs font-semibold text-ink-soft hover:text-ink"
            >
              {collapsedAll ? <ChevronDown className="size-3.5" /> : <ChevronUp className="size-3.5" />}
              {collapsedAll ? 'Expand all' : 'Collapse all'}
            </button>
          </div>
        </div>

        <ResultSheet questions={data.questions} onPick={(position) => showInReview('all', null, position)} />

        <div className="no-print mt-3 flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Filter questions">
          {FILTERS.map(([key, label], i) => (
            <button
              key={key}
              ref={(el) => {
                tabRefs.current[i] = el
              }}
              type="button"
              role="tab"
              aria-selected={filter === key}
              tabIndex={filter === key ? 0 : -1}
              onClick={() => setFilter(key)}
              onKeyDown={(e) => onTabKeyDown(e, i)}
              className={cx(
                'rounded-full border px-3.5 py-1.5 text-sm font-semibold transition-colors',
                filter === key ? 'border-ink bg-ink text-paper' : 'border-rule-strong bg-sheet text-ink-soft hover:text-ink',
              )}
            >
              {label} <span className="tnum opacity-70">{counts[key]}</span>
            </button>
          ))}
          {domain && <ScopeChip label={domain} onClear={() => setDomain(null)} />}
          {difficulty && <ScopeChip label={difficultyLabel(difficulty)} onClear={() => setDifficulty(null)} />}
          {service && <ScopeChip label={service} onClear={() => setService(null)} />}
          {quadrant && <ScopeChip label={QUADRANT_LABELS[quadrant]} onClear={() => setQuadrant(null)} />}
        </div>

        <div className="mt-5 space-y-4">
          {shown.length === 0 && <p className="panel px-5 py-8 text-center text-ink-soft">No questions in this filter.</p>}
          {shown.map((q) => (
            <ReviewItem
              key={q.questionId}
              q={q}
              collapsed={isCollapsed(q.position)}
              onToggleCollapse={() => toggleOneCollapsed(q.position)}
              isSlow={q.timeSpentSeconds >= slowThreshold}
              bookmarked={bookmarkTick >= 0 && isQuestionBookmarked(q.questionId)}
              onToggleBookmark={() => handleBookmark(q)}
              activeService={service}
              onSelectService={(svc) => {
                setService(svc)
                reviewRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
              }}
            />
          ))}
        </div>
      </section>

      {showBackTop && (
        <button
          type="button"
          onClick={() => reviewRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
          className="no-print fixed bottom-5 right-5 z-40 inline-flex items-center gap-1.5 rounded-full border border-rule-strong bg-sheet px-3.5 py-2 text-xs font-semibold text-ink shadow-lg transition hover:border-ink"
          aria-label="Back to answer sheet"
        >
          <ArrowUp className="size-3.5" /> Answer sheet
        </button>
      )}
    </div>
  )
}

function ScopeChip({ label, onClear }) {
  return (
    <button
      type="button"
      onClick={onClear}
      className="inline-flex items-center gap-1.5 rounded-full border border-pen bg-pen-wash px-3.5 py-1.5 text-sm font-semibold text-pen-dark"
      aria-label={`Remove ${label} filter`}
    >
      {label} <X className="size-3.5" />
    </button>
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

function ScoreScale({ score, pass }) {
  const pos = (v) => `${Math.min(100, Math.max(0, ((v - 100) / 900) * 100))}%`
  const passed = score >= pass
  return (
    <div className="mt-5" aria-hidden>
      <div className="relative h-2.5 rounded-full bg-rule">
        <div className={cx('bar-grow absolute inset-y-0 left-0 rounded-full', passed ? 'bg-pass' : 'bg-ink')} style={{ width: pos(score) }} />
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

function ResultSheet({ questions, onPick }) {
  return (
    <div className="no-print mt-4 panel px-5 py-4">
      <ol className="flex flex-wrap gap-1.5" aria-label="Jump to a question">
        {questions.map((q) => (
          <li key={q.questionId}>
            <button
              type="button"
              onClick={() => onPick(q.position)}
              aria-label={`Question ${q.position}, ${!q.answered ? 'skipped' : q.correct ? 'correct' : 'wrong'}${q.flagged ? ', flagged' : ''}`}
              className={cx(
                'relative grid size-8 place-items-center rounded-full border-[1.5px] text-xs font-bold tnum transition-transform hover:scale-110',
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

function ReviewItem({ q, collapsed, onToggleCollapse, isSlow, bookmarked, onToggleBookmark, activeService, onSelectService }) {
  const status = !q.answered ? 'Unanswered' : q.correct ? 'Correct' : 'Incorrect'
  return (
    <article id={`q-${q.position}`} className={cx('panel scroll-mt-24 border-l-4 px-5 py-5', q.correct ? 'border-l-pass' : 'border-l-omr')}>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="font-bold tnum">Question {q.position}</span>
        <Badge tone={q.correct ? 'pass' : 'fail'}>{status}</Badge>
        <Badge>{q.domain}</Badge>
        <DifficultyMeter value={q.difficulty} />
        {q.flagged && (
          <span className="inline-flex items-center gap-1 text-omr">
            <Flag className="size-3.5 fill-current" /> Flagged
          </span>
        )}
        <div className="ml-auto flex items-center gap-1.5">
          {q.timeSpentSeconds > 0 && (
            <span
              className={cx(
                'inline-flex items-center gap-1 tnum',
                isSlow ? 'rounded-full bg-omr-wash px-2 py-0.5 text-xs font-semibold text-omr' : 'text-muted',
              )}
              title={isSlow ? 'Took more than twice your average time' : 'Time you spent on this question'}
            >
              <Clock3 className="size-3.5" /> {formatShortDuration(q.timeSpentSeconds)}
              {isSlow && ' · Slow'}
            </span>
          )}
          <button
            type="button"
            onClick={onToggleBookmark}
            aria-pressed={bookmarked}
            aria-label={bookmarked ? `Remove question ${q.position} bookmark` : `Bookmark question ${q.position} to Study Studio`}
            title={bookmarked ? 'Bookmarked in Study Studio' : 'Bookmark to Study Studio flashcards'}
            className={cx(
              'no-print grid size-7 place-items-center rounded transition-colors',
              bookmarked ? 'bg-pen-wash text-pen-dark' : 'text-muted hover:bg-ink/5 hover:text-ink',
            )}
          >
            <Bookmark className={cx('size-4', bookmarked && 'fill-current')} />
          </button>
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-expanded={!collapsed}
            aria-label={collapsed ? `Expand question ${q.position}` : `Collapse question ${q.position}`}
            className="no-print grid size-7 place-items-center rounded text-muted hover:bg-ink/5 hover:text-ink"
          >
            {collapsed ? <ChevronDown className="size-4" /> : <ChevronUp className="size-4" />}
          </button>
        </div>
      </div>

      {collapsed ? (
        <p className="mt-2 line-clamp-2 text-sm text-ink-soft">{stripChooseHint(q.text)}</p>
      ) : (
        <>
          <RichText text={stripChooseHint(q.text)} className="mt-3 max-w-[72ch] font-medium leading-relaxed" />
          <QuestionImage src={q.imageUrl} className="mt-3" />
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
                  <span className="min-w-0 pt-0.5">
                    <span className={cx('text-[15px]', o.correct && 'font-semibold', !o.correct && !picked && 'text-ink-soft')}>
                      {o.text}
                      {picked && <span className="ml-2 text-xs font-semibold text-muted">Your answer</span>}
                    </span>
                    <OptionNote text={o.explanation} tone={o.correct ? 'right' : picked ? 'wrong' : 'neutral'} />
                  </span>
                </li>
              )
            })}
          </ul>
          {(q.explanation || q.referenceUrl || q.services?.length > 0) && (
            <div className="mt-4 rounded-[6px] bg-paper px-4 py-3 text-[15px]">
              {q.explanation && <RichText text={q.explanation} />}
              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 empty:hidden">
                <ServiceTags services={q.services} active={activeService} onSelect={onSelectService} />
                <DocsLink href={q.referenceUrl} />
              </div>
            </div>
          )}
        </>
      )}
    </article>
  )
}
