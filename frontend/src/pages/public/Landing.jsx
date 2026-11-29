import { Clock, ListChecks, Target } from 'lucide-react'
import { catalogApi } from '../../api/endpoints'
import { useAuth } from '../../auth/AuthContext'
import { Disclaimer, PublicHeader } from '../../components/PublicLayout'
import { Badge, Button, Spinner, cx, useLoad } from '../../components/ui'
import { levelLabel } from '../../lib/format'
import SampleQuestion from '../../components/SampleQuestion'

// Answers filled in on the hero answer sheet, one row per question (index of the filled bubble).
const SHEET = [1, 3, 0, 2, 2, 0, 3, 1, 0, 2]

export default function Landing() {
  const { user } = useAuth()
  const certs = useLoad(() => catalogApi.publicCertifications(), [])

  return (
    <div className="min-h-screen">
      <PublicHeader />

      <section className="mx-auto grid max-w-6xl items-center gap-12 px-4 pb-20 pt-10 sm:px-6 lg:grid-cols-[1.25fr_1fr] lg:pt-16">
        <div>
          <h1 className="display text-[2.6rem] sm:text-6xl lg:text-[4.1rem]">Sit the AWS exam before it counts.</h1>
          <p className="mt-6 max-w-xl text-lg text-ink-soft">
            Free, full-length mock tests for AWS certifications. 65 questions, the real time limit, and a score report that
            shows exactly which domain needs more work.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            {user ? (
              <Button size="lg" to="/tests">
                Start a mock test
              </Button>
            ) : (
              <>
                <Button size="lg" to="/register">
                  Create free account
                </Button>
                <Button size="lg" variant="secondary" to="/login">
                  Log in
                </Button>
              </>
            )}
          </div>
          <p className="mt-4 text-sm text-muted">No card, no trial. Every test is free.</p>
        </div>

        <AnswerSheet />
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-20 sm:px-6" aria-labelledby="try">
        <div className="grid gap-10 lg:grid-cols-[1fr_1.6fr] lg:items-start">
          <div className="lg:sticky lg:top-8">
            <h2 id="try" className="text-3xl font-bold wide">Try three questions now</h2>
            <p className="mt-3 max-w-md text-ink-soft">
              These come straight from the Cloud Practitioner mock. Pick an answer to see whether you're right and why. You
              don't need an account.
            </p>
          </div>
          <SampleQuestion signedIn={Boolean(user)} />
        </div>
      </section>

      <section className="border-y border-rule bg-sheet">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <h2 className="text-3xl font-bold wide">Certifications you can practise</h2>
          <p className="mt-2 max-w-2xl text-ink-soft">
            Every test follows the official exam guide: the same number of questions, the same time limit and the same
            weighting across domains.
          </p>
          <div className="mt-8">
            {certs.loading ? (
              <Spinner />
            ) : certs.error ? (
              <p className="text-ink-soft">Couldn't load certifications right now.</p>
            ) : certs.data.length === 0 ? (
              <p className="text-ink-soft">No certifications have been published yet.</p>
            ) : (
              <ul className="divide-y divide-rule border-y border-rule">
                {certs.data.map((c) => (
                  <li key={c.id} className="grid gap-4 py-6 md:grid-cols-[1fr_auto] md:items-center">
                    <div>
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="text-xl font-bold">{c.name}</span>
                        <Badge tone="pen">{c.code}</Badge>
                        <Badge>{levelLabel(c.level)}</Badge>
                      </div>
                      {c.description && <p className="mt-1.5 max-w-2xl text-ink-soft">{c.description}</p>}
                      <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm text-ink-soft">
                        <span className="inline-flex items-center gap-1.5"><ListChecks className="size-4" />{c.questionsPerTest} questions</span>
                        <span className="inline-flex items-center gap-1.5"><Clock className="size-4" />{c.durationMinutes} minutes</span>
                        <span className="inline-flex items-center gap-1.5"><Target className="size-4" />Pass at {c.passingScore}/1000</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-4">
                      <span className="text-sm text-muted">
                        {c.testCount} {c.testCount === 1 ? 'mock test' : 'mock tests'}
                      </span>
                      <Button variant="secondary" to={user ? `/certifications/${c.id}` : '/register'}>
                        Practise {c.code}
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <h2 className="text-3xl font-bold wide">How a mock test works</h2>
        <ol className="mt-10 grid gap-10 md:grid-cols-3">
          {[
            ['Pick a test and a mode', 'Exam mode runs the real clock and hides answers until you submit. Practice mode has no timer and explains each answer as you go.'],
            ['Answer, flag and review', 'Move freely between questions. The answer sheet shows what you have answered and what you flagged to revisit.'],
            ['Read your score report', 'See your estimated scaled score, your result in every exam domain, and an explanation for each question.'],
          ].map(([title, body], i) => (
            <li key={title} className="flex gap-4">
              <Bubbleish n={i + 1} />
              <div>
                <h3 className="text-lg font-bold">{title}</h3>
                <p className="mt-1.5 text-ink-soft">{body}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <footer className="border-t border-rule">
        <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
          <Disclaimer className="max-w-3xl" />
        </div>
      </footer>
    </div>
  )
}

function Bubbleish({ n }) {
  return (
    <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full bg-ink text-base font-bold text-white">
      {n}
    </span>
  )
}

/** The hero: a strip of an OMR answer sheet filling itself in. */
function AnswerSheet() {
  return (
    <figure className="relative mx-auto w-full max-w-[400px]" aria-label="An answer sheet being filled in">
      <div className="panel relative overflow-hidden py-6 pl-10 pr-6 shadow-[0_24px_48px_-24px_rgba(26,33,81,0.35)]">
        <span aria-hidden className="timing-marks absolute inset-y-0 left-0 w-3" />
        <div className="flex items-baseline justify-between border-b-2 border-omr/70 pb-3 text-omr">
          <span className="font-bold wide">Answer sheet</span>
          <span className="text-sm font-semibold">CLF-C02</span>
        </div>
        <div className="mt-2 grid grid-cols-[2rem_repeat(4,1fr)] items-center gap-y-2.5 pt-2 text-omr">
          <span />
          {['A', 'B', 'C', 'D'].map((l) => (
            <span key={l} className="text-center text-xs font-bold">
              {l}
            </span>
          ))}
          {SHEET.map((filled, row) => (
            <Row key={row} n={row + 1} filled={filled} delay={350 + row * 170} />
          ))}
        </div>
      </div>
    </figure>
  )
}

function Row({ n, filled, delay }) {
  return (
    <>
      <span className="tnum text-right pr-3 text-sm font-semibold">{n}</span>
      {[0, 1, 2, 3].map((i) => (
        <span key={i} className="flex justify-center">
          <span className="relative grid size-7 place-items-center rounded-full border-[1.5px] border-omr/60">
            {i === filled && (
              <span className={cx('bubble-fill absolute inset-[2px] rounded-full bg-ink')} style={{ animationDelay: `${delay}ms` }} />
            )}
          </span>
        </span>
      ))}
    </>
  )
}
