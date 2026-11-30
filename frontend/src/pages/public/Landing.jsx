import { useState } from 'react'
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Flag,
  Layers,
  ListChecks,
  RotateCcw,
  Sparkles,
  Target,
  Timer,
} from 'lucide-react'
import { catalogApi } from '../../api/endpoints'
import { useAuth } from '../../auth/AuthContext'
import { DomainWeightBar } from '../../components/CertificationList'
import { Disclaimer, PublicHeader } from '../../components/PublicLayout'
import SampleQuestion from '../../components/SampleQuestion'
import ScoreSimulator from '../../components/ScoreSimulator'
import { Badge, Button, Spinner, cx, useLoad } from '../../components/ui'
import { useTitle } from '../../hooks/useTitle'
import { levelLabel } from '../../lib/format'

const INITIAL_SHEET = [1, 3, 0, 2, 2, 0, 3, 1]

const WORKFLOW_STEPS = [
  {
    n: 1,
    icon: Timer,
    title: 'Pick Exam or Practice mode',
    summary: 'Real 90-minute server-enforced clock, or untimed study with instant per-option explanations.',
    highlights: ['Shuffled questions & options every attempt', 'Hide/show timer with 10, 5 & 1-min alerts', 'Auto-saves every click so you can resume anytime'],
  },
  {
    n: 2,
    icon: Flag,
    title: 'Highlight, cross out & flag',
    summary: 'Built like the Pearson VUE test center with power tools that make long scenario stems easy to parse.',
    highlights: ['Highlight constraint keywords in the prompt', 'Cross out eliminated options (right-click or Shift+letter)', 'Scratchpad drawer & filterable OMR answer sheet'],
  },
  {
    n: 3,
    icon: BarChart3,
    title: 'Pinpoint weak domains',
    summary: 'Get an estimated 100–1000 scaled score, domain mastery bars, and Time vs. Accuracy diagnostics.',
    highlights: ['Spot rushed mistakes vs. slow knowledge gaps', 'Click any AWS service tag to filter review questions', 'Export or print clean PDF score reports'],
  },
  {
    n: 4,
    icon: Layers,
    title: 'Drill mistakes with 3D flashcards',
    summary: 'Missed questions automatically flow into your Study Studio alongside curated AWS decks and speed sprints.',
    highlights: ['3D flip flashcards with Space / 1 / 2 keyboard review', 'Rapid-fire 5-question sprint with streak combos', 'Daily study heatmap & target exam countdown'],
  },
]

export default function Landing() {
  useTitle('')
  const { user } = useAuth()
  const certs = useLoad(({ signal }) => catalogApi.publicCertifications({ signal }), [], 'public-certs')
  const [expandedCert, setExpandedCert] = useState(null)
  const [activeStep, setActiveStep] = useState(0)

  return (
    <div className="min-h-screen">
      <div className="hero-glow">
        <PublicHeader />

        <main id="main-content" tabIndex={-1} className="outline-none">
          {/* ---------- Hero */}
          <section className="mx-auto grid max-w-6xl items-center gap-12 px-4 pb-16 pt-8 sm:px-6 lg:grid-cols-[1.15fr_1fr] lg:pb-20 lg:pt-14">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-pen/25 bg-pen-wash/80 px-3 py-1 text-xs font-bold text-pen-dark">
                <Sparkles className="size-3.5 text-pen" aria-hidden />
                Free AWS Exam Simulator · OMR + Study Studio
              </div>
              <h1 className="display mt-5 text-[2.6rem] sm:text-6xl lg:text-[4.1rem]">
                Sit the AWS exam before it counts.
              </h1>
              <p className="mt-5 max-w-xl text-lg text-ink-soft">
                Full-length 65-question mock exams with a real server-enforced timer, phrase highlighter, per-option
                explanations, domain analytics, and 3D flashcards—completely free.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                {user ? (
                  <>
                    <Button size="lg" to="/tests">
                      Start a mock test <ArrowRight className="size-4" />
                    </Button>
                    <Button size="lg" variant="secondary" to="/study">
                      Open Study Studio
                    </Button>
                  </>
                ) : (
                  <>
                    <Button size="lg" to="/register">
                      Create free account <ArrowRight className="size-4" />
                    </Button>
                    <Button size="lg" variant="secondary" to="/login">
                      Log in
                    </Button>
                  </>
                )}
              </div>
              <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-ink-soft">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="size-4 text-pass" /> No card required
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="size-4 text-pass" /> Official exam weightings
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="size-4 text-pass" /> Unlimited retakes
                </span>
              </div>
            </div>

            <InteractiveHeroShowcase />
          </section>

          {/* ---------- Quick capability strip */}
          <section className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
            <dl className="panel grid grid-cols-2 divide-y divide-rule sm:grid-cols-4 sm:divide-x sm:divide-y-0">
              {[
                ['65 Qs', 'Full exam length & weighting'],
                ['90–130 min', 'Server-enforced live timer'],
                ['3D Studio', 'Flashcards & rapid sprints'],
                ['$0', 'Free forever, no paywalls'],
              ].map(([big, label]) => (
                <div key={big} className="px-5 py-4">
                  <dt className="display text-2xl text-pen tnum">{big}</dt>
                  <dd className="mt-0.5 text-xs font-medium text-ink-soft">{label}</dd>
                </div>
              ))}
            </dl>
          </section>
        </main>
      </div>

      {/* ---------- Try 5 real questions */}
      <section className="mx-auto max-w-6xl px-4 pb-20 sm:px-6" aria-labelledby="try">
        <div className="grid gap-10 lg:grid-cols-[1fr_1.65fr] lg:items-start">
          <div className="lg:sticky lg:top-8">
            <Badge tone="pen">Interactive preview</Badge>
            <h2 id="try" className="mt-3 text-3xl font-bold wide">Try 5 real AWS questions now</h2>
            <p className="mt-3 max-w-md text-ink-soft">
              Includes scenario questions, an IAM JSON policy snippet, and a "Choose TWO" multiple-response question. Right-click
              options to cross them out—no account needed.
            </p>
            <div className="mt-5 flex flex-wrap gap-2 text-xs text-muted">
              <span className="rounded-full border border-rule bg-sheet px-2.5 py-1">IAM JSON policy</span>
              <span className="rounded-full border border-rule bg-sheet px-2.5 py-1">Choose TWO</span>
              <span className="rounded-full border border-rule bg-sheet px-2.5 py-1">Per-option notes</span>
            </div>
          </div>
          <SampleQuestion signedIn={Boolean(user)} />
        </div>
      </section>

      {/* ---------- Interactive AWS Score Simulator */}
      <section className="border-y border-rule bg-sheet/85 py-16" aria-labelledby="sim-heading">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="max-w-2xl">
            <Badge tone="pass">Exam planner</Badge>
            <h2 id="sim-heading" className="mt-3 text-3xl font-bold wide">See how domain weights shape your score</h2>
            <p className="mt-2 text-ink-soft">
              AWS exams weight domains differently. Drag the sliders below to see how your accuracy across each domain translates
              into an estimated 100–1000 scaled score—and where studying pays off fastest.
            </p>
          </div>
          <div className="mt-8">
            <ScoreSimulator />
          </div>
        </div>
      </section>

      {/* ---------- Certifications */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <h2 className="text-3xl font-bold wide">Certifications you can practise</h2>
        <p className="mt-2 max-w-2xl text-ink-soft">
          Every test follows the official exam guide: the same number of questions, the same time limit and the same weighting
          across domains.
        </p>
        <div className="mt-8">
          {certs.loading ? (
            <Spinner />
          ) : certs.error ? (
            <p className="panel px-5 py-6 text-ink-soft">Start the backend server to load published certifications.</p>
          ) : certs.data.length === 0 ? (
            <p className="panel px-5 py-6 text-ink-soft">No certifications have been published yet.</p>
          ) : (
            <ul className="space-y-4">
              {certs.data.map((c) => {
                const isExpanded = expandedCert === c.id
                return (
                  <li key={c.id} className="panel-interactive overflow-hidden px-5 py-6 sm:px-6">
                    <div className="grid gap-4 md:grid-cols-[1fr_auto] md:items-center">
                      <div>
                        <div className="flex flex-wrap items-center gap-2.5">
                          <span className="text-xl font-bold">{c.name}</span>
                          <Badge tone="pen">{c.code}</Badge>
                          <Badge>{levelLabel(c.level)}</Badge>
                        </div>
                        {c.description && <p className="mt-1.5 max-w-2xl text-ink-soft">{c.description}</p>}
                        <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm text-ink-soft">
                          <span className="inline-flex items-center gap-1.5"><ListChecks className="size-4 text-pen" />{c.questionsPerTest} questions</span>
                          <span className="inline-flex items-center gap-1.5"><Clock className="size-4 text-pen" />{c.durationMinutes} minutes</span>
                          <span className="inline-flex items-center gap-1.5"><Target className="size-4 text-pen" />Pass at {c.passingScore}/1000</span>
                        </div>
                        {c.domains?.length > 0 && (
                          <div className="mt-4 max-w-lg">
                            <DomainWeightBar domains={c.domains} showLegend={isExpanded} />
                            <button
                              type="button"
                              onClick={() => setExpandedCert(isExpanded ? null : c.id)}
                              className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-pen hover:underline"
                            >
                              {isExpanded ? 'Hide exam domain breakdown' : `View ${c.domains.length} exam domains`}
                              {isExpanded ? <ChevronUp className="size-3.5" /> : <ChevronDown className="size-3.5" />}
                            </button>
                          </div>
                        )}
                      </div>
                      <div className="flex items-center gap-4">
                        <span className="text-sm text-muted">
                          {c.testCount} {c.testCount === 1 ? 'mock test' : 'mock tests'}
                        </span>
                        <Button to={user ? `/certifications/${c.id}` : '/register'}>
                          Practise {c.code}
                        </Button>
                      </div>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      </section>

      {/* ---------- Interactive 4-step workflow */}
      <section className="border-t border-rule bg-sheet/80 py-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <h2 className="text-3xl font-bold wide">Built for real exam readiness</h2>
          <p className="mt-2 max-w-2xl text-ink-soft">Click each stage to see how CloudPrep turns practice sessions into passing scores.</p>
          <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_1.15fr] lg:items-start">
            <ol className="space-y-2.5">
              {WORKFLOW_STEPS.map((s, i) => {
                const Icon = s.icon
                const active = activeStep === i
                return (
                  <li key={s.n}>
                    <button
                      type="button"
                      onClick={() => setActiveStep(i)}
                      className={cx(
                        'flex w-full items-start gap-4 rounded-[10px] border px-4 py-4 text-left transition-all',
                        active
                          ? 'border-pen bg-pen-wash/75 shadow-sm'
                          : 'border-rule bg-sheet hover:border-rule-strong hover:bg-paper/60',
                      )}
                    >
                      <span
                        className={cx(
                          'grid size-9 shrink-0 place-items-center rounded-full text-sm font-bold',
                          active ? 'bg-pen text-white' : 'bg-ink/8 text-ink-soft',
                        )}
                      >
                        <Icon className="size-4" />
                      </span>
                      <div className="min-w-0">
                        <div className="font-bold text-ink">{s.title}</div>
                        <p className="mt-0.5 text-sm text-ink-soft">{s.summary}</p>
                      </div>
                    </button>
                  </li>
                )
              })}
            </ol>

            <div key={activeStep} className="swap-in panel relative overflow-hidden p-6 sm:p-8">
              <span aria-hidden className="timing-marks absolute inset-y-0 left-0 w-2" />
              <div className="pl-2">
                <Badge tone="pen">Step {WORKFLOW_STEPS[activeStep].n} of 4</Badge>
                <h3 className="mt-3 text-2xl font-bold wide">{WORKFLOW_STEPS[activeStep].title}</h3>
                <p className="mt-2 text-ink-soft">{WORKFLOW_STEPS[activeStep].summary}</p>
                <ul className="mt-5 space-y-3 border-t border-rule pt-5">
                  {WORKFLOW_STEPS[activeStep].highlights.map((h) => (
                    <li key={h} className="flex items-start gap-2.5 text-sm font-medium text-ink">
                      <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-pass" aria-hidden />
                      <span>{h}</span>
                    </li>
                  ))}
                </ul>
                <div className="mt-6">
                  <Button to={user ? '/dashboard' : '/register'}>
                    {user ? 'Open your dashboard' : 'Get started free'} <ArrowRight className="size-4" />
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-rule">
        <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
          <Disclaimer className="max-w-3xl" />
        </div>
      </footer>
    </div>
  )
}

/** Interactive 3-tab product simulator in the hero (OMR Sheet, Practice Mode, Domain Report). */
function InteractiveHeroShowcase() {
  const [tab, setTab] = useState('omr') // 'omr' | 'practice' | 'report'
  const [marks, setMarks] = useState(INITIAL_SHEET)
  const [runId, setRunId] = useState(0)
  const [touched, setTouched] = useState(false)
  const [flaggedRow, setFlaggedRow] = useState(3)

  const pick = (row, col) => {
    setTouched(true)
    setMarks((prev) => prev.map((v, r) => (r === row ? col : v)))
  }

  const replay = () => {
    setTouched(false)
    setMarks(INITIAL_SHEET)
    setRunId((n) => n + 1)
  }

  // Deterministic fun score preview as the visitor clicks bubbles.
  const key = [1, 3, 0, 2, 2, 0, 3, 1]
  const matched = marks.filter((m, i) => m === key[i]).length
  const mockScaled = Math.round(100 + (matched / marks.length) * 900)

  return (
    <figure className="relative mx-auto w-full max-w-[430px]" aria-label="Interactive CloudPrep preview">
      {/* Mode switcher pills */}
      <div className="mb-3 flex justify-center">
        <div className="inline-flex rounded-full border border-rule-strong bg-sheet p-1 text-xs shadow-xs" role="tablist" aria-label="Preview modes">
          {[
            ['omr', 'OMR Sheet'],
            ['practice', 'Practice Mode'],
            ['report', 'Score Report'],
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              onClick={() => setTab(id)}
              className={cx(
                'rounded-full px-3 py-1 font-semibold transition-colors',
                tab === id ? 'bg-ink text-paper' : 'text-ink-soft hover:text-ink',
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="panel relative overflow-hidden py-5 pl-9 pr-5 shadow-[0_24px_48px_-24px_rgba(26,33,81,0.35)]">
        <span aria-hidden className="timing-marks absolute inset-y-0 left-0 w-3" />

        {tab === 'omr' && (
          <div className="swap-in">
            <div className="flex items-center justify-between border-b-2 border-omr/70 pb-2.5 text-omr">
              <span className="font-bold wide">Answer sheet</span>
              <div className="flex items-center gap-2">
                <span className="rounded bg-omr-wash px-1.5 py-0.5 text-xs font-bold tnum">
                  Est. {mockScaled}
                </span>
                <button
                  type="button"
                  onClick={replay}
                  title="Replay fill animation"
                  aria-label="Replay answer sheet animation"
                  className="grid size-6 place-items-center rounded text-omr/70 hover:bg-omr-wash hover:text-omr"
                >
                  <RotateCcw className="size-3.5" />
                </button>
              </div>
            </div>
            <div className="mt-2 grid grid-cols-[2rem_repeat(4,1fr)] items-center gap-y-2.5 pt-2 text-omr">
              <span />
              {['A', 'B', 'C', 'D'].map((l) => (
                <span key={l} className="text-center text-xs font-bold">
                  {l}
                </span>
              ))}
              {marks.map((filled, row) => (
                <Row
                  key={`${runId}-${row}`}
                  n={row + 1}
                  filled={filled}
                  flagged={row === flaggedRow}
                  delay={touched ? 0 : 260 + row * 120}
                  onPick={(col) => pick(row, col)}
                  onFlag={() => setFlaggedRow((f) => (f === row ? -1 : row))}
                />
              ))}
            </div>
            <p className="mt-3 border-t border-rule pt-2.5 text-[11px] text-muted">
              Click any bubble to mark · Click a row number to flag for review
            </p>
          </div>
        )}

        {tab === 'practice' && (
          <div className="swap-in space-y-3.5 py-1">
            <div className="flex items-center justify-between text-xs">
              <Badge tone="pen">CLF-C02 Practice</Badge>
              <span className="inline-flex items-center gap-1 font-semibold text-pass">
                <BookOpen className="size-3.5" /> Instant feedback
              </span>
            </div>
            <p className="text-sm font-semibold leading-snug text-ink">
              Which service detects <mark className="study-mark">malicious API calls</mark> continuously using ML on CloudTrail logs?
            </p>
            <div className="space-y-1.5 text-xs">
              <div className="flex items-center gap-2 rounded-[6px] border border-rule bg-paper/50 px-3 py-2 text-muted line-through">
                <span className="grid size-5 place-items-center rounded-full border border-rule-strong font-bold">A</span>
                Amazon Macie
              </div>
              <div className="flex items-center gap-2 rounded-[6px] border border-pass bg-pass-wash px-3 py-2 font-semibold text-pass">
                <span className="grid size-5 place-items-center rounded-full bg-pass font-bold text-white">B</span>
                Amazon GuardDuty
              </div>
              <div className="flex items-center gap-2 rounded-[6px] border border-rule px-3 py-2 text-ink-soft">
                <span className="grid size-5 place-items-center rounded-full border border-rule-strong font-bold">C</span>
                AWS Artifact
              </div>
            </div>
            <div className="rounded-[6px] border-l-4 border-pass bg-pass-wash/70 px-3 py-2 text-xs text-ink">
              <strong>Why B is right:</strong> GuardDuty monitors CloudTrail, VPC Flow, and DNS logs for threats automatically.
            </div>
          </div>
        )}

        {tab === 'report' && (
          <div className="swap-in space-y-4 py-1">
            <div className="flex items-baseline justify-between border-b border-rule pb-3">
              <div>
                <div className="text-xs text-muted">Estimated scaled score</div>
                <div className="display text-4xl text-ink tnum">
                  838<span className="text-base font-semibold text-muted">/1000</span>
                </div>
              </div>
              <Badge tone="pass">PASS · +138 margin</Badge>
            </div>
            <div className="space-y-2.5 text-xs">
              {[
                ['Cloud Concepts', 92, true],
                ['Security & Compliance', 85, true],
                ['Technology & Services', 78, true],
                ['Billing & Support', 63, false],
              ].map(([name, val, ok]) => (
                <div key={name}>
                  <div className="flex justify-between font-semibold">
                    <span className="text-ink-soft">{name}</span>
                    <span className={cx('tnum', ok ? 'text-pass' : 'text-omr')}>{val}%</span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-rule">
                    <div className={cx('bar-grow h-full rounded-full', ok ? 'bg-pass' : 'bg-omr')} style={{ width: `${val}%` }} />
                  </div>
                </div>
              ))}
            </div>
            <div className="rounded-[6px] border-l-4 border-omr bg-omr-wash px-3 py-2 text-xs text-ink">
              <strong>Focus next:</strong> Billing & Support — drill 3 missed questions as flashcards.
            </div>
          </div>
        )}
      </div>
    </figure>
  )
}

function Row({ n, filled, flagged, delay, onPick, onFlag }) {
  const letters = ['A', 'B', 'C', 'D']
  return (
    <>
      <button
        type="button"
        onClick={onFlag}
        title={flagged ? 'Unflag row' : 'Flag row for review'}
        className={cx(
          'tnum relative pr-3 text-right text-sm font-semibold transition-colors hover:text-ink',
          flagged && 'font-extrabold text-omr',
        )}
      >
        {n}
        {flagged && <span aria-hidden className="absolute right-0.5 top-1 size-1.5 rounded-full bg-omr" />}
      </button>
      {[0, 1, 2, 3].map((i) => (
        <span key={i} className="flex justify-center">
          <button
            type="button"
            onClick={() => onPick(i)}
            aria-label={`Row ${n}, option ${letters[i]}`}
            aria-pressed={i === filled}
            className="relative grid size-7 place-items-center rounded-full border-[1.5px] border-omr/60 transition-colors hover:border-omr"
          >
            {i === filled && (
              <span
                className={cx('bubble-fill absolute inset-[2px] rounded-full bg-ink')}
                style={{ animationDelay: `${delay}ms` }}
              />
            )}
          </button>
        </span>
      ))}
    </>
  )
}
