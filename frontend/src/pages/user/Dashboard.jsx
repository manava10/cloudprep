import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Calendar, ChevronRight, Flame, Layers, Pencil, Play, Sparkles, Timer, Trash2, Zap } from 'lucide-react'
import { attemptApi, catalogApi } from '../../api/endpoints'
import { useAuth } from '../../auth/AuthContext'
import { AnimatedNumber } from '../../components/InteractiveBits'
import ReadinessGauge from '../../components/ReadinessGauge'
import ScoreTrend from '../../components/ScoreTrend'
import {
  Badge,
  Button,
  ConfirmModal,
  EmptyState,
  ErrorState,
  PageSkeleton,
  cx,
  invalidateCache,
  useLoad,
  useToast,
} from '../../components/ui'
import { useTitle } from '../../hooks/useTitle'
import { formatClock, formatDate, pct } from '../../lib/format'
import {
  buildActivityMap,
  computeStreak,
  getExamTarget,
  getSavedQuestions,
  setExamTarget,
  todayKey,
} from '../../lib/studyStore'

/**
 * The student's interactive study command center: continue card, streak heatmap,
 * exam date countdown, readiness gauge, score trend, weak-domain drills, and recent attempts.
 */
export default function Dashboard() {
  useTitle('Dashboard')
  const { user } = useAuth()
  const toast = useToast()
  const { data, error, loading, reload } = useLoad(
    ({ signal }) =>
      Promise.all([catalogApi.dashboard({ signal }), attemptApi.history({ signal })]).then(([dashboard, history]) => ({
        dashboard,
        history,
      })),
    [],
    'dashboard',
  )
  const [selectedCode, setSelectedCode] = useState(null)
  const [discardTarget, setDiscardTarget] = useState(null)
  const [discarding, setDiscarding] = useState(false)
  const [examTarget, setExamTargetState] = useState(() => getExamTarget())
  const [savedCount] = useState(() => getSavedQuestions().length)

  const certOptions = useMemo(() => {
    if (!data) return []
    const byCode = new Map()
    data.dashboard.certifications.forEach((c) => byCode.set(c.code, c))
    data.history.forEach((a) => {
      if (a.certificationCode && !byCode.has(a.certificationCode)) {
        byCode.set(a.certificationCode, {
          id: a.certificationId,
          code: a.certificationCode,
          name: a.certificationName,
          passingScore: 700,
        })
      }
    })
    return [...byCode.values()]
  }, [data])

  const defaultCode = useMemo(() => {
    if (!data) return null
    const exams = data.history.filter((a) => a.status === 'SUBMITTED' && a.mode === 'EXAM' && a.scaledScore != null)
    const done = data.history.filter((a) => a.status === 'SUBMITTED' && a.scaledScore != null)
    return exams[0]?.certificationCode ?? done[0]?.certificationCode ?? data.dashboard.certifications[0]?.code ?? null
  }, [data])

  const activeCode = selectedCode && certOptions.some((c) => c.code === selectedCode) ? selectedCode : defaultCode
  const activityMap = useMemo(() => buildActivityMap(data?.history || []), [data])
  const streak = useMemo(() => computeStreak(activityMap), [activityMap])

  if (loading) return <PageSkeleton variant="dashboard" />
  if (error) return <ErrorState error={error} onRetry={reload} />

  const d = data.dashboard
  const history = data.history
  const firstName = (user?.fullName || '').split(' ')[0]
  const unfinished = history.filter((a) => a.status === 'IN_PROGRESS')
  const primaryCert = d.certifications.find((c) => c.code === activeCode) || d.certifications[0]
  const startTo = primaryCert ? `/certifications/${primaryCert.id}` : '/tests'

  const activeCert = certOptions.find((c) => c.code === activeCode) || primaryCert
  const scopedSubmitted = history.filter(
    (a) => a.status === 'SUBMITTED' && a.scaledScore != null && (!activeCode || a.certificationCode === activeCode),
  )
  const scopedStrengths = (d.domainStrengths || []).filter((s) => !activeCode || s.certificationCode === activeCode)
  const showCertSwitcher = certOptions.length > 1

  const saveExamTarget = (next) => {
    setExamTarget(next)
    setExamTargetState(next)
    if (next) toast(`Exam countdown set for ${formatDate(next.date)}.`)
  }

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
    <div className="mx-auto max-w-5xl space-y-7">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold wide">
            {greeting()}, {firstName}
          </h1>
          <p className="mt-0.5 text-sm text-ink-soft">
            Press <kbd className="rounded border border-rule-strong bg-sheet px-1.5 py-0.5 font-mono text-[11px] font-semibold">⌘K</kbd> anytime to jump anywhere.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" to="/study">
            <Sparkles className="size-4 text-pen" /> Study Studio
          </Button>
          {primaryCert && (
            <Button size="lg" to={startTo}>
              <Play className="size-4 fill-current" /> Start a mock test
            </Button>
          )}
        </div>
      </header>

      {unfinished[0] && (
        <ContinueCard attempt={unfinished[0]} more={unfinished.length - 1} onDiscard={() => setDiscardTarget(unfinished[0])} />
      )}

      {/* Streak heatmap & Exam countdown row */}
      <div className="grid gap-5 md:grid-cols-[1.35fr_1fr]">
        <ActivityHeatmapCard activityMap={activityMap} streak={streak} />
        <ExamCountdownCard
          target={examTarget}
          defaultCode={activeCert?.code || 'CLF-C02'}
          savedCount={savedCount}
          onSave={saveExamTarget}
        />
      </div>

      {d.completedAttempts === 0 ? (
        <FirstRun cert={primaryCert} />
      ) : (
        <>
          {showCertSwitcher && (
            <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Filter dashboard by certification">
              <span className="text-sm font-semibold text-ink-soft">Certification:</span>
              {certOptions.map((c) => {
                const active = c.code === activeCode
                return (
                  <button
                    key={c.code}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setSelectedCode(c.code)}
                    className={cx(
                      'rounded-full border px-3 py-1 text-sm font-semibold transition-colors',
                      active ? 'border-ink bg-ink text-paper' : 'border-rule-strong bg-sheet text-ink-soft hover:text-ink',
                    )}
                  >
                    {c.code}
                  </button>
                )
              })}
            </div>
          )}

          <Readiness submitted={scopedSubmitted} cert={activeCert} />

          {scopedSubmitted.length > 0 && (
            <section className="panel px-5 py-5 sm:px-6">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <h2 className="font-bold">Score trend {activeCert?.code && `(${activeCert.code})`}</h2>
                  <p className="mt-0.5 text-sm text-ink-soft">
                    Hover any dot for details or click to jump straight into its score report.
                  </p>
                </div>
                <Link to="/history" className="text-sm font-semibold text-pen hover:underline">
                  Full history
                </Link>
              </div>
              <div className="mt-4">
                <ScoreTrend attempts={scopedSubmitted} passingScore={activeCert?.passingScore ?? 700} />
              </div>
            </section>
          )}

          <div className="grid gap-6 md:grid-cols-2">
            <StudyNext
              strengths={scopedStrengths.length ? scopedStrengths : d.domainStrengths || []}
              certifications={d.certifications}
              showCertBadge={showCertSwitcher && scopedStrengths.length === 0}
            />
            <RecentAttempts history={history} />
          </div>
        </>
      )}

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

function greeting() {
  const h = new Date().getHours()
  if (h < 5) return 'Up late'
  if (h < 12) return 'Good morning'
  if (h < 17) return 'Good afternoon'
  return 'Good evening'
}

/* ------------------------------------------------------------------ interactive activity heatmap */

function ActivityHeatmapCard({ activityMap, streak }) {
  const [hovered, setHovered] = useState(null)

  const days = useMemo(() => {
    const out = []
    const now = new Date()
    for (let i = 69; i >= 0; i--) {
      const d = new Date(now)
      d.setDate(now.getDate() - i)
      const key = todayKey(d)
      const count = activityMap[key] || 0
      out.push({
        key,
        label: d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' }),
        count,
        isToday: i === 0,
      })
    }
    return out
  }, [activityMap])

  const activeDays = days.filter((d) => d.count > 0).length

  const tone = (count) => {
    if (count >= 6) return 'bg-pass border-pass'
    if (count >= 3) return 'bg-pen border-pen'
    if (count >= 1) return 'bg-pen/45 border-pen/50'
    return 'bg-paper border-rule'
  }

  return (
    <section className="panel flex flex-col justify-between px-5 py-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-omr-wash px-2.5 py-0.5 text-xs font-bold text-omr tnum">
              <Flame className="size-3.5 fill-current" aria-hidden />
              <AnimatedNumber value={streak} /> day {streak === 1 ? 'streak' : 'streak'}
            </span>
            <span className="text-xs text-muted tnum">{activeDays} active days (10 wks)</span>
          </div>
          <p className="mt-1.5 text-xs text-ink-soft min-h-[16px]">
            {hovered
              ? `${hovered.label}: ${hovered.count ? `${hovered.count} study pts` : 'No activity'}`
              : 'Hover any bubble to inspect daily activity across tests & flashcards.'}
          </p>
        </div>
      </div>

      <div
        className="mt-3 grid grid-cols-14 gap-1.5"
        role="img"
        aria-label={`Study activity over the last 70 days: ${activeDays} active days, ${streak} day streak`}
        onMouseLeave={() => setHovered(null)}
      >
        {days.map((d) => (
          <button
            key={d.key}
            type="button"
            onMouseEnter={() => setHovered(d)}
            onFocus={() => setHovered(d)}
            aria-label={`${d.label}: ${d.count} study points`}
            className={cx(
              'aspect-square w-full rounded-full border transition-transform hover:scale-125',
              tone(d.count),
              d.isToday && 'ring-2 ring-ink ring-offset-1 ring-offset-sheet',
            )}
          />
        ))}
      </div>
    </section>
  )
}

/* ------------------------------------------------------------------ interactive exam countdown */

function ExamCountdownCard({ target, defaultCode, savedCount, onSave }) {
  const [editing, setEditing] = useState(false)
  const [dateInput, setDateInput] = useState(target?.date || '')
  const [nowMs] = useState(() => Date.now())

  const daysLeft = useMemo(() => {
    if (!target?.date) return null
    const targetMs = new Date(`${target.date}T09:00:00`).getTime()
    return Math.ceil((targetMs - nowMs) / 86400000)
  }, [target, nowMs])

  const submit = (e) => {
    e.preventDefault()
    if (!dateInput) {
      onSave(null)
    } else {
      onSave({ date: dateInput, code: defaultCode })
    }
    setEditing(false)
  }

  return (
    <section className="panel flex flex-col justify-between px-5 py-4">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-muted">
          <Calendar className="size-3.5 text-pen" aria-hidden /> Exam target
        </span>
        <button
          type="button"
          onClick={() => {
            setDateInput(target?.date || '')
            setEditing((v) => !v)
          }}
          className="inline-flex items-center gap-1 text-xs font-semibold text-pen hover:underline"
        >
          <Pencil className="size-3" /> {editing ? 'Cancel' : target ? 'Change' : 'Set date'}
        </button>
      </div>

      {editing ? (
        <form onSubmit={submit} className="mt-3 flex items-center gap-2">
          <input
            type="date"
            className="field py-1.5 text-sm"
            aria-label="Target exam date"
            value={dateInput}
            onChange={(e) => setDateInput(e.target.value)}
          />
          <Button type="submit" size="sm">
            Save
          </Button>
        </form>
      ) : target && daysLeft != null ? (
        <div className="mt-2">
          <div className="flex items-baseline gap-2">
            <span className={cx('display text-4xl tnum', daysLeft <= 7 ? 'text-omr' : 'text-ink')}>
              {daysLeft > 0 ? <AnimatedNumber value={daysLeft} /> : '0'}
            </span>
            <span className="text-sm font-semibold text-ink-soft">
              {daysLeft > 0 ? (daysLeft === 1 ? 'day to exam day' : 'days to exam day') : 'Exam day arrived!'}
            </span>
          </div>
          <p className="mt-1 text-xs text-muted">
            {target.code || defaultCode} · {formatDate(target.date)}
            {daysLeft > 7 && ` · Aim for ${Math.max(2, Math.ceil(10 / Math.max(1, Math.floor(daysLeft / 7))))} mocks/week`}
          </p>
        </div>
      ) : (
        <div className="mt-2">
          <p className="text-sm font-semibold text-ink">No exam date booked yet</p>
          <p className="mt-0.5 text-xs text-ink-soft">Set a target date to unlock a live countdown & weekly study pace.</p>
        </div>
      )}

      <div className="mt-3 flex items-center justify-between border-t border-rule pt-2.5 text-xs">
        <span className="text-muted">Study Studio bank</span>
        <Link to="/study?tab=bank" className="font-semibold text-pen hover:underline">
          {savedCount > 0 ? `Review ${savedCount} saved cards →` : 'Explore 20 AWS flashcards →'}
        </Link>
      </div>
    </section>
  )
}

/* ------------------------------------------------------------------ where you stand */

function Readiness({ submitted, cert }) {
  const code = cert?.code
  const pass = cert?.passingScore ?? 700
  const exams = submitted.filter((a) => a.mode === 'EXAM')
  const recent = exams.slice(0, 3)
  const score = recent.length ? Math.round(recent.reduce((s, a) => s + a.scaledScore, 0) / recent.length) : null

  let verdict
  let detail
  if (score == null) {
    verdict = 'Take a timed test to see your readiness'
    detail = 'Readiness is based on exam-mode attempts, because practice mode has no clock.'
  } else if (score >= pass + 50) {
    verdict = 'On track to pass'
    detail = `You're averaging ${score - pass} points above the pass mark of ${pass}.`
  } else if (score >= pass) {
    verdict = 'Just above the pass mark'
    detail = `Only ${score - pass} points of margin, so one weak domain could pull you under ${pass}.`
  } else {
    verdict = `${pass - score} points to go`
    detail = `The pass mark is ${pass}. Study your weakest domain, then take another timed test.`
  }

  const best = submitted.length ? Math.max(...submitted.map((a) => a.scaledScore)) : 0
  const passedCount = submitted.filter((a) => a.passed).length

  return (
    <section className="panel relative grid items-center gap-6 overflow-hidden px-6 py-6 sm:pl-9 md:grid-cols-[250px_1fr]">
      <span aria-hidden className="timing-marks absolute inset-y-0 left-0 w-1.5" />
      <div className="mx-auto w-full max-w-[250px]">
        <ReadinessGauge score={score} pass={pass} />
      </div>
      <div>
        <div className="flex items-center gap-2 text-sm text-ink-soft">
          Exam readiness {code && <Badge tone="pen">{code}</Badge>}
        </div>
        <h2 className={cx('mt-1.5 text-2xl font-bold wide', score != null && score >= pass && 'text-pass')}>{verdict}</h2>
        <p className="mt-1.5 max-w-md text-ink-soft">{detail}</p>

        <dl className="mt-5 flex flex-wrap gap-x-8 gap-y-3 border-t border-rule pt-4">
          <Stat label="Tests done" value={<AnimatedNumber value={submitted.length} />} />
          <Stat label="Best score" value={best ? <AnimatedNumber value={best} /> : '–'} />
          <Stat label="Passed" value={`${passedCount} of ${submitted.length}`} />
        </dl>
      </div>
    </section>
  )
}

function Stat({ label, value }) {
  return (
    <div>
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="text-lg font-bold tnum">{value}</dd>
    </div>
  )
}

/* ------------------------------------------------------------------ what to study */

function StudyNext({ strengths, certifications, showCertBadge = false }) {
  const shown = strengths.slice(0, 4)
  const cert = shown[0] && certifications.find((c) => c.code === shown[0].certificationCode)
  return (
    <section className="panel flex flex-col px-5 py-5">
      <h2 className="font-bold">Study next</h2>
      <p className="mt-0.5 text-sm text-ink-soft">Your weakest domains across submitted attempts—jump straight into drills.</p>
      {shown.length === 0 ? (
        <p className="mt-4 text-sm text-ink-soft">Finish a test to see which domains need work.</p>
      ) : (
        <ul className="mt-5 space-y-4">
          {shown.map((s) => {
            const weak = s.percent < 70
            return (
              <li key={s.certificationCode + s.domain}>
                <div className="flex items-baseline justify-between gap-2 text-[15px]">
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="truncate font-medium">{s.domain}</span>
                    {showCertBadge && <Badge tone="pen">{s.certificationCode}</Badge>}
                  </span>
                  <div className="flex shrink-0 items-center gap-2.5 tnum">
                    {s.answered > 0 && (
                      <span className="text-xs text-muted">
                        {s.correct}/{s.answered}
                      </span>
                    )}
                    <span className={cx('font-bold', weak ? 'text-omr' : 'text-pass')}>{pct(s.percent)}</span>
                    <Link
                      to={`/study?tab=flashcards&domain=${encodeURIComponent(s.domain)}`}
                      className="rounded border border-rule px-1.5 py-0.5 text-[11px] font-semibold text-pen hover:border-pen hover:bg-pen-wash"
                      title={`Drill ${s.domain} flashcards`}
                    >
                      Drill
                    </Link>
                  </div>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-rule">
                  <div className={cx('bar-grow h-full rounded-full', weak ? 'bg-omr' : 'bg-pass')} style={{ width: `${s.percent}%` }} />
                </div>
              </li>
            )
          })}
        </ul>
      )}
      {cert && (
        <Link to={`/certifications/${cert.id}`} className="mt-auto inline-flex items-center gap-1 pt-5 text-sm font-semibold text-pen hover:underline">
          Practise {cert.code} again <ChevronRight className="size-4" />
        </Link>
      )}
    </section>
  )
}

/* ------------------------------------------------------------------ recent attempts */

function RecentAttempts({ history }) {
  const done = history.filter((a) => a.status === 'SUBMITTED').slice(0, 4)
  return (
    <section className="panel flex flex-col">
      <div className="flex items-baseline justify-between px-5 pt-5">
        <h2 className="font-bold">Recent attempts</h2>
        <Link to="/history" className="text-sm font-semibold text-pen hover:underline">
          See all
        </Link>
      </div>
      <ul className="mt-2 divide-y divide-rule">
        {done.map((a) => (
          <li key={a.id}>
            <Link to={`/attempts/${a.id}/result`} className="group flex items-center gap-3.5 px-5 py-3 transition-colors hover:bg-paper/70">
              <span
                className={cx(
                  'grid size-10 shrink-0 place-items-center rounded-full text-[13px] font-bold tnum',
                  a.passed ? 'bg-pass-wash text-pass' : 'bg-omr-wash text-omr',
                )}
              >
                {a.scaledScore}
              </span>
              <div className="min-w-0 flex-1">
                <div className="truncate font-semibold">{a.testTitle}</div>
                <div className="text-sm text-ink-soft">
                  {a.certificationCode} · {a.mode === 'EXAM' ? 'Exam' : 'Practice'}, {formatDate(a.submittedAt)}
                </div>
              </div>
              <ChevronRight className="size-4 text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-ink" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

/* ------------------------------------------------------------------ continue / first run */

function ContinueCard({ attempt: a, more, onDiscard }) {
  const [left, setLeft] = useState(() => secondsLeft(a.deadline))
  useEffect(() => {
    if (!a.deadline) return
    const id = setInterval(() => setLeft(secondsLeft(a.deadline)), 1000)
    return () => clearInterval(id)
  }, [a.deadline])
  return (
    <section className="flex flex-wrap items-center gap-4 rounded-[10px] bg-[#1a2151] px-5 py-4 text-white shadow-md sm:px-6">
      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-white/10">
        {a.mode === 'EXAM' ? <Timer className="size-5" /> : <Play className="size-5" />}
      </span>
      <div className="min-w-0 flex-1">
        <div className="font-semibold">Continue {a.testTitle}</div>
        <div className="text-sm text-white/75">
          {a.mode === 'EXAM' ? 'Exam mode' : 'Practice mode'}
          {a.mode === 'EXAM' && left != null && (
            <span className={cx('ml-2 font-semibold tnum', left < 600 ? 'text-[#ff9db9]' : 'text-white')}>
              {left > 0 ? `${formatClock(left)} left` : 'time is up'}
            </span>
          )}
          {more > 0 && (
            <Link to="/history" className="ml-2 underline decoration-white/40 underline-offset-2 hover:decoration-white">
              +{more} more unfinished
            </Link>
          )}
        </div>
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onDiscard}
          className="inline-flex h-10 items-center gap-1.5 rounded-[6px] border border-white/20 px-3 text-sm font-semibold text-white/80 transition-colors hover:border-white/40 hover:bg-white/10 hover:text-white"
          title="Discard this unfinished attempt"
        >
          <Trash2 className="size-4" aria-hidden />
          <span className="hidden sm:inline">Discard</span>
        </button>
        <Link
          to={`/attempts/${a.id}`}
          className="inline-flex h-10 items-center rounded-[6px] bg-white px-4 font-semibold text-[#1a2151] transition-transform active:scale-[0.985]"
        >
          Resume
        </Link>
      </div>
    </section>
  )
}

function secondsLeft(deadline) {
  if (!deadline) return null
  return Math.max(0, Math.round((new Date(deadline) - Date.now()) / 1000))
}

/** Interactive launchpad shown until the student submits their first mock test. */
function FirstRun({ cert }) {
  if (!cert) {
    return <EmptyState title="No tests published yet">Check back soon.</EmptyState>
  }
  return (
    <div className="grid gap-4 md:grid-cols-3">
      <Link to={`/certifications/${cert.id}`} className="panel-interactive relative overflow-hidden p-5 pl-7">
        <span aria-hidden className="timing-marks absolute inset-y-0 left-0 w-1.5" />
        <Badge tone="pen">{cert.code} Baseline</Badge>
        <h2 className="mt-2.5 text-lg font-bold">Take your first full mock</h2>
        <p className="mt-1 text-sm text-ink-soft">
          {cert.questionsPerTest} questions, {cert.durationMinutes} min, or untimed Practice mode.
        </p>
      </Link>
      <Link to="/study?tab=flashcards" className="panel-interactive p-5">
        <span className="grid size-9 place-items-center rounded-[8px] bg-pen-wash text-pen">
          <Layers className="size-4" />
        </span>
        <h2 className="mt-3 text-lg font-bold">Flip 20 AWS Flashcards</h2>
        <p className="mt-1 text-sm text-ink-soft">Warm up on IAM, S3, VPC, and Pricing with 3D flip cards.</p>
      </Link>
      <Link to="/study?tab=sprint" className="panel-interactive p-5">
        <span className="grid size-9 place-items-center rounded-[8px] bg-pass-wash text-pass">
          <Zap className="size-4" />
        </span>
        <h2 className="mt-3 text-lg font-bold">Play a 5-Question Sprint</h2>
        <p className="mt-1 text-sm text-ink-soft">Fast 2-minute drill to start your daily study streak right now.</p>
      </Link>
    </div>
  )
}
