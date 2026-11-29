import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronRight, Play, Timer } from 'lucide-react'
import { attemptApi, catalogApi } from '../../api/endpoints'
import { useAuth } from '../../auth/AuthContext'
import ReadinessGauge from '../../components/ReadinessGauge'
import { Badge, Button, EmptyState, ErrorState, PageSkeleton, cx, useLoad } from '../../components/ui'
import { formatClock, formatDate, pct } from '../../lib/format'

/**
 * The student's home: what to do now, where they stand, what to study, and their last attempts.
 * Everything else (all tests, full history, certifications) lives on its own page.
 */
export default function Dashboard() {
  const { user } = useAuth()
  const { data, error, loading, reload } = useLoad(
    () => Promise.all([catalogApi.dashboard(), attemptApi.history()]).then(([dashboard, history]) => ({ dashboard, history })),
    [],
    'dashboard',
  )
  if (loading) return <PageSkeleton variant="dashboard" />
  if (error) return <ErrorState error={error} onRetry={reload} />

  const d = data.dashboard
  const history = data.history
  const firstName = (user?.fullName || '').split(' ')[0]
  const unfinished = history.filter((a) => a.status === 'IN_PROGRESS')
  const primaryCert = d.certifications[0]
  const startTo = d.certifications.length === 1 && primaryCert ? `/certifications/${primaryCert.id}` : '/tests'

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-bold wide">
          {greeting()}, {firstName}
        </h1>
        {primaryCert && (
          <Button size="lg" to={startTo}>
            <Play className="size-4 fill-current" /> Start a mock test
          </Button>
        )}
      </header>

      {unfinished[0] && <ContinueCard attempt={unfinished[0]} more={unfinished.length - 1} />}

      {d.completedAttempts === 0 ? (
        <FirstRun cert={primaryCert} />
      ) : (
        <>
          <Readiness history={history} certifications={d.certifications} dashboard={d} />

          <div className="grid gap-6 md:grid-cols-2">
            <StudyNext strengths={d.domainStrengths || []} certifications={d.certifications} />
            <RecentAttempts history={history} />
          </div>
        </>
      )}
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

/* ------------------------------------------------------------------ where you stand */

/** Average of the last 3 exam-mode attempts for the certification practised most recently. */
function Readiness({ history, certifications, dashboard: d }) {
  const exams = history.filter((a) => a.status === 'SUBMITTED' && a.mode === 'EXAM' && a.scaledScore != null)
  const code = exams[0]?.certificationCode ?? certifications[0]?.code
  const pass = certifications.find((c) => c.code === code)?.passingScore ?? 700
  const recent = exams.filter((a) => a.certificationCode === code).slice(0, 3)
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

  const best = Math.max(...history.filter((a) => a.scaledScore != null).map((a) => a.scaledScore), 0)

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
          <Stat label="Tests done" value={d.completedAttempts} />
          <Stat label="Best score" value={best ? `${best}` : '–'} />
          <Stat label="Passed" value={`${d.passedAttempts} of ${d.completedAttempts}`} />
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

function StudyNext({ strengths, certifications }) {
  const shown = strengths.slice(0, 3)
  const cert = shown[0] && certifications.find((c) => c.code === shown[0].certificationCode)
  return (
    <section className="panel flex flex-col px-5 py-5">
      <h2 className="font-bold">Study next</h2>
      <p className="mt-0.5 text-sm text-ink-soft">Your weakest domains across all tests.</p>
      {shown.length === 0 ? (
        <p className="mt-4 text-sm text-ink-soft">Finish a test to see which domains need work.</p>
      ) : (
        <ul className="mt-5 space-y-4">
          {shown.map((s) => {
            const weak = s.percent < 70
            return (
              <li key={s.certificationCode + s.domain}>
                <div className="flex items-baseline justify-between gap-3 text-[15px]">
                  <span className="min-w-0 truncate">{s.domain}</span>
                  <span className={cx('shrink-0 font-bold tnum', weak ? 'text-omr' : 'text-pass')}>{pct(s.percent)}</span>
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
  const done = history.filter((a) => a.status === 'SUBMITTED').slice(0, 3)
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
                  {a.mode === 'EXAM' ? 'Exam' : 'Practice'}, {formatDate(a.submittedAt)}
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

function ContinueCard({ attempt: a, more }) {
  const [left, setLeft] = useState(() => secondsLeft(a.deadline))
  useEffect(() => {
    if (!a.deadline) return
    const id = setInterval(() => setLeft(secondsLeft(a.deadline)), 1000)
    return () => clearInterval(id)
  }, [a.deadline])
  return (
    <section className="flex flex-wrap items-center gap-4 rounded-[10px] bg-ink px-5 py-4 text-white sm:px-6">
      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-white/10">
        {a.mode === 'EXAM' ? <Timer className="size-5" /> : <Play className="size-5" />}
      </span>
      <div className="min-w-0 flex-1">
        <div className="font-semibold">Continue {a.testTitle}</div>
        <div className="text-sm text-white/70">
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
      <Link
        to={`/attempts/${a.id}`}
        className="inline-flex h-10 items-center rounded-[6px] bg-white px-4 font-semibold text-ink transition-transform active:scale-[0.985]"
      >
        Resume
      </Link>
    </section>
  )
}

function secondsLeft(deadline) {
  if (!deadline) return null
  return Math.max(0, Math.round((new Date(deadline) - Date.now()) / 1000))
}

/** Shown until the student submits their first test. */
function FirstRun({ cert }) {
  if (!cert) {
    return <EmptyState title="No tests published yet">Check back soon.</EmptyState>
  }
  return (
    <section className="panel relative overflow-hidden py-8 pl-10 pr-8">
      <span aria-hidden className="timing-marks absolute inset-y-0 left-0 w-2" />
      <h2 className="text-2xl font-bold wide">Get your baseline score</h2>
      <p className="mt-2 max-w-2xl text-ink-soft">
        Take one full {cert.code} mock test first. Your report will show which exam domains to focus on. Not ready for the
        clock? Practice mode has no timer and explains every answer.
      </p>
      <p className="mt-4 text-sm text-muted">
        {cert.questionsPerTest} questions, {cert.durationMinutes} minutes, pass mark {cert.passingScore}/1000
      </p>
    </section>
  )
}
