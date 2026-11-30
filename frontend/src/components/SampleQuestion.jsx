import { useEffect, useRef, useState } from 'react'
import { CheckCircle2, Flame, RotateCcw, Strikethrough, Timer, XCircle } from 'lucide-react'
import { SAMPLE_QUESTIONS } from '../lib/sampleQuestions'
import { LETTERS, choose, formatShortDuration, stripChooseHint } from '../lib/format'
import { AnimatedNumber, ConfettiBurst } from './InteractiveBits'
import { DifficultyMeter, DocsLink, OptionNote, RichText, ServiceTags } from './QuestionBits'
import { Badge, Bubble, Button, cx } from './ui'

/** Interactive 5-question AWS mini-exam on the landing page (single, IAM JSON, and Choose TWO). */
export default function SampleQuestion({ signedIn }) {
  const [index, setIndex] = useState(0)
  const [selected, setSelected] = useState([]) // option indices
  const [checked, setChecked] = useState(false)
  const [struck, setStruck] = useState([])
  const [results, setResults] = useState([]) // { domain, right }
  const [streak, setStreak] = useState(0)
  const [elapsed, setElapsed] = useState(0)
  const optionRefs = useRef([])

  const done = index >= SAMPLE_QUESTIONS.length

  useEffect(() => {
    if (done) return
    const id = setInterval(() => setElapsed((s) => s + 1), 1000)
    return () => clearInterval(id)
  }, [done])

  const reset = () => {
    setIndex(0)
    setSelected([])
    setChecked(false)
    setStruck([])
    setResults([])
    setStreak(0)
    setElapsed(0)
  }

  if (done) {
    const score = results.filter((r) => r.right).length
    const pct = Math.round((score / SAMPLE_QUESTIONS.length) * 100)
    const scaled = Math.round(100 + 9 * pct)
    const passed = scaled >= 700
    const byDomain = [...new Map(results.map((r) => [r.domain, { domain: r.domain, total: 0, right: 0 }])).values()]
    results.forEach((r) => {
      const entry = byDomain.find((d) => d.domain === r.domain)
      entry.total++
      if (r.right) entry.right++
    })

    return (
      <div className="panel relative overflow-hidden px-6 py-8 sm:px-9">
        <ConfettiBurst active={score >= 4} />
        <span aria-hidden className="timing-marks absolute inset-y-0 left-0 w-2" />
        <div className="text-center">
          <Badge tone={passed ? 'pass' : 'fail'}>{passed ? 'Mini-exam passed' : 'Keep practising'}</Badge>
          <p className="display mt-3 text-6xl tnum">
            <AnimatedNumber value={score} />
            <span className="text-3xl text-muted">/{SAMPLE_QUESTIONS.length}</span>
          </p>
          <p className="mt-1 text-sm font-semibold text-ink-soft tnum">
            Estimated ~{scaled}/1000 · Completed in {formatShortDuration(elapsed)}
          </p>
          <p className="mx-auto mt-3 max-w-md text-sm text-ink-soft">
            That was {SAMPLE_QUESTIONS.length} questions across code reading, scenarios, and multiple response. Sign up free for full
            65-question timed mocks and 3D flashcards.
          </p>
        </div>

        <ul className="mx-auto mt-6 max-w-md space-y-2 border-t border-rule pt-5 text-sm">
          {byDomain.map((d) => {
            const p = Math.round((d.right / d.total) * 100)
            return (
              <li key={d.domain} className="flex items-center gap-3">
                <span className="min-w-0 flex-1 truncate font-medium text-ink-soft">{d.domain}</span>
                <span className={cx('font-bold tnum', p >= 70 ? 'text-pass' : 'text-omr')}>
                  {d.right}/{d.total}
                </span>
              </li>
            )
          })}
        </ul>

        <div className="mt-7 flex flex-wrap justify-center gap-2.5">
          <Button size="lg" to={signedIn ? '/tests' : '/register'}>
            {signedIn ? 'Take a full 65-question mock' : 'Create free account'}
          </Button>
          <Button size="lg" variant="secondary" onClick={reset}>
            <RotateCcw className="size-4" /> Try again
          </Button>
        </div>
      </div>
    )
  }

  const q = SAMPLE_QUESTIONS[index]
  const isMulti = q.type === 'MULTIPLE'
  const needCount = isMulti ? q.selectCount || 2 : 1
  const correctIndices = q.options.map((o, i) => (o.correct ? i : -1)).filter((i) => i >= 0)
  const isRight =
    checked &&
    selected.length === correctIndices.length &&
    correctIndices.every((i) => selected.includes(i))

  const finalizeCheck = (pickedArr) => {
    const ok = pickedArr.length === correctIndices.length && correctIndices.every((i) => pickedArr.includes(i))
    setChecked(true)
    setResults((r) => [...r, { domain: q.domain, right: ok }])
    setStreak((s) => (ok ? s + 1 : 0))
  }

  const toggleOption = (i) => {
    if (checked) return
    if (struck.includes(i)) setStruck((s) => s.filter((x) => x !== i))

    if (!isMulti) {
      setSelected([i])
      finalizeCheck([i])
      return
    }
    setSelected((prev) => {
      if (prev.includes(i)) return prev.filter((x) => x !== i)
      if (prev.length >= needCount) return prev
      return [...prev, i]
    })
  }

  const toggleStrike = (i) => {
    if (checked) return
    setStruck((prev) => (prev.includes(i) ? prev.filter((x) => x !== i) : [...prev, i]))
    setSelected((prev) => prev.filter((x) => x !== i))
  }

  const next = () => {
    setIndex((i) => i + 1)
    setSelected([])
    setChecked(false)
    setStruck([])
  }

  const onOptionKeyDown = (e, i) => {
    if (checked) return
    const len = q.options.length
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
      e.preventDefault()
      optionRefs.current[(i + 1) % len]?.focus()
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
      e.preventDefault()
      optionRefs.current[(i - 1 + len) % len]?.focus()
    }
  }

  return (
    <div className="panel overflow-hidden">
      {/* Interactive top stepper */}
      <div className="flex items-center justify-between gap-3 border-b border-rule bg-paper/60 px-5 py-3 sm:px-7">
        <div className="flex items-center gap-1.5" aria-label={`Question ${index + 1} of ${SAMPLE_QUESTIONS.length}`}>
          {SAMPLE_QUESTIONS.map((_, i) => {
            const past = results[i]
            return (
              <span
                key={i}
                className={cx(
                  'h-2 rounded-full transition-all duration-300',
                  i === index ? 'w-7 bg-pen' : 'w-2.5',
                  past ? (past.right ? 'bg-pass' : 'bg-omr') : i !== index && 'bg-rule-strong',
                )}
              />
            )
          })}
          <span className="ml-2 text-xs font-semibold text-ink-soft tnum">
            {index + 1}/{SAMPLE_QUESTIONS.length}
          </span>
        </div>

        <div className="flex items-center gap-2.5 text-xs font-semibold">
          {streak >= 2 && (
            <span className="pop-in inline-flex items-center gap-1 rounded-full bg-pass-wash px-2 py-0.5 text-pass">
              <Flame className="size-3.5 fill-current" /> {streak} streak
            </span>
          )}
          <span className="inline-flex items-center gap-1 text-muted tnum">
            <Timer className="size-3.5" aria-hidden /> {formatShortDuration(elapsed)}
          </span>
        </div>
      </div>

      <div key={index} className="swap-in px-5 py-6 sm:px-7">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <Badge>{q.domain}</Badge>
          {isMulti && <Badge tone="pen">{choose(needCount)}</Badge>}
          <DifficultyMeter value={q.difficulty} className="ml-auto" />
        </div>

        <RichText text={stripChooseHint(q.text)} className="mt-3.5 max-w-[68ch] text-[1.08rem] font-medium leading-relaxed sm:text-lg" />

        <div
          className="mt-5 space-y-2"
          role={isMulti ? 'group' : 'radiogroup'}
          aria-label="Answer options"
        >
          {q.options.map((o, i) => {
            const picked = selected.includes(i)
            const out = !checked && struck.includes(i)
            let state = picked ? 'filled' : 'empty'
            let tone = picked ? 'border-ink bg-ink/[0.04]' : 'border-rule hover:border-ink-soft'
            if (checked) {
              if (o.correct && picked) [state, tone] = ['correct', 'border-pass bg-pass-wash']
              else if (o.correct) [state, tone] = ['missed', 'border-pass/60 border-dashed']
              else if (picked) [state, tone] = ['wrong', 'border-omr bg-omr-wash']
              else tone = 'border-rule opacity-60'
            }
            return (
              <div key={o.text} className="group relative">
                <button
                  ref={(el) => {
                    optionRefs.current[i] = el
                  }}
                  type="button"
                  role={isMulti ? 'checkbox' : 'radio'}
                  aria-checked={picked}
                  disabled={checked}
                  onClick={() => toggleOption(i)}
                  onContextMenu={(e) => {
                    e.preventDefault()
                    toggleStrike(i)
                  }}
                  onKeyDown={(e) => onOptionKeyDown(e, i)}
                  className={cx(
                    'flex w-full items-start gap-3.5 rounded-[7px] border-[1.5px] bg-sheet py-3 pl-4 pr-12 text-left transition-all disabled:cursor-default',
                    tone,
                    out && 'border-dashed',
                  )}
                >
                  <Bubble label={LETTERS[i]} state={state} square={isMulti} />
                  <span className="min-w-0 pt-1">
                    <span className={cx('leading-snug', out && 'text-muted line-through decoration-omr/70 decoration-2')}>
                      {o.text}
                    </span>
                    {checked && <OptionNote text={o.explanation} tone={o.correct ? 'right' : picked ? 'wrong' : 'neutral'} />}
                  </span>
                </button>
                {!checked && (
                  <button
                    type="button"
                    onClick={() => toggleStrike(i)}
                    aria-pressed={out}
                    aria-label={out ? `Restore option ${LETTERS[i]}` : `Cross out option ${LETTERS[i]}`}
                    title="Cross out option (or right-click)"
                    className={cx(
                      'absolute right-2 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-[6px] transition',
                      out
                        ? 'bg-omr-wash text-omr'
                        : 'text-muted opacity-50 hover:bg-ink/5 hover:text-ink group-hover:opacity-100',
                    )}
                  >
                    <Strikethrough className="size-4" />
                  </button>
                )}
              </div>
            )
          })}
        </div>

        {checked && (
          <div
            className={cx(
              'pop-in mt-5 rounded-[8px] border-l-4 px-4 py-3.5',
              isRight ? 'border-pass bg-pass-wash' : 'border-omr bg-omr-wash',
            )}
            role="status"
          >
            <div className={cx('flex items-center gap-2 font-bold', isRight ? 'text-pass' : 'text-omr')}>
              {isRight ? <CheckCircle2 className="size-5" /> : <XCircle className="size-5" />}
              {isRight ? 'Correct!' : 'Not quite'}
            </div>
            <RichText text={q.explanation} className="mt-1 max-w-[68ch] text-sm text-ink" />
            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 empty:hidden">
              <ServiceTags services={q.services} />
              <DocsLink href={q.referenceUrl} />
            </div>
          </div>
        )}

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs text-muted">
            {isMulti && !checked
              ? `Select ${needCount} options (${selected.length}/${needCount} picked)`
              : 'Tip: right-click any option to cross it out'}
          </span>
          <div className="flex items-center gap-2">
            {isMulti && !checked ? (
              <Button disabled={selected.length !== needCount} onClick={() => finalizeCheck(selected)}>
                Check answer
              </Button>
            ) : (
              <Button disabled={!checked} onClick={next}>
                {index === SAMPLE_QUESTIONS.length - 1 ? 'See your score' : 'Next question'}
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
