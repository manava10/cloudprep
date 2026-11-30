import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  Bookmark,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eraser,
  Eye,
  EyeOff,
  Flag,
  Flame,
  Grid3x3,
  Highlighter,
  Keyboard,
  Loader2,
  LogOut,
  NotebookPen,
  SkipForward,
  Strikethrough,
  Timer,
  X,
  XCircle,
} from 'lucide-react'
import { attemptApi } from '../../api/endpoints'
import { ConfettiBurst } from '../../components/InteractiveBits'
import { DifficultyMeter, DocsLink, OptionNote, QuestionImage, RichText, ServiceTags } from '../../components/QuestionBits'
import { ThemeToggle } from '../../components/ThemeToggle'
import {
  Badge,
  Bubble,
  Button,
  ErrorState,
  Logo,
  Modal,
  PageSkeleton,
  cx,
  invalidateCache,
  primeCache,
  takeCached,
  useToast,
} from '../../components/ui'
import { useTitle } from '../../hooks/useTitle'
import { LETTERS, choose, formatClock, formatShortDuration, stripChooseHint } from '../../lib/format'
import {
  getAttemptNotes,
  isQuestionBookmarked,
  logStudyActivity,
  setAttemptNotes,
  toggleBookmarkQuestion,
} from '../../lib/studyStore'

const FONT_SCALES = {
  sm: { stem: 'text-[1.03rem] sm:text-[1.08rem]', opt: 'text-[14.5px]' },
  md: { stem: 'text-[1.15rem] sm:text-[1.22rem]', opt: 'text-[15.5px]' },
  lg: { stem: 'text-[1.28rem] sm:text-[1.36rem]', opt: 'text-[17px]' },
}

export default function TestRunner() {
  const { attemptId } = useParams()
  const navigate = useNavigate()
  const toast = useToast()

  const [session, setSession] = useState(null)
  const [answers, setAnswers] = useState({})
  const [index, setIndex] = useState(0)
  const [error, setError] = useState(null)
  const [saving, setSaving] = useState(0)
  const [checking, setChecking] = useState(false)
  const [submitOpen, setSubmitOpen] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [autoSubmitting, setAutoSubmitting] = useState(false)
  const [exiting, setExiting] = useState(false)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [shortcutsOpen, setShortcutsOpen] = useState(false)
  const [timerHidden, setTimerHidden] = useState(false)
  const [remaining, setRemaining] = useState(null)

  // Interactive study tools
  const [highlightMode, setHighlightMode] = useState(false)
  const [notesOpen, setNotesOpen] = useState(false)
  const [notes, setNotes] = useState(() => getAttemptNotes(attemptId))
  const [practiceStreak, setPracticeStreak] = useState(0)
  const [streakBurst, setStreakBurst] = useState(false)
  const [bookmarkTick, setBookmarkTick] = useState(0)
  const [fontScale, setFontScale] = useState(() => {
    try {
      const v = localStorage.getItem('cloudprep.fontScale')
      return v && FONT_SCALES[v] ? v : 'md'
    } catch {
      return 'md'
    }
  })

  const clockOffset = useRef(0)
  const submittedRef = useRef(false)
  const autoSubmitted = useRef(false)
  const warned = useRef(new Set())
  const savingRef = useRef(0)
  useEffect(() => {
    savingRef.current = saving
  }, [saving])

  const queues = useRef({})
  const timing = useRef({ qid: null, since: null, pending: {}, frozen: new Set() })

  const takeTime = useCallback((qid, minimum = 1) => {
    const t = timing.current
    if (t.qid === qid && t.since != null) {
      const now = Date.now()
      t.pending[qid] = (t.pending[qid] || 0) + (now - t.since) / 1000
      t.since = now
    }
    const secs = Math.floor(t.pending[qid] || 0)
    if (secs < minimum) return 0
    t.pending[qid] -= secs
    return secs
  }, [])

  const pauseClock = useCallback(() => {
    const t = timing.current
    if (t.qid != null) takeTime(t.qid, Infinity)
    t.since = null
  }, [takeTime])

  const resumeClock = useCallback(() => {
    const t = timing.current
    t.since = t.qid != null && !t.frozen.has(t.qid) && !document.hidden ? Date.now() : null
  }, [])

  // Options struck out + highlighted stem phrases per question (browser localStorage)
  const struckKey = `cloudprep.struck.${attemptId}`
  const hlKey = `cloudprep.highlights.${attemptId}`
  const [struck, setStruck] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(struckKey)) || {}
    } catch {
      return {}
    }
  })
  const [highlights, setHighlights] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(hlKey)) || {}
    } catch {
      return {}
    }
  })

  useEffect(() => {
    try {
      localStorage.setItem(struckKey, JSON.stringify(struck))
    } catch {
      /* ignore */
    }
  }, [struck, struckKey])

  useEffect(() => {
    try {
      localStorage.setItem(hlKey, JSON.stringify(highlights))
    } catch {
      /* ignore */
    }
  }, [highlights, hlKey])

  useEffect(() => {
    setAttemptNotes(attemptId, notes)
  }, [attemptId, notes])

  const cycleFont = (dir) => {
    const order = ['sm', 'md', 'lg']
    const next = order[Math.min(order.length - 1, Math.max(0, order.indexOf(fontScale) + dir))]
    setFontScale(next)
    try {
      localStorage.setItem('cloudprep.fontScale', next)
    } catch {
      /* ignore */
    }
  }

  // ---------- load
  useEffect(() => {
    let alive = true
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
            notes: Object.fromEntries(q.options.filter((o) => o.explanation).map((o) => [o.id, o.explanation])),
            referenceUrl: q.referenceUrl,
            services: q.services || [],
          }
          if (q.checked) timing.current.frozen.add(q.questionId)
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
  const questions = useMemo(() => session?.questions || [], [session])
  const q = questions[index]
  const a = q ? answers[q.questionId] : null

  const tabTitle = session
    ? isExam && remaining != null && !timerHidden
      ? `${formatClock(remaining)} · ${session.certificationCode} Exam`
      : `${session.certificationCode} ${isExam ? 'Exam' : 'Practice'}`
    : 'Loading test'
  useTitle(tabTitle)

  // ---------- submit
  const cleanupLocalAttemptData = useCallback(() => {
    try {
      localStorage.removeItem(struckKey)
      localStorage.removeItem(hlKey)
    } catch {
      /* ignore */
    }
  }, [struckKey, hlKey])

  const submit = useCallback(
    async (auto = false) => {
      if (submittedRef.current) return
      submittedRef.current = true
      setSubmitting(true)
      if (auto) setAutoSubmitting(true)
      try {
        const qid = timing.current.qid
        const secs = qid != null ? takeTime(qid) : 0
        if (secs > 0) {
          queues.current[qid] = (queues.current[qid] || Promise.resolve()).then(() =>
            attemptApi.save(attemptId, qid, { timeSpentSeconds: secs }).catch(() => {}),
          )
        }
        await Promise.all(Object.values(queues.current))
        const result = await attemptApi.submit(attemptId)
        cleanupLocalAttemptData()
        primeCache(`result:${attemptId}`, result)
        invalidateCache('dashboard', 'history', 'cert:')
        if (auto) toast("Time's up. Your test was submitted.")
        navigate(`/attempts/${attemptId}/result`, { replace: true })
      } catch (e) {
        submittedRef.current = false
        setSubmitting(false)
        setAutoSubmitting(false)
        toast(e.message, 'error')
      }
    },
    [attemptId, navigate, toast, takeTime, cleanupLocalAttemptData],
  )

  const saveAndExit = useCallback(
    async (e) => {
      e?.preventDefault()
      if (exiting || submitting) return
      setExiting(true)
      try {
        const qid = timing.current.qid
        const secs = qid != null ? takeTime(qid, 1) : 0
        if (secs > 0) {
          queues.current[qid] = (queues.current[qid] || Promise.resolve()).then(() =>
            attemptApi.save(attemptId, qid, { timeSpentSeconds: secs }).catch(() => {}),
          )
        }
        await Promise.all(Object.values(queues.current))
      } finally {
        invalidateCache('dashboard', 'history', 'cert:')
        navigate('/dashboard')
      }
    },
    [attemptId, exiting, submitting, takeTime, navigate],
  )

  useEffect(() => {
    const onBeforeUnload = (e) => {
      if (savingRef.current > 0 && !submittedRef.current) {
        e.preventDefault()
        e.returnValue = ''
      }
    }
    const onPageHide = () => {
      if (submittedRef.current) return
      const qid = timing.current.qid
      const secs = qid != null ? takeTime(qid, 1) : 0
      if (secs > 0) {
        attemptApi.save(attemptId, qid, { timeSpentSeconds: secs }, { keepalive: true }).catch(() => {})
      }
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    window.addEventListener('pagehide', onPageHide)
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload)
      window.removeEventListener('pagehide', onPageHide)
    }
  }, [attemptId, takeTime])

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
          if (left > mark - 5) toast(mark === 60 ? 'One minute left.' : `${mark / 60} minutes left.`, 'info')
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
        cleanupLocalAttemptData()
        toast(e.message)
        invalidateCache('dashboard', 'history', 'cert:')
        navigate(`/attempts/${attemptId}/result`, { replace: true })
        return
      }
      toast(e.message, 'error')
    },
    [attemptId, navigate, toast, cleanupLocalAttemptData],
  )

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
      const secs = takeTime(q.questionId)
      persist(q.questionId, { selectedOptionIds: next, ...(secs ? { timeSpentSeconds: secs } : {}) }, () =>
        setAnswers((m) => ({ ...m, [q.questionId]: { ...m[q.questionId], selected: prev } })),
      )
    },
    [q, a, persist, toast, takeTime],
  )

  const toggleFlag = useCallback(() => {
    if (!q || !a) return
    const next = !a.flagged
    setAnswers((m) => ({ ...m, [q.questionId]: { ...m[q.questionId], flagged: next } }))
    persist(q.questionId, { flagged: next }, () =>
      setAnswers((m) => ({ ...m, [q.questionId]: { ...m[q.questionId], flagged: !next } })),
    )
  }, [q, a, persist])

  const checkAnswer = useCallback(async () => {
    if (!q || !a?.selected.length || a.checked || checking) return
    const qid = q.questionId
    setChecking(true)
    try {
      await (queues.current[qid] || Promise.resolve())
      const r = await attemptApi.check(attemptId, qid)
      if (timing.current.qid === qid) pauseClock()
      timing.current.frozen.add(qid)
      logStudyActivity(1)
      if (r.correct) {
        setPracticeStreak((st) => {
          const next = st + 1
          if (next === 3 || next === 5 || next === 10) {
            setStreakBurst(true)
            setTimeout(() => setStreakBurst(false), 1400)
          }
          return next
        })
      } else {
        setPracticeStreak(0)
      }
      setAnswers((m) => ({
        ...m,
        [qid]: {
          ...m[qid],
          checked: true,
          correct: r.correct,
          correctOptionIds: r.correctOptionIds,
          explanation: r.explanation,
          notes: Object.fromEntries((r.optionExplanations || []).filter((n) => n.explanation).map((n) => [n.id, n.explanation])),
          referenceUrl: r.referenceUrl,
          services: r.services || [],
        },
      }))
    } catch (e) {
      handleApiError(e)
    } finally {
      setChecking(false)
    }
  }, [attemptId, q, a, checking, pauseClock, handleApiError])

  const toggleStrike = useCallback(
    (optionId) => {
      if (!q || a?.checked) return
      setStruck((m) => {
        const cur = m[q.questionId] || []
        const next = cur.includes(optionId) ? cur.filter((x) => x !== optionId) : [...cur, optionId]
        return { ...m, [q.questionId]: next }
      })
      if (a?.selected.includes(optionId)) toggleOption(optionId)
    },
    [q, a, toggleOption],
  )

  // Capture text selected inside the question stem to highlight key constraints
  const captureHighlight = () => {
    if (!q || !highlightMode) return
    const sel = window.getSelection?.()?.toString().trim()
    if (!sel || sel.length < 2 || sel.length > 140 || sel.includes('\n')) return
    setHighlights((m) => {
      const cur = m[q.questionId] || []
      if (cur.includes(sel)) return m
      return { ...m, [q.questionId]: [...cur, sel] }
    })
    window.getSelection?.()?.removeAllRanges?.()
  }

  const go = useCallback(
    (i) => {
      setIndex(Math.min(Math.max(0, i), questions.length - 1))
      setSheetOpen(false)
      window.scrollTo({ top: 0 })
    },
    [questions.length],
  )

  const jumpNextMatching = useCallback(
    (predicate) => {
      if (!questions.length) return
      for (let offset = 1; offset <= questions.length; offset++) {
        const i = (index + offset) % questions.length
        const st = answers[questions[i].questionId]
        if (st && predicate(st)) {
          go(i)
          return
        }
      }
    },
    [questions, answers, index, go],
  )

  // ---------- time per question
  const currentId = q?.questionId
  useEffect(() => {
    if (currentId == null) return
    const t = timing.current
    t.qid = currentId
    resumeClock()
    return () => {
      const secs = takeTime(currentId, 2)
      t.qid = null
      t.since = null
      if (secs > 0 && !submittedRef.current) persist(currentId, { timeSpentSeconds: secs }, () => {})
    }
  }, [currentId, persist, resumeClock, takeTime])

  useEffect(() => {
    const onVis = () => (document.hidden ? pauseClock() : resumeClock())
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [pauseClock, resumeClock])

  // ---------- keyboard shortcuts
  useEffect(() => {
    const onKey = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return
      if (e.key === '?' && !submitOpen && !sheetOpen && !autoSubmitting) {
        e.preventDefault()
        setShortcutsOpen((v) => !v)
        return
      }
      if (submitOpen || sheetOpen || shortcutsOpen || autoSubmitting) return
      if (document.querySelector('[role="dialog"]')) return

      const k = e.key.toLowerCase()
      if (k === 'arrowright') go(index + 1)
      else if (k === 'arrowleft') go(index - 1)
      else if (k === 'f' && !e.shiftKey) toggleFlag()
      else if (k === 'g' && !e.shiftKey) setSheetOpen(true)
      else if (k === 'n' && !e.shiftKey) setNotesOpen((v) => !v)
      else if (k === 'h' && !e.shiftKey) setHighlightMode((v) => !v)
      else if (!isExam && k === 'c' && !e.shiftKey) checkAnswer()
      else if (
        !isExam &&
        e.key === 'Enter' &&
        !e.shiftKey &&
        e.target.tagName !== 'BUTTON' &&
        e.target.tagName !== 'A'
      ) {
        checkAnswer()
      } else if (q) {
        let pos = -1
        if (/^Digit[1-8]$/.test(e.code)) pos = Number(e.code.slice(5)) - 1
        else if (/^Key[A-H]$/.test(e.code)) pos = LETTERS.indexOf(e.code.slice(3))
        if (pos >= 0 && pos < q.options.length) {
          if (e.shiftKey) toggleStrike(q.options[pos].id)
          else toggleOption(q.options[pos].id)
        }
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [go, index, q, isExam, toggleFlag, toggleOption, toggleStrike, checkAnswer, submitOpen, sheetOpen, shortcutsOpen, autoSubmitting])

  const counts = useMemo(() => {
    const vals = Object.values(answers)
    return {
      answered: vals.filter((x) => x.selected.length > 0).length,
      flagged: vals.filter((x) => x.flagged).length,
    }
  }, [answers])

  const pace = useMemo(() => {
    if (!isExam || !session?.startedAt || !session?.deadline || remaining == null || counts.answered < 3) return null
    const totalSec = Math.max(1, Math.round((new Date(session.deadline) - new Date(session.startedAt)) / 1000))
    const elapsedSec = Math.max(1, totalSec - remaining)
    const targetPerQ = totalSec / Math.max(1, questions.length)
    const actualPerQ = elapsedSec / counts.answered
    const behind = actualPerQ > targetPerQ * 1.15
    const ahead = actualPerQ < targetPerQ * 0.85
    return {
      actualPerQ: Math.round(actualPerQ),
      targetPerQ: Math.round(targetPerQ),
      status: behind ? 'behind' : ahead ? 'ahead' : 'on-pace',
    }
  }, [isExam, session, remaining, counts.answered, questions.length])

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
  if (!session || !q) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-10">
        <PageSkeleton />
      </div>
    )
  }

  const unanswered = questions.length - counts.answered
  const lowTime = remaining != null && remaining <= 300
  const urgentTime = remaining != null && remaining <= 60
  const qHighlights = highlights[q.questionId] || []
  const scale = FONT_SCALES[fontScale] || FONT_SCALES.md
  const bookmarked = bookmarkTick >= 0 && isQuestionBookmarked(q.questionId)

  const handleBookmark = () => {
    const saved = toggleBookmarkQuestion(
      {
        questionId: q.questionId,
        domain: q.domain,
        difficulty: q.difficulty,
        text: q.text,
        options: q.options,
        correctOptionIds: a.correctOptionIds,
        explanation: a.explanation,
        services: a.services,
        referenceUrl: a.referenceUrl,
      },
      { source: 'bookmark', certificationCode: session.certificationCode },
    )
    setBookmarkTick((t) => t + 1)
    toast(saved ? 'Saved to your Study Studio flashcards.' : 'Removed bookmark.')
  }

  return (
    <div className="min-h-screen pb-24 lg:pb-0">
      <ConfettiBurst active={streakBurst} />

      {/* ---------- top bar */}
      <header className="sticky top-0 z-40 border-b border-rule bg-sheet">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-2.5 px-4 sm:gap-3.5 sm:px-6">
          <div className="hidden sm:block">
            <Logo to="/dashboard" onClick={saveAndExit} />
          </div>
          <div className="hidden min-w-0 border-l border-rule pl-4 sm:block">
            <div className="truncate font-bold leading-tight">{session.testTitle}</div>
            <div className="truncate text-sm text-ink-soft">
              {session.certificationCode} {isExam ? 'exam mode' : 'practice mode'}
            </div>
          </div>

          <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
            {!isExam && practiceStreak >= 2 && (
              <span className="pop-in hidden items-center gap-1 rounded-full bg-pass-wash px-2.5 py-1 text-xs font-bold text-pass sm:inline-flex">
                <Flame className="size-3.5 fill-current" /> {practiceStreak} streak
              </span>
            )}

            {isExam && remaining != null && (
              <div className="flex items-center gap-1">
                {timerHidden && !urgentTime ? (
                  <button
                    type="button"
                    onClick={() => setTimerHidden(false)}
                    className="inline-flex h-9 items-center gap-1.5 rounded-[6px] border border-rule-strong bg-paper px-2.5 text-xs font-semibold text-ink-soft hover:text-ink"
                    title="Show countdown timer"
                  >
                    <Eye className="size-3.5" /> Show timer
                  </button>
                ) : (
                  <div
                    className={cx(
                      'flex items-center gap-1.5 rounded-[6px] px-2.5 py-1.5 tnum text-base font-bold wide sm:px-3 sm:text-lg',
                      lowTime ? 'bg-omr-wash text-omr' : 'bg-ink/5 text-ink',
                    )}
                    role="timer"
                    aria-label={`Time left ${formatClock(remaining)}`}
                  >
                    <Timer className="size-4 shrink-0" aria-hidden />
                    {formatClock(remaining)}
                    {!urgentTime && (
                      <button
                        type="button"
                        onClick={() => setTimerHidden(true)}
                        className="ml-0.5 rounded p-0.5 text-current opacity-60 hover:opacity-100"
                        aria-label="Hide countdown timer"
                        title="Hide timer (warnings still alert)"
                      >
                        <EyeOff className="size-3.5" />
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}

            {pace && (
              <span
                title={`Averaging ${formatShortDuration(pace.actualPerQ)}/question (target ${formatShortDuration(pace.targetPerQ)}/q)`}
                className={cx(
                  'hidden rounded-full px-2.5 py-1 text-xs font-semibold tnum xl:inline-flex',
                  pace.status === 'behind'
                    ? 'bg-omr-wash text-omr'
                    : pace.status === 'ahead'
                      ? 'bg-pass-wash text-pass'
                      : 'bg-ink/5 text-ink-soft',
                )}
              >
                {formatShortDuration(pace.actualPerQ)}/q
              </span>
            )}

            {/* Font size toggle */}
            <div className="hidden items-center rounded-[6px] border border-rule bg-paper p-0.5 md:flex" role="group" aria-label="Text size">
              <button
                type="button"
                onClick={() => cycleFont(-1)}
                disabled={fontScale === 'sm'}
                className="rounded px-1.5 py-1 text-xs font-bold text-ink-soft hover:bg-sheet hover:text-ink disabled:opacity-35"
                aria-label="Decrease text size"
                title="Smaller text"
              >
                A-
              </button>
              <button
                type="button"
                onClick={() => cycleFont(1)}
                disabled={fontScale === 'lg'}
                className="rounded px-1.5 py-1 text-xs font-bold text-ink-soft hover:bg-sheet hover:text-ink disabled:opacity-35"
                aria-label="Increase text size"
                title="Larger text"
              >
                A+
              </button>
            </div>

            {/* Scratchpad toggle */}
            <button
              type="button"
              onClick={() => setNotesOpen((v) => !v)}
              aria-pressed={notesOpen}
              className={cx(
                'relative grid size-9 place-items-center rounded-[6px] transition-colors',
                notesOpen ? 'bg-pen-wash text-pen-dark' : 'text-ink-soft hover:bg-ink/5 hover:text-ink',
              )}
              aria-label="Toggle scratchpad notes"
              title="Scratchpad notes (N)"
            >
              <NotebookPen className="size-4" />
              {notes.trim() && <span aria-hidden className="absolute right-1.5 top-1.5 size-1.5 rounded-full bg-pen" />}
            </button>

            <span className="hidden w-12 text-xs text-muted md:inline" aria-live="polite">
              {saving > 0 ? 'Saving...' : 'Saved'}
            </span>

            <ThemeToggle className="hidden sm:inline-flex" />

            <button
              type="button"
              onClick={() => setShortcutsOpen(true)}
              className="hidden size-9 place-items-center rounded-[6px] text-ink-soft hover:bg-ink/5 hover:text-ink md:grid"
              aria-label="Keyboard shortcuts"
              title="Keyboard shortcuts (?)"
            >
              <Keyboard className="size-4" />
            </button>

            <Button variant="secondary" className="lg:hidden" onClick={() => setSheetOpen(true)} aria-label="Open answer sheet">
              <Grid3x3 className="size-4" />
              <span className="hidden sm:inline">Sheet</span>
            </Button>
            <Button onClick={() => setSubmitOpen(true)}>{isExam ? 'Submit test' : 'Finish'}</Button>
          </div>
        </div>
        <div className="h-[3px] bg-rule" aria-hidden>
          <div className="h-full bg-pen transition-[width] duration-300" style={{ width: `${(counts.answered / questions.length) * 100}%` }} />
        </div>
      </header>

      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-7 sm:px-6 lg:grid-cols-[1fr_320px] lg:py-8">
        {/* ---------- question */}
        <main key={q.questionId} className="swap-in min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-sm font-semibold text-ink-soft">
              Question <span className="tnum text-ink">{index + 1}</span> of {questions.length}
            </h1>
            {!isExam && q.domain && <Badge>{q.domain}</Badge>}
            {!isExam && <DifficultyMeter value={q.difficulty} />}

            <div className="ml-auto flex flex-wrap items-center gap-1.5">
              {/* Phrase highlighter toggle */}
              <button
                type="button"
                onClick={() => setHighlightMode((v) => !v)}
                aria-pressed={highlightMode}
                title="Highlight key phrases in the question (H)"
                className={cx(
                  'inline-flex items-center gap-1.5 rounded-[6px] px-2.5 py-1.5 text-xs font-semibold transition-colors',
                  highlightMode ? 'bg-[#fef08a] text-[#1a2151]' : 'text-ink-soft hover:bg-ink/5 hover:text-ink',
                )}
              >
                <Highlighter className="size-3.5" />
                <span className="hidden sm:inline">{highlightMode ? 'Highlighting on' : 'Highlight'}</span>
              </button>
              {qHighlights.length > 0 && (
                <button
                  type="button"
                  onClick={() => setHighlights((m) => ({ ...m, [q.questionId]: [] }))}
                  className="inline-flex items-center gap-1 rounded-[6px] px-2 py-1.5 text-xs font-semibold text-muted hover:bg-ink/5 hover:text-ink"
                  title="Clear highlights on this question"
                >
                  <Eraser className="size-3.5" />
                </button>
              )}

              {!isExam && a.checked && (
                <button
                  type="button"
                  onClick={handleBookmark}
                  aria-pressed={bookmarked}
                  className={cx(
                    'inline-flex items-center gap-1.5 rounded-[6px] px-2.5 py-1.5 text-xs font-semibold transition-colors',
                    bookmarked ? 'bg-pen-wash text-pen-dark' : 'text-ink-soft hover:bg-ink/5 hover:text-ink',
                  )}
                >
                  <Bookmark className={cx('size-3.5', bookmarked && 'fill-current')} />
                  {bookmarked ? 'Saved' : 'Save card'}
                </button>
              )}

              <button
                type="button"
                onClick={toggleFlag}
                aria-pressed={a.flagged}
                className={cx(
                  'inline-flex items-center gap-1.5 rounded-[6px] px-2.5 py-1.5 text-sm font-semibold transition-colors',
                  a.flagged ? 'bg-omr-wash text-omr' : 'text-ink-soft hover:bg-ink/5',
                )}
              >
                <Flag className={cx('size-4', a.flagged && 'fill-current')} />
                {a.flagged ? 'Flagged' : 'Flag'}
              </button>
            </div>
          </div>

          {highlightMode && (
            <p className="mt-2 rounded-[6px] bg-paper px-3 py-1.5 text-xs text-ink-soft">
              Select any phrase in the question below to highlight key AWS exam constraints (e.g., "MOST cost-effective", "within 12 hours").
            </p>
          )}

          <div onMouseUp={captureHighlight} className={cx(highlightMode && 'cursor-text')}>
            <StemText
              text={stripChooseHint(q.text)}
              phrases={qHighlights}
              className={cx('mt-4 max-w-[68ch] leading-relaxed font-medium', scale.stem)}
            />
          </div>

          <QuestionImage src={q.imageUrl} className="mt-4" />
          {!isExam && a.checked && <ServiceTags services={a.services} className="mt-3" />}
          {q.type === 'MULTIPLE' && <p className="mt-2 text-sm font-semibold text-pen">{choose(q.selectCount)}.</p>}

          {/* Collapsible Scratchpad Drawer */}
          {notesOpen && (
            <div className="pop-in mt-4 rounded-[8px] border border-pen/30 bg-sheet p-3.5 shadow-sm">
              <div className="flex items-center justify-between gap-2 text-xs font-bold text-ink">
                <span className="inline-flex items-center gap-1.5">
                  <NotebookPen className="size-3.5 text-pen" /> Exam scratchpad (saved locally)
                </span>
                <div className="flex items-center gap-2">
                  {notes && (
                    <button type="button" onClick={() => setNotes('')} className="text-muted hover:text-omr">
                      Clear
                    </button>
                  )}
                  <button type="button" onClick={() => setNotesOpen(false)} aria-label="Close scratchpad" className="text-muted hover:text-ink">
                    <X className="size-4" />
                  </button>
                </div>
              </div>
              <textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Jot down CIDR blocks, elimination notes, or IAM logic..."
                className="field mt-2 font-mono text-xs leading-relaxed"
              />
            </div>
          )}

          <div className="mt-6 space-y-2.5" role={q.type === 'SINGLE' ? 'radiogroup' : 'group'} aria-label="Answer options">
            {q.options.map((o, i) => {
              const picked = a.selected.includes(o.id)
              let state = picked ? 'filled' : 'empty'
              let tone = picked ? 'border-ink bg-ink/[0.04]' : 'border-rule hover:border-ink-soft'
              if (a.checked) {
                const isRight = a.correctOptionIds.includes(o.id)
                if (isRight && picked) [state, tone] = ['correct', 'border-pass bg-pass-wash']
                else if (isRight) [state, tone] = ['missed', 'border-pass/60 border-dashed']
                else if (picked) [state, tone] = ['wrong', 'border-omr bg-omr-wash']
                else tone = 'border-rule opacity-70'
              }
              const out = !a.checked && (struck[q.questionId] || []).includes(o.id)
              const note = a.checked ? a.notes?.[o.id] : null
              const noteTone = !a.checked ? 'neutral' : a.correctOptionIds.includes(o.id) ? 'right' : picked ? 'wrong' : 'neutral'
              return (
                <div key={o.id} className="group relative">
                  <button
                    type="button"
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
                      'flex w-full items-start gap-3.5 rounded-[8px] border-[1.5px] bg-sheet py-3.5 pl-4 pr-14 text-left transition-all disabled:cursor-default',
                      tone,
                      out && 'border-dashed',
                    )}
                  >
                    <Bubble label={LETTERS[i]} state={state} square={q.type === 'MULTIPLE'} />
                    <span className="min-w-0 pt-1">
                      <span className={cx(scale.opt, 'leading-snug', out && 'text-muted line-through decoration-omr/70 decoration-2')}>
                        {o.text}
                      </span>
                      <OptionNote text={note} tone={noteTone} />
                    </span>
                  </button>
                  {!a.checked && (
                    <button
                      type="button"
                      onClick={() => toggleStrike(o.id)}
                      aria-pressed={out}
                      aria-label={out ? `Restore option ${LETTERS[i]}` : `Cross out option ${LETTERS[i]}`}
                      title={out ? 'Restore option (Shift+' + LETTERS[i] + ')' : 'Cross out option (Shift+' + LETTERS[i] + ')'}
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
                'pop-in mt-6 rounded-[8px] border-l-4 px-5 py-4',
                a.correct ? 'border-pass bg-pass-wash' : 'border-omr bg-omr-wash',
              )}
              role="status"
            >
              <div className={cx('flex items-center gap-2 font-bold', a.correct ? 'text-pass' : 'text-omr')}>
                {a.correct ? <CheckCircle2 className="size-5" /> : <XCircle className="size-5" />}
                {a.correct ? 'Correct' : 'Not quite'}
              </div>
              {a.explanation && <RichText text={a.explanation} className="mt-1.5 max-w-[68ch] text-ink" />}
              <DocsLink href={a.referenceUrl} className="mt-3" />
            </div>
          )}

          {/* Desktop action bar */}
          <div className="mt-8 hidden flex-wrap items-center gap-3 border-t border-rule pt-5 lg:flex">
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

          <p className="mt-4 hidden text-xs text-muted lg:block">
            Keyboard: A–{LETTERS[q.options.length - 1]} choose, Shift+letter cross out, ← → move, F flag, H highlight, N notes
            {!isExam && ', C check'}, ? shortcuts.
          </p>
        </main>

        {/* ---------- answer sheet */}
        <aside className="hidden lg:block">
          <div className="sticky top-24">
            <AnswerSheet
              questions={questions}
              answers={answers}
              index={index}
              onPick={go}
              onJumpUnanswered={() => jumpNextMatching((st) => st.selected.length === 0)}
              onJumpFlagged={() => jumpNextMatching((st) => st.flagged)}
              isExam={isExam}
              counts={counts}
            />
            <button
              type="button"
              onClick={saveAndExit}
              disabled={exiting}
              className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-ink-soft hover:text-ink disabled:opacity-60"
            >
              {exiting ? <Loader2 className="size-4 animate-spin" /> : <LogOut className="size-4" />}
              {exiting ? 'Saving...' : 'Save and exit'}
            </button>
          </div>
        </aside>
      </div>

      {/* Sticky mobile bottom action bar */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-rule bg-sheet/95 px-4 py-3 backdrop-blur lg:hidden">
        <div className="mx-auto flex max-w-2xl items-center gap-2">
          <Button variant="secondary" size="md" onClick={() => go(index - 1)} disabled={index === 0} aria-label="Previous question">
            <ChevronLeft className="size-4" />
            <span className="hidden sm:inline">Previous</span>
          </Button>
          {!isExam && !a.checked && (
            <Button variant="secondary" size="md" className="flex-1 sm:flex-none" onClick={checkAnswer} loading={checking} disabled={!a.selected.length}>
              Check answer
            </Button>
          )}
          <div className="ml-auto">
            {index < questions.length - 1 ? (
              <Button size="md" onClick={() => go(index + 1)}>
                Next <ChevronRight className="size-4" />
              </Button>
            ) : (
              <Button size="md" onClick={() => setSubmitOpen(true)}>
                {isExam ? 'Submit' : 'Finish'}
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Mobile answer sheet */}
      <Modal open={sheetOpen} onClose={() => setSheetOpen(false)} title="Answer sheet">
        <AnswerSheet
          questions={questions}
          answers={answers}
          index={index}
          onPick={go}
          onJumpUnanswered={() => jumpNextMatching((st) => st.selected.length === 0)}
          onJumpFlagged={() => jumpNextMatching((st) => st.flagged)}
          isExam={isExam}
          counts={counts}
          bare
        />
        <div className="mt-4 flex items-center justify-between border-t border-rule pt-3">
          <button
            type="button"
            onClick={saveAndExit}
            disabled={exiting}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-soft hover:text-ink"
          >
            {exiting ? <Loader2 className="size-4 animate-spin" /> : <LogOut className="size-4" />}
            {exiting ? 'Saving...' : 'Save and exit'}
          </button>
          <ThemeToggle showLabel />
        </div>
      </Modal>

      {/* Keyboard shortcuts reference modal */}
      <Modal open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} title="Keyboard shortcuts">
        <dl className="divide-y divide-rule text-sm">
          {[
            [`A – ${LETTERS[q.options.length - 1]} or 1 – ${q.options.length}`, 'Select or toggle an option'],
            ['Shift + A–H (or right-click)', 'Cross out / restore an option'],
            ['← / →', 'Previous / next question'],
            ['F', 'Flag or unflag question for review'],
            ['H', 'Toggle stem phrase highlighter'],
            ['N', 'Toggle exam scratchpad notepad'],
            ...(!isExam ? [['C or Enter', 'Check answer (practice mode)']] : []),
            ['G', 'Open answer sheet'],
            ['?', 'Toggle this shortcuts list'],
          ].map(([keys, desc]) => (
            <div key={keys} className="flex items-center justify-between gap-4 py-2.5">
              <dt className="text-ink-soft">{desc}</dt>
              <dd className="shrink-0 rounded-[4px] border border-rule-strong bg-paper px-2 py-0.5 font-mono text-xs font-semibold text-ink">
                {keys}
              </dd>
            </div>
          ))}
        </dl>
      </Modal>

      {/* Submit review modal */}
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

      {autoSubmitting && (
        <div
          role="alertdialog"
          aria-modal="true"
          aria-label="Submitting your test"
          className="fixed inset-0 z-[80] flex items-center justify-center bg-[#0f1324]/70 p-4 backdrop-blur-xs"
        >
          <div className="panel flex max-w-sm flex-col items-center px-6 py-8 text-center shadow-2xl">
            <Loader2 className="size-8 animate-spin text-pen" aria-hidden />
            <h2 className="mt-4 text-xl font-bold wide">Time's up</h2>
            <p className="mt-1.5 text-sm text-ink-soft">Saving your answers and grading your exam...</p>
          </div>
        </div>
      )}
    </div>
  )
}

/** Renders RichText normally, or wraps highlighted phrases in <mark> when the user highlights constraints. */
function StemText({ text, phrases, className }) {
  if (!phrases?.length || /```/.test(text || '')) {
    return <RichText text={text} className={className} />
  }
  const escaped = phrases.map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).sort((a, b) => b.length - a.length)
  const regex = new RegExp(`(${escaped.join('|')})`, 'g')
  const paragraphs = String(text || '')
    .split(/\n\s*\n/)
    .filter((p) => p.trim())
  return (
    <div className={cx('space-y-3', className)}>
      {paragraphs.map((p, idx) => (
        <p key={idx} className="whitespace-pre-line">
          {p
            .trim()
            .split(regex)
            .map((part, i) =>
              phrases.includes(part) ? (
                <mark key={i} className="study-mark">
                  {part}
                </mark>
              ) : (
                part
              ),
            )}
        </p>
      ))}
    </div>
  )
}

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
            type="button"
            onClick={() => onPick(i)}
            className="grid size-8 place-items-center rounded-full border-[1.5px] border-ink-soft/50 text-xs font-bold tnum hover:border-ink hover:bg-ink hover:text-paper"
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

function AnswerSheet({ questions, answers, index, onPick, onJumpUnanswered, onJumpFlagged, isExam, counts, bare = false }) {
  const [sheetFilter, setSheetFilter] = useState('all')
  const unansweredCount = questions.length - counts.answered

  const entries = useMemo(() => {
    const all = questions.map((qq, i) => ({ qq, i, st: answers[qq.questionId] }))
    if (sheetFilter === 'unanswered') return all.filter(({ st }) => st.selected.length === 0)
    if (sheetFilter === 'flagged') return all.filter(({ st }) => st.flagged)
    return all
  }, [questions, answers, sheetFilter])

  const tabs = [
    ['all', 'All', questions.length],
    ['unanswered', 'Open', unansweredCount],
    ['flagged', 'Flagged', counts.flagged],
  ]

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

      <div className="mt-3 flex gap-1 rounded-[6px] bg-paper p-0.5 text-xs" role="tablist" aria-label="Filter answer sheet">
        {tabs.map(([key, label, n]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={sheetFilter === key}
            onClick={() => setSheetFilter(key)}
            className={cx(
              'flex-1 rounded-[4px] px-2 py-1 font-semibold transition-colors',
              sheetFilter === key ? 'bg-sheet text-ink shadow-xs' : 'text-ink-soft hover:text-ink',
            )}
          >
            {label} <span className="tnum opacity-70">{n}</span>
          </button>
        ))}
      </div>

      {(unansweredCount > 0 || counts.flagged > 0) && (
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {unansweredCount > 0 && (
            <button
              type="button"
              onClick={onJumpUnanswered}
              className="inline-flex items-center gap-1 rounded-[5px] border border-rule px-2 py-1 text-xs font-semibold text-ink-soft hover:border-ink-soft hover:text-ink"
            >
              <SkipForward className="size-3" /> Next unanswered
            </button>
          )}
          {counts.flagged > 0 && (
            <button
              type="button"
              onClick={onJumpFlagged}
              className="inline-flex items-center gap-1 rounded-[5px] border border-omr/40 bg-omr-wash px-2 py-1 text-xs font-semibold text-omr hover:border-omr"
            >
              <Flag className="size-3 fill-current" /> Next flagged
            </button>
          )}
        </div>
      )}

      {entries.length === 0 ? (
        <p className="mt-4 py-6 text-center text-xs text-muted">
          {sheetFilter === 'unanswered' ? 'Every question has an answer.' : 'No flagged questions.'}
        </p>
      ) : (
        <ol className="mt-3.5 grid max-h-[46vh] grid-cols-6 gap-x-1.5 gap-y-2.5 overflow-y-auto p-1 sm:grid-cols-8 lg:grid-cols-6" aria-label="Questions">
          {entries.map(({ qq, i, st }) => {
            const answered = st.selected.length > 0
            let fill = 'border-ink-soft/50 text-ink-soft bg-sheet hover:border-ink'
            if (!isExam && st.checked) fill = st.correct ? 'border-pass bg-pass text-white' : 'border-omr bg-omr text-white'
            else if (answered) fill = 'border-ink bg-ink text-paper'
            return (
              <li key={qq.questionId} className="flex justify-center">
                <button
                  type="button"
                  onClick={() => onPick(i)}
                  aria-current={i === index ? 'step' : undefined}
                  aria-label={`Question ${i + 1}${answered ? ', answered' : ''}${st.flagged ? ', flagged' : ''}`}
                  className={cx(
                    'relative grid size-9 place-items-center rounded-full border-[1.5px] text-[13px] font-bold tnum transition-colors',
                    fill,
                    i === index && 'ring-2 ring-pen ring-offset-2 ring-offset-sheet',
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
      )}

      <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-1.5 border-t border-rule pt-3 text-xs text-ink-soft">
        <li className="flex items-center gap-1.5"><span className="size-3 rounded-full bg-ink" />Answered</li>
        <li className="flex items-center gap-1.5"><span className="size-3 rounded-full border-[1.5px] border-ink-soft/50" />Not answered</li>
        <li className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-omr" />Flagged ({counts.flagged})</li>
        {!isExam && <li className="flex items-center gap-1.5"><span className="size-3 rounded-full bg-pass" />Correct</li>}
        {!isExam && <li className="flex items-center gap-1.5"><span className="size-3 rounded-full bg-omr" />Wrong</li>}
      </ul>
    </div>
  )
}
