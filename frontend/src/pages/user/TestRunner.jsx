import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { CheckCircle2, ChevronLeft, ChevronRight, Flag, Grid3x3, LogOut, Strikethrough, Timer, XCircle } from 'lucide-react'
import { attemptApi } from '../../api/endpoints'
import { Badge, Bubble, Button, ErrorState, Logo, Modal, PageSkeleton, cx, invalidateCache, primeCache, takeCached, useToast } from '../../components/ui'
import { LETTERS, choose, formatClock, stripChooseHint } from '../../lib/format'

export default function TestRunner() {
  const { attemptId } = useParams()
  const navigate = useNavigate()
  const toast = useToast()

  const [session, setSession] = useState(null)
  const [answers, setAnswers] = useState({}) // questionId -> { selected: number[], flagged, checked, correct, correctOptionIds, explanation }
  const [index, setIndex] = useState(0)
  const [error, setError] = useState(null)
  const [saving, setSaving] = useState(0)
  const [checking, setChecking] = useState(false)
  const [submitOpen, setSubmitOpen] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [remaining, setRemaining] = useState(null)
  const clockOffset = useRef(0)
  const submittedRef = useRef(false)
  const autoSubmitted = useRef(false)
  const warned = useRef(new Set())
  // Options the student has ruled out (strike-through). Kept in this browser only.
  const struckKey = `cloudprep.struck.${attemptId}`
  const [struck, setStruck] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(struckKey)) || {}
    } catch {
      return {}
    }
  })
  useEffect(() => {
    try {
      localStorage.setItem(struckKey, JSON.stringify(struck))
    } catch {
      /* storage full or blocked: crossing out still works for this visit */
    }
  }, [struck, struckKey])

  // ---------- load
  useEffect(() => {
    let alive = true
    // Just started from the certification page? Use that response instead of fetching again.
    const cached = takeCached(`session:${attemptId}`)
    ;(cached ? Promise.resolve(cached) : attemptApi.session(attemptId))
      .then((s) => {
        if (!alive) return
        if (s.status === 'SUBMITTED') {
          navigate(`/attempts/${attemptId}/result`, { replace: true })
          return
        }
        clockOffset.current = new Date(s.serverTime).getTime() - Date.now()
        const map = {}
        s.questions.forEach((q) => {
          map[q.questionId] = {
            selected: [...q.selectedOptionIds],
            flagged: q.flagged,
            checked: q.checked,
            correct: q.correct,
            correctOptionIds: q.correctOptionIds || [],
            explanation: q.explanation,
          }
        })
        setAnswers(map)
        setSession(s)
        const firstOpen = s.questions.findIndex((q) => q.selectedOptionIds.length === 0)
        setIndex(firstOpen === -1 ? 0 : firstOpen)
      })
      .catch((e) => alive && setError(e))
    return () => {
      alive = false
    }
  }, [attemptId, navigate])

  const isExam = session?.mode === 'EXAM'
  const questions = session?.questions || []
  const q = questions[index]
  const a = q ? answers[q.questionId] : null

  // ---------- submit
  const submit = useCallback(
    async (auto = false) => {
      if (submittedRef.current) return
      submittedRef.current = true
      setSubmitting(true)
      try {
        const result = await attemptApi.submit(attemptId)
        primeCache(`result:${attemptId}`, result) // the report page shows this instantly
        invalidateCache('dashboard', 'history', 'cert:')
        if (auto) toast("Time's up. Your test was submitted.")
        navigate(`/attempts/${attemptId}/result`, { replace: true })
      } catch (e) {
        submittedRef.current = false
        setSubmitting(false)
        toast(e.message, 'error')
      }
    },
    [attemptId, navigate, toast],
  )

  // ---------- timer (exam mode)
  useEffect(() => {
    if (!session?.deadline) return
    const deadline = new Date(session.deadline).getTime()
    const tick = () => {
      const left = Math.round((deadline - (Date.now() + clockOffset.current)) / 1000)
      setRemaining(Math.max(0, left))
      for (const mark of [600, 300, 60]) {
        if (left <= mark && left > 0 && !warned.current.has(mark)) {
          warned.current.add(mark)
          // Only warn when we cross the mark during this visit, not when resuming below it.
          if (left > mark - 5) toast(mark === 60 ? 'One minute left.' : `${mark / 60} minutes left.`)
        }
      }
      if (left <= 0 && !autoSubmitted.current) {
        autoSubmitted.current = true
        submit(true)
      }
    }
    tick()
    const id = setInterval(tick, 1000)
    return () => clearInterval(id)
  }, [session?.deadline, submit, toast])

  // ---------- answering
  const handleApiError = useCallback(
    (e) => {
      if (e.code === 'TIME_UP' || e.code === 'ALREADY_SUBMITTED') {
        toast(e.message)
        invalidateCache('dashboard', 'history', 'cert:')
        navigate(`/attempts/${attemptId}/result`, { replace: true })
        return
      }
      toast(e.message, 'error')
    },
    [attemptId, navigate, toast],
  )

  // Saves for the same question are queued so a fast double-click can't arrive out of order.
  const queues = useRef({})
  const persist = useCallback(
    (questionId, body, rollback) => {
      setSaving((n) => n + 1)
      const run = async () => {
        try {
          await attemptApi.save(attemptId, questionId, body)
        } catch (e) {
          rollback()
          handleApiError(e)
        } finally {
          setSaving((n) => n - 1)
        }
      }
      queues.current[questionId] = (queues.current[questionId] || Promise.resolve()).then(run)
    },
    [attemptId, handleApiError],
  )

  const toggleOption = useCallback(
    (optionId) => {
      if (!q || !a || a.checked) return
      const prev = a.selected
      let next
      if (q.type === 'SINGLE') {
        next = prev[0] === optionId ? [] : [optionId]
      } else if (prev.includes(optionId)) {
        next = prev.filter((id) => id !== optionId)
      } else {
        if (prev.length >= q.selectCount) {
          toast(`${choose(q.selectCount)}. Unselect one first.`, 'error')
          return
        }
        next = [...prev, optionId]
      }
      setAnswers((m) => ({ ...m, [q.questionId]: { ...m[q.questionId], selected: next } }))
      persist(q.questionId, { selectedOptionIds: next }, () =>
        setAnswers((m) => ({ ...m, [q.questionId]: { ...m[q.questionId], selected: prev } })),
      )
    },
    [q, a, persist, toast],
  )

  const toggleFlag = useCallback(() => {
    if (!q || !a) return
    const next = !a.flagged
    setAnswers((m) => ({ ...m, [q.questionId]: { ...m[q.questionId], flagged: next } }))
    persist(q.questionId, { flagged: next }, () =>
      setAnswers((m) => ({ ...m, [q.questionId]: { ...m[q.questionId], flagged: !next } })),
    )
  }, [q, a, persist])

  const checkAnswer = async () => {
    if (!q || !a?.selected.length) return
    setChecking(true)
    try {
      const r = await attemptApi.check(attemptId, q.questionId)
      setAnswers((m) => ({
        ...m,
        [q.questionId]: { ...m[q.questionId], checked: true, correct: r.correct, correctOptionIds: r.correctOptionIds, explanation: r.explanation },
      }))
    } catch (e) {
      handleApiError(e)
    } finally {
      setChecking(false)
    }
  }

  const toggleStrike = useCallback(
    (optionId) => {
      if (!q || a?.checked) return
      setStruck((m) => {
        const cur = m[q.questionId] || []
        const next = cur.includes(optionId) ? cur.filter((x) => x !== optionId) : [...cur, optionId]
        return { ...m, [q.questionId]: next }
      })
      // Crossing out an option you had picked also unpicks it.
      if (a?.selected.includes(optionId)) toggleOption(optionId)
    },
    [q, a, toggleOption],
  )

  const go = useCallback((i) => {
    setIndex(Math.min(Math.max(0, i), questions.length - 1))
    setSheetOpen(false)
    window.scrollTo({ top: 0 })
  }, [questions.length])

  // ---------- keyboard shortcuts: A-H or 1-8 pick, ←/→ move, F flag
  useEffect(() => {
    const onKey = (e) => {
      if (submitOpen || e.metaKey || e.ctrlKey || e.altKey) return
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return
      const k = e.key.toLowerCase()
      if (k === 'arrowright') go(index + 1)
      else if (k === 'arrowleft') go(index - 1)
      else if (k === 'f') toggleFlag()
      else if (q) {
        const pos = /^[1-8]$/.test(k) ? Number(k) - 1 : LETTERS.toLowerCase().indexOf(k)
        if (pos >= 0 && pos < q.options.length) toggleOption(q.options[pos].id)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [go, index, q, toggleFlag, toggleOption, submitOpen])

  const counts = useMemo(() => {
    const vals = Object.values(answers)
    return {
      answered: vals.filter((x) => x.selected.length > 0).length,
      flagged: vals.filter((x) => x.flagged).length,
    }
  }, [answers])

  if (error) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16">
        <ErrorState error={error} />
        <div className="mt-4 text-center">
          <Button variant="secondary" to="/dashboard">
            Back to dashboard
          </Button>
        </div>
      </div>
    )
  }
  if (!session || !q)
    return (
      <div className="mx-auto max-w-5xl px-4 py-10">
        <PageSkeleton />
      </div>
    )

  const unanswered = questions.length - counts.answered
  const lowTime = remaining != null && remaining <= 300

  return (
    <div className="min-h-screen">
      {/* ---------- top bar */}
      <header className="sticky top-0 z-40 border-b border-rule bg-sheet">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4 sm:px-6">
          <div className="hidden sm:block">
            <Logo to="/dashboard" />
          </div>
          <div className="hidden min-w-0 border-l border-rule pl-4 sm:block">
            <div className="truncate font-bold leading-tight">{session.testTitle}</div>
            <div className="truncate text-sm text-ink-soft">
              {session.certificationCode} {isExam ? 'exam mode' : 'practice mode'}
            </div>
          </div>

          <div className="ml-auto flex items-center gap-2 sm:gap-3">
            {isExam && remaining != null && (
              <div
                className={cx(
                  'flex items-center gap-2 rounded-[6px] px-3 py-1.5 tnum text-lg font-bold wide',
                  lowTime ? 'bg-omr-wash text-omr' : 'bg-ink/5 text-ink',
                )}
                role="timer"
                aria-label={`Time left ${formatClock(remaining)}`}
              >
                <Timer className="size-4" aria-hidden />
                {formatClock(remaining)}
              </div>
            )}
            <span className="hidden w-14 text-xs text-muted md:inline" aria-live="polite">
              {saving > 0 ? 'Saving...' : 'Saved'}
            </span>
            <Button variant="secondary" className="lg:hidden" onClick={() => setSheetOpen(true)} aria-label="Open answer sheet">
              <Grid3x3 className="size-4" />
              <span className="hidden sm:inline">Answer sheet</span>
            </Button>
            <Button onClick={() => setSubmitOpen(true)}>{isExam ? 'Submit test' : 'Finish'}</Button>
          </div>
        </div>
        <div className="h-[3px] bg-rule" aria-hidden>
          <div className="h-full bg-pen transition-[width] duration-300" style={{ width: `${(counts.answered / questions.length) * 100}%` }} />
        </div>
      </header>

      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-8 sm:px-6 lg:grid-cols-[1fr_320px]">
        {/* ---------- question */}
        <main key={q.questionId} className="swap-in">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-sm font-semibold text-ink-soft">
              Question <span className="tnum text-ink">{index + 1}</span> of {questions.length}
            </h1>
            {!isExam && q.domain && <Badge>{q.domain}</Badge>}
            <button
              onClick={toggleFlag}
              aria-pressed={a.flagged}
              className={cx(
                'ml-auto inline-flex items-center gap-1.5 rounded-[6px] px-2.5 py-1.5 text-sm font-semibold transition-colors',
                a.flagged ? 'bg-omr-wash text-omr' : 'text-ink-soft hover:bg-ink/5',
              )}
            >
              <Flag className={cx('size-4', a.flagged && 'fill-current')} />
              {a.flagged ? 'Flagged for review' : 'Flag for review'}
            </button>
          </div>

          <p className="mt-4 max-w-[68ch] text-[1.2rem] leading-relaxed font-medium">{stripChooseHint(q.text)}</p>
          {q.type === 'MULTIPLE' && <p className="mt-2 text-sm font-semibold text-pen">{choose(q.selectCount)}.</p>}

          <div className="mt-6 space-y-2.5" role={q.type === 'SINGLE' ? 'radiogroup' : 'group'} aria-label="Answer options">
            {q.options.map((o, i) => {
              const picked = a.selected.includes(o.id)
              let state = picked ? 'filled' : 'empty'
              let tone = picked ? 'border-ink bg-ink/[0.03]' : 'border-rule hover:border-ink-soft'
              if (a.checked) {
                const isRight = a.correctOptionIds.includes(o.id)
                if (isRight && picked) [state, tone] = ['correct', 'border-pass bg-pass-wash']
                else if (isRight) [state, tone] = ['missed', 'border-pass/60 border-dashed']
                else if (picked) [state, tone] = ['wrong', 'border-omr bg-omr-wash']
                else tone = 'border-rule opacity-70'
              }
              const out = !a.checked && (struck[q.questionId] || []).includes(o.id)
              return (
                <div key={o.id} className="group relative">
                  <button
                    onClick={() => {
                      if (out) toggleStrike(o.id)
                      toggleOption(o.id)
                    }}
                    onContextMenu={(e) => {
                      e.preventDefault()
                      toggleStrike(o.id)
                    }}
                    disabled={a.checked}
                    role={q.type === 'SINGLE' ? 'radio' : 'checkbox'}
                    aria-checked={picked}
                    className={cx(
                      'flex w-full items-start gap-3.5 rounded-[6px] border-[1.5px] bg-sheet py-3.5 pl-4 pr-14 text-left transition-colors disabled:cursor-default',
                      tone,
                      out && 'border-dashed',
                    )}
                  >
                    <Bubble label={LETTERS[i]} state={state} square={q.type === 'MULTIPLE'} />
                    <span className={cx('pt-1 text-[15.5px] leading-snug', out && 'text-muted line-through decoration-omr/70 decoration-2')}>
                      {o.text}
                    </span>
                  </button>
                  {!a.checked && (
                    <button
                      onClick={() => toggleStrike(o.id)}
                      aria-pressed={out}
                      aria-label={out ? `Restore option ${LETTERS[i]}` : `Cross out option ${LETTERS[i]}`}
                      title={out ? 'Restore option' : 'Cross out (rule this option out)'}
                      className={cx(
                        'absolute right-2.5 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-[6px] transition',
                        out
                          ? 'bg-omr-wash text-omr'
                          : 'text-muted opacity-60 hover:bg-ink/5 hover:text-ink group-hover:opacity-100 focus-visible:opacity-100',
                      )}
                    >
                      <Strikethrough className="size-4" />
                    </button>
                  )}
                </div>
              )
            })}
          </div>

          {!isExam && a.checked && (
            <div
              className={cx(
                'mt-6 rounded-[6px] border-l-4 px-5 py-4',
                a.correct ? 'border-pass bg-pass-wash' : 'border-omr bg-omr-wash',
              )}
              role="status"
            >
              <div className={cx('flex items-center gap-2 font-bold', a.correct ? 'text-pass' : 'text-omr')}>
                {a.correct ? <CheckCircle2 className="size-5" /> : <XCircle className="size-5" />}
                {a.correct ? 'Correct' : 'Not quite'}
              </div>
              {a.explanation && <p className="mt-1.5 max-w-[68ch] text-ink">{a.explanation}</p>}
            </div>
          )}

          <div className="mt-8 flex flex-wrap items-center gap-3 border-t border-rule pt-5">
            <Button variant="secondary" onClick={() => go(index - 1)} disabled={index === 0}>
              <ChevronLeft className="size-4" /> Previous
            </Button>
            {!isExam && !a.checked && (
              <Button variant="secondary" onClick={checkAnswer} loading={checking} disabled={!a.selected.length}>
                Check answer
              </Button>
            )}
            <div className="ml-auto">
              {index < questions.length - 1 ? (
                <Button onClick={() => go(index + 1)}>
                  Next <ChevronRight className="size-4" />
                </Button>
              ) : (
                <Button onClick={() => setSubmitOpen(true)}>{isExam ? 'Review and submit' : 'Finish practice'}</Button>
              )}
            </div>
          </div>
          <p className="mt-4 hidden text-xs text-muted md:block">
            Keyboard: A to {LETTERS[q.options.length - 1]} to choose, ← → to move, F to flag. Right-click an option to cross it out.
          </p>
        </main>

        {/* ---------- answer sheet */}
        <aside className="hidden lg:block">
          <div className="sticky top-24">
            <AnswerSheet questions={questions} answers={answers} index={index} onPick={go} isExam={isExam} counts={counts} />
            <Link to="/dashboard" className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-ink-soft hover:text-ink">
              <LogOut className="size-4" /> Save and exit
            </Link>
          </div>
        </aside>
      </div>

      {/* Mobile answer sheet */}
      <Modal open={sheetOpen} onClose={() => setSheetOpen(false)} title="Answer sheet">
        <AnswerSheet questions={questions} answers={answers} index={index} onPick={go} isExam={isExam} counts={counts} bare />
        <Link to="/dashboard" className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-ink-soft">
          <LogOut className="size-4" /> Save and exit
        </Link>
      </Modal>

      <Modal
        open={submitOpen}
        onClose={() => !submitting && setSubmitOpen(false)}
        title={isExam ? 'Submit your test?' : 'Finish practice?'}
        footer={
          <>
            <Button variant="secondary" onClick={() => setSubmitOpen(false)} disabled={submitting}>
              Keep working
            </Button>
            <Button onClick={() => submit(false)} loading={submitting}>
              {isExam ? 'Submit test' : 'Finish and see report'}
            </Button>
          </>
        }
      >
        <dl className="grid grid-cols-3 gap-3 text-center">
          <SummaryStat label="Answered" value={counts.answered} />
          <SummaryStat label="Unanswered" value={unanswered} warn={unanswered > 0} />
          <SummaryStat label="Flagged" value={counts.flagged} warn={counts.flagged > 0} />
        </dl>
        <p className="mt-4 text-ink-soft">
          {unanswered > 0
            ? `${unanswered} ${unanswered === 1 ? 'question is' : 'questions are'} unanswered and will be marked wrong. `
            : 'Every question has an answer. '}
          You can't change answers after submitting.
        </p>
        <JumpList
          label="Unanswered"
          items={questions.map((qq, i) => [qq, i]).filter(([qq]) => answers[qq.questionId].selected.length === 0)}
          onPick={(i) => {
            setSubmitOpen(false)
            go(i)
          }}
        />
        <JumpList
          label="Flagged"
          items={questions.map((qq, i) => [qq, i]).filter(([qq]) => answers[qq.questionId].flagged)}
          onPick={(i) => {
            setSubmitOpen(false)
            go(i)
          }}
        />
      </Modal>
    </div>
  )
}

/** Clickable question numbers in the submit dialog. */
function JumpList({ label, items, onPick }) {
  if (!items.length) return null
  const shown = items.slice(0, 30)
  return (
    <div className="mt-4">
      <div className="text-sm font-semibold">{label}: go to question</div>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {shown.map(([qq, i]) => (
          <button
            key={qq.questionId}
            onClick={() => onPick(i)}
            className="grid size-8 place-items-center rounded-full border-[1.5px] border-ink-soft/50 text-xs font-bold tnum hover:border-ink hover:bg-ink hover:text-white"
          >
            {i + 1}
          </button>
        ))}
        {items.length > shown.length && <span className="self-center text-sm text-muted">and {items.length - shown.length} more</span>}
      </div>
    </div>
  )
}

function SummaryStat({ label, value, warn }) {
  return (
    <div className="rounded-[6px] bg-paper px-2 py-3">
      <dt className="text-xs text-ink-soft">{label}</dt>
      <dd className={cx('text-2xl font-bold tnum', warn && 'text-omr')}>{value}</dd>
    </div>
  )
}

/** The OMR-style navigator: one numbered bubble per question. */
function AnswerSheet({ questions, answers, index, onPick, isExam, counts, bare = false }) {
  return (
    <div className={cx(!bare && 'panel relative overflow-hidden py-5 pl-7 pr-5')}>
      {!bare && <span aria-hidden className="timing-marks absolute inset-y-0 left-0 w-2" />}
      {!bare && (
        <div className="flex items-baseline justify-between border-b-2 border-omr/60 pb-2.5 text-omr">
          <span className="font-bold wide">Answer sheet</span>
          <span className="tnum text-sm font-semibold">
            {counts.answered}/{questions.length}
          </span>
        </div>
      )}
      <ol className="mt-4 grid grid-cols-6 gap-x-1.5 gap-y-2.5 sm:grid-cols-8 lg:grid-cols-6" aria-label="Questions">
        {questions.map((qq, i) => {
          const st = answers[qq.questionId]
          const answered = st.selected.length > 0
          let fill = 'border-ink-soft/50 text-ink-soft bg-sheet hover:border-ink'
          if (!isExam && st.checked) fill = st.correct ? 'border-pass bg-pass text-white' : 'border-omr bg-omr text-white'
          else if (answered) fill = 'border-ink bg-ink text-white'
          return (
            <li key={qq.questionId} className="flex justify-center">
              <button
                onClick={() => onPick(i)}
                aria-current={i === index ? 'step' : undefined}
                aria-label={`Question ${i + 1}${answered ? ', answered' : ''}${st.flagged ? ', flagged' : ''}`}
                className={cx(
                  'relative grid size-9 place-items-center rounded-full border-[1.5px] text-[13px] font-bold tnum transition-colors',
                  fill,
                  i === index && 'ring-2 ring-pen ring-offset-2',
                )}
              >
                {i + 1}
                {st.flagged && (
                  <span aria-hidden className="absolute -right-0.5 -top-0.5 size-3 rounded-full border-2 border-sheet bg-omr" />
                )}
              </button>
            </li>
          )
        })}
      </ol>
      <ul className="mt-5 flex flex-wrap gap-x-4 gap-y-1.5 border-t border-rule pt-3 text-xs text-ink-soft">
        <li className="flex items-center gap-1.5"><span className="size-3 rounded-full bg-ink" />Answered</li>
        <li className="flex items-center gap-1.5"><span className="size-3 rounded-full border-[1.5px] border-ink-soft/50" />Not answered</li>
        <li className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-omr" />Flagged ({counts.flagged})</li>
        {!isExam && <li className="flex items-center gap-1.5"><span className="size-3 rounded-full bg-pass" />Correct</li>}
        {!isExam && <li className="flex items-center gap-1.5"><span className="size-3 rounded-full bg-omr" />Wrong</li>}
      </ul>
    </div>
  )
}
