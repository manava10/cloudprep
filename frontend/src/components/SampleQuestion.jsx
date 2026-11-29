import { useState } from 'react'
import { CheckCircle2, XCircle } from 'lucide-react'
import { SAMPLE_QUESTIONS } from '../lib/sampleQuestions'
import { LETTERS } from '../lib/format'
import { Badge, Bubble, Button, cx } from './ui'

/** Lets visitors answer a few real questions before signing up. */
export default function SampleQuestion({ signedIn }) {
  const [index, setIndex] = useState(0)
  const [picked, setPicked] = useState(null)
  const [score, setScore] = useState(0)
  const done = index >= SAMPLE_QUESTIONS.length

  if (done) {
    return (
      <div className="panel px-6 py-8 text-center sm:px-10">
        <p className="display text-5xl tnum">
          {score}/{SAMPLE_QUESTIONS.length}
        </p>
        <p className="mx-auto mt-3 max-w-md text-ink-soft">
          That was 3 of the 65 questions in a full CLF-C02 mock. The full test shows you which exam domain to study next.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Button size="lg" to={signedIn ? '/tests' : '/register'}>
            {signedIn ? 'Take the full mock test' : 'Create free account'}
          </Button>
          <Button size="lg" variant="secondary" onClick={() => (setIndex(0), setPicked(null), setScore(0))}>
            Try again
          </Button>
        </div>
      </div>
    )
  }

  const q = SAMPLE_QUESTIONS[index]
  const answered = picked != null
  const right = answered && q.options[picked].correct

  const choose = (i) => {
    if (answered) return
    setPicked(i)
    if (q.options[i].correct) setScore((s) => s + 1)
  }

  return (
    <div className="panel px-5 py-6 sm:px-8">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="font-semibold text-ink-soft">
          Sample {index + 1} of {SAMPLE_QUESTIONS.length}
        </span>
        <Badge>{q.domain}</Badge>
      </div>
      <p className="mt-3 max-w-[68ch] text-lg font-medium leading-relaxed">{q.text}</p>
      <div className="mt-5 space-y-2" role="radiogroup" aria-label="Answer options">
        {q.options.map((o, i) => {
          let state = 'empty'
          let tone = 'border-rule hover:border-ink-soft'
          if (answered) {
            if (o.correct && i === picked) [state, tone] = ['correct', 'border-pass bg-pass-wash']
            else if (o.correct) [state, tone] = ['missed', 'border-pass/60 border-dashed']
            else if (i === picked) [state, tone] = ['wrong', 'border-omr bg-omr-wash']
            else tone = 'border-rule opacity-60'
          }
          return (
            <button
              key={o.text}
              role="radio"
              aria-checked={i === picked}
              disabled={answered}
              onClick={() => choose(i)}
              className={cx(
                'flex w-full items-start gap-3.5 rounded-[6px] border-[1.5px] bg-sheet px-4 py-3 text-left transition-colors disabled:cursor-default',
                tone,
              )}
            >
              <Bubble label={LETTERS[i]} state={state} />
              <span className="pt-1 leading-snug">{o.text}</span>
            </button>
          )
        })}
      </div>

      {answered && (
        <div className={cx('mt-5 rounded-[6px] border-l-4 px-4 py-3', right ? 'border-pass bg-pass-wash' : 'border-omr bg-omr-wash')} role="status">
          <div className={cx('flex items-center gap-2 font-bold', right ? 'text-pass' : 'text-omr')}>
            {right ? <CheckCircle2 className="size-5" /> : <XCircle className="size-5" />}
            {right ? 'Correct' : 'Not quite'}
          </div>
          <p className="mt-1 max-w-[68ch]">{q.explanation}</p>
        </div>
      )}

      <div className="mt-5 flex justify-end">
        <Button disabled={!answered} onClick={() => (setIndex((i) => i + 1), setPicked(null))}>
          {index === SAMPLE_QUESTIONS.length - 1 ? 'See your score' : 'Next question'}
        </Button>
      </div>
    </div>
  )
}
