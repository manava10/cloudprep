import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  Bookmark,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Flame,
  Layers,
  RotateCcw,
  Search,
  Shuffle,
  Sparkles,
  Trash2,
  XCircle,
  Zap,
} from 'lucide-react'
import { AnimatedNumber, ConfettiBurst } from '../../components/InteractiveBits'
import { DifficultyMeter, DocsLink, RichText, ServiceTags } from '../../components/QuestionBits'
import { Badge, Bubble, Button, EmptyState, cx, useToast } from '../../components/ui'
import { useTitle } from '../../hooks/useTitle'
import { BUILTIN_FLASHCARDS, SPRINT_QUESTIONS } from '../../lib/flashcardsData'
import { LETTERS } from '../../lib/format'
import {
  getMasteryMap,
  getSavedQuestions,
  logStudyActivity,
  removeSavedQuestion,
  resetMastery,
  setCardMastery,
} from '../../lib/studyStore'

function savedToCard(item) {
  const answerLines = item.correctAnswers?.length
    ? `Correct answer:\n• ${item.correctAnswers.join('\n• ')}`
    : ''
  const back = [answerLines, item.explanation].filter(Boolean).join('\n\n') || 'Review the question in your score report.'
  return {
    id: item.id,
    domain: item.domain || 'General',
    difficulty: item.difficulty,
    services: item.services || [],
    front: item.text,
    back,
    referenceUrl: item.referenceUrl,
    isMistake: Boolean(item.mistake),
    isBookmarked: Boolean(item.bookmarked),
    source: item.bookmarked ? 'bookmark' : 'mistake',
  }
}

export default function StudyStudio() {
  useTitle('Study Studio')
  const [params, setParams] = useSearchParams()
  const toast = useToast()

  const initialTab = params.get('tab') || 'flashcards'
  const [tab, setTab] = useState(['flashcards', 'sprint', 'bank'].includes(initialTab) ? initialTab : 'flashcards')
  const [saved, setSaved] = useState(() => getSavedQuestions())
  const [mastery, setMastery] = useState(() => getMasteryMap())

  const changeTab = (next) => {
    setTab(next)
    const p = new URLSearchParams(params)
    p.set('tab', next)
    setParams(p, { replace: true })
  }

  const mistakesCount = saved.filter((s) => s.mistake).length
  const bookmarksCount = saved.filter((s) => s.bookmarked).length

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-pen">
            <Sparkles className="size-3.5" aria-hidden /> Interactive Study Studio
          </div>
          <h1 className="mt-1 text-3xl font-bold wide">Flashcards, Sprints & Mistake Bank</h1>
          <p className="mt-1 max-w-2xl text-ink-soft">
            Reinforce core AWS concepts with 3D flip cards, test your reflexes in a 5-question sprint, or drill questions you
            missed and bookmarked from mock tests.
          </p>
        </div>
      </header>

      {/* Studio mode tabs */}
      <div className="flex flex-wrap gap-2 border-b border-rule pb-3" role="tablist" aria-label="Study Studio modes">
        {[
          ['flashcards', '3D Flashcards', Layers, BUILTIN_FLASHCARDS.length + saved.length],
          ['sprint', 'Rapid-Fire Sprint', Zap, '5 Qs'],
          ['bank', 'Saved & Mistakes', Bookmark, saved.length],
        ].map(([id, label, Icon, count]) => {
          const active = tab === id
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => changeTab(id)}
              className={cx(
                'inline-flex items-center gap-2 rounded-[8px] border px-4 py-2 text-sm font-semibold transition-all',
                active
                  ? 'border-pen bg-pen text-white shadow-xs'
                  : 'border-rule-strong bg-sheet text-ink-soft hover:border-ink-soft hover:text-ink',
              )}
            >
              <Icon className="size-4" aria-hidden />
              {label}
              <span
                className={cx(
                  'rounded-full px-1.5 py-0.5 text-[11px] font-bold tnum',
                  active ? 'bg-white/20 text-white' : 'bg-ink/8 text-ink-soft',
                )}
              >
                {count}
              </span>
            </button>
          )
        })}
      </div>

      {tab === 'flashcards' && (
        <FlashcardDeck
          saved={saved}
          mastery={mastery}
          onMark={(id, status) => setMastery(setCardMastery(id, status))}
          onResetMastery={() => {
            resetMastery()
            setMastery({})
            toast('Flashcard mastery reset.')
          }}
          initialSource={params.get('source') || 'all'}
          initialDomain={params.get('domain') || 'all'}
          mistakesCount={mistakesCount}
          bookmarksCount={bookmarksCount}
        />
      )}

      {tab === 'sprint' && <RapidFireSprint />}

      {tab === 'bank' && (
        <SavedBank
          saved={saved}
          onDelete={(id) => {
            setSaved(removeSavedQuestion(id))
            toast('Removed from your study bank.')
          }}
          onDrill={(source) => {
            const p = new URLSearchParams()
            p.set('tab', 'flashcards')
            p.set('source', source)
            setParams(p, { replace: true })
            setTab('flashcards')
          }}
        />
      )}
    </div>
  )
}

/* ---------------------------------------------------------------- 3D Flip Flashcards */

function FlashcardDeck({ saved, mastery, onMark, onResetMastery, initialSource, initialDomain, mistakesCount, bookmarksCount }) {
  const [source, setSource] = useState(initialSource)
  const [domain, setDomain] = useState(initialDomain)
  const [orderSeed, setOrderSeed] = useState(0)
  const [index, setIndex] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [celebrate, setCelebrate] = useState(false)

  const allCards = useMemo(() => {
    const builtin = BUILTIN_FLASHCARDS.map((c) => ({ ...c, source: 'builtin' }))
    const custom = saved.map(savedToCard)
    return [...custom, ...builtin]
  }, [saved])

  const domains = useMemo(() => [...new Set(allCards.map((c) => c.domain))], [allCards])

  const deck = useMemo(() => {
    let list = allCards.filter((c) => {
      if (source === 'builtin' && c.source !== 'builtin') return false
      if (source === 'mistakes' && !c.isMistake) return false
      if (source === 'bookmarks' && !c.isBookmarked) return false
      if (domain !== 'all' && c.domain.toLowerCase() !== domain.toLowerCase()) return false
      return true
    })
    if (orderSeed > 0) {
      list = [...list].sort((a, b) => hashSort(a.id, orderSeed) - hashSort(b.id, orderSeed))
    }
    return list
  }, [allCards, source, domain, orderSeed])

  const safeIndex = deck.length ? Math.min(index, deck.length - 1) : 0
  const card = deck[safeIndex]
  const masteredInDeck = deck.filter((c) => mastery[c.id]?.status === 'mastered').length
  const masteryPct = deck.length ? Math.round((masteredInDeck / deck.length) * 100) : 0

  const step = useCallback(
    (delta) => {
      if (!deck.length) return
      setFlipped(false)
      setIndex((i) => (i + delta + deck.length) % deck.length)
    },
    [deck.length],
  )

  const mark = useCallback(
    (status) => {
      if (!card) return
      const willFinishDeck =
        status === 'mastered' &&
        mastery[card.id]?.status !== 'mastered' &&
        masteredInDeck + 1 === deck.length
      onMark(card.id, status)
      if (willFinishDeck) {
        setCelebrate(true)
        setTimeout(() => setCelebrate(false), 2000)
      }
      step(1)
    },
    [card, mastery, masteredInDeck, deck.length, onMark, step],
  )

  useEffect(() => {
    const onKey = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return
      if (document.querySelector('[role="dialog"]')) return
      if (e.code === 'Space') {
        e.preventDefault()
        setFlipped((f) => !f)
      } else if (e.key === 'ArrowRight') {
        e.preventDefault()
        step(1)
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault()
        step(-1)
      } else if (e.key === '1' && flipped) {
        mark('learning')
      } else if (e.key === '2' && flipped) {
        mark('mastered')
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [step, mark, flipped])

  return (
    <div className="space-y-5">
      <ConfettiBurst active={celebrate} />

      {/* Deck controls */}
      <div className="flex flex-wrap items-center gap-2">
        {[
          ['all', `All (${allCards.length})`],
          ['builtin', `AWS Core (${BUILTIN_FLASHCARDS.length})`],
          ['mistakes', `My Mistakes (${mistakesCount})`],
          ['bookmarks', `Bookmarked (${bookmarksCount})`],
        ].map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => {
              setSource(k)
              setIndex(0)
              setFlipped(false)
            }}
            className={cx(
              'rounded-full border px-3 py-1 text-xs font-semibold transition-colors',
              source === k ? 'border-ink bg-ink text-paper' : 'border-rule-strong bg-sheet text-ink-soft hover:text-ink',
            )}
          >
            {label}
          </button>
        ))}

        <select
          className="field ml-auto w-auto py-1.5 text-xs font-semibold"
          aria-label="Filter flashcards by domain"
          value={domain}
          onChange={(e) => {
            setDomain(e.target.value)
            setIndex(0)
            setFlipped(false)
          }}
        >
          <option value="all">All domains</option>
          {domains.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>

        <Button
          size="sm"
          variant="secondary"
          onClick={() => {
            setOrderSeed((s) => s + 1)
            setIndex(0)
            setFlipped(false)
          }}
        >
          <Shuffle className="size-3.5" /> Shuffle
        </Button>
      </div>

      {/* Mastery progress bar */}
      {deck.length > 0 && (
        <div className="panel px-5 py-3.5">
          <div className="flex items-center justify-between text-xs font-semibold">
            <span className="text-ink-soft">
              Deck mastery: <strong className="text-ink tnum">{masteredInDeck}</strong> of{' '}
              <strong className="text-ink tnum">{deck.length}</strong> mastered
            </span>
            <div className="flex items-center gap-3">
              <span className="font-bold text-pass tnum">{masteryPct}%</span>
              {masteredInDeck > 0 && (
                <button type="button" onClick={onResetMastery} className="text-muted hover:text-ink hover:underline">
                  Reset
                </button>
              )}
            </div>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-rule">
            <div className="h-full rounded-full bg-pass transition-[width] duration-300" style={{ width: `${masteryPct}%` }} />
          </div>
        </div>
      )}

      {deck.length === 0 ? (
        <EmptyState
          title="No cards in this filter"
          action={
            <Button
              variant="secondary"
              onClick={() => {
                setSource('all')
                setDomain('all')
              }}
            >
              Show all flashcards
            </Button>
          }
        >
          {source === 'mistakes'
            ? 'Missed questions from any score report you open are automatically collected here.'
            : source === 'bookmarks'
              ? 'Click the bookmark icon on any question in Practice mode or Results to save it here.'
              : 'Try selecting another domain.'}
        </EmptyState>
      ) : (
        <>
          {/* 3D Flip Card */}
          <div className="flip-scene mx-auto max-w-3xl">
            <div
              role="button"
              tabIndex={0}
              aria-label={flipped ? 'Flashcard answer side. Press Space or click to flip back.' : 'Flashcard question side. Press Space or click to reveal answer.'}
              onClick={() => setFlipped((f) => !f)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  setFlipped((f) => !f)
                }
              }}
              className={cx('flip-card min-h-[340px] cursor-pointer select-none outline-none', flipped && 'is-flipped')}
            >
              {/* Front */}
              <div className="flip-face panel absolute inset-0 flex flex-col justify-between overflow-hidden px-6 py-6 sm:px-9 sm:py-8">
                <span aria-hidden className="timing-marks absolute inset-y-0 left-0 w-2" />
                <div className="flex flex-wrap items-center gap-2 pl-2">
                  <span className="text-xs font-bold text-muted tnum">
                    Card {safeIndex + 1} / {deck.length}
                  </span>
                  <Badge>{card.domain}</Badge>
                  {card.isMistake && <Badge tone="fail">From Mistakes</Badge>}
                  {card.isBookmarked && <Badge tone="pen">Bookmarked</Badge>}
                  {mastery[card.id]?.status === 'mastered' && <Badge tone="pass">Mastered</Badge>}
                  <DifficultyMeter value={card.difficulty} className="ml-auto" />
                </div>

                <div className="my-auto py-6 pl-2">
                  <RichText text={card.front} className="text-xl font-bold leading-snug text-ink sm:text-2xl" />
                </div>

                <div className="flex items-center justify-between border-t border-rule pl-2 pt-3 text-xs text-muted">
                  <span>Click card or press Space to reveal answer</span>
                  <span className="font-semibold text-pen">Flip card →</span>
                </div>
              </div>

              {/* Back */}
              <div className="flip-face flip-back panel absolute inset-0 flex flex-col justify-between overflow-y-auto border-pen/50 px-6 py-6 sm:px-9 sm:py-8">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Badge tone="pass">Answer & Explanation</Badge>
                  <ServiceTags services={card.services} />
                </div>

                <div className="my-auto py-5">
                  <RichText text={card.back} className="text-base leading-relaxed text-ink" />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-rule pt-3 text-xs">
                  <div onClick={(e) => e.stopPropagation()}>
                    <DocsLink href={card.referenceUrl} />
                  </div>
                  <span className="text-muted">Click card to flip back</span>
                </div>
              </div>
            </div>
          </div>

          {/* Navigation & Mastery actions */}
          <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-3">
            <Button variant="secondary" onClick={() => step(-1)}>
              <ChevronLeft className="size-4" /> Prev
            </Button>

            <div className="flex flex-wrap items-center gap-2">
              {flipped ? (
                <>
                  <Button variant="secondary" onClick={() => mark('learning')}>
                    <RotateCcw className="size-4 text-omr" /> Still learning (1)
                  </Button>
                  <Button onClick={() => mark('mastered')}>
                    <Check className="size-4" /> Got it! (2)
                  </Button>
                </>
              ) : (
                <Button variant="secondary" onClick={() => setFlipped(true)}>
                  Reveal answer (Space)
                </Button>
              )}
            </div>

            <Button variant="secondary" onClick={() => step(1)}>
              Next <ChevronRight className="size-4" />
            </Button>
          </div>
        </>
      )}
    </div>
  )
}

/* ---------------------------------------------------------------- Rapid-Fire Sprint */

function RapidFireSprint() {
  const [seed, setSeed] = useState(1)
  const [idx, setIdx] = useState(0)
  const [picked, setPicked] = useState(null)
  const [score, setScore] = useState(0)
  const [streak, setStreak] = useState(0)
  const [bestStreak, setBestStreak] = useState(0)

  const questions = useMemo(
    () => [...SPRINT_QUESTIONS].sort((a, b) => hashSort(a.id, seed) - hashSort(b.id, seed)).slice(0, 5),
    [seed],
  )

  const done = idx >= questions.length
  const q = questions[idx]

  const restart = () => {
    setSeed((s) => s + 1)
    setIdx(0)
    setPicked(null)
    setScore(0)
    setStreak(0)
    setBestStreak(0)
  }

  if (done) {
    return (
      <div className="panel relative mx-auto max-w-2xl overflow-hidden px-6 py-10 text-center">
        <ConfettiBurst active={score >= 4} />
        <span aria-hidden className="timing-marks absolute inset-y-0 left-0 w-2" />
        <Badge tone={score >= 4 ? 'pass' : 'pen'}>Sprint complete</Badge>
        <p className="display mt-3 text-6xl tnum">
          <AnimatedNumber value={score} />
          <span className="text-3xl text-muted">/5</span>
        </p>
        <p className="mt-2 text-sm text-ink-soft">
          Best streak: <strong className="text-ink tnum">{bestStreak} in a row</strong> · Study activity logged to your dashboard!
        </p>
        <div className="mt-6 flex justify-center gap-2">
          <Button size="lg" onClick={restart}>
            <Zap className="size-4" /> Play another 5-question sprint
          </Button>
        </div>
      </div>
    )
  }

  const choose = (i) => {
    if (picked != null) return
    setPicked(i)
    const ok = q.options[i].correct
    if (ok) {
      setScore((s) => s + 1)
      setStreak((st) => {
        const next = st + 1
        setBestStreak((b) => Math.max(b, next))
        return next
      })
    } else {
      setStreak(0)
    }
    logStudyActivity(1)
  }

  const answered = picked != null
  const isRight = answered && q.options[picked].correct

  return (
    <div className="panel mx-auto max-w-3xl overflow-hidden">
      <div className="flex items-center justify-between border-b border-rule bg-paper/60 px-5 py-3">
        <span className="text-sm font-bold tnum">
          Sprint Question {idx + 1} / {questions.length}
        </span>
        <div className="flex items-center gap-3 text-xs font-bold">
          {streak >= 2 && (
            <span className="pop-in inline-flex items-center gap-1 rounded-full bg-pass-wash px-2.5 py-0.5 text-pass">
              <Flame className="size-3.5 fill-current" /> {streak}x combo
            </span>
          )}
          <span className="text-ink-soft tnum">Score: {score}</span>
        </div>
      </div>

      <div key={q.id} className="swap-in px-5 py-6 sm:px-7">
        <div className="flex items-center gap-2">
          <Badge>{q.domain}</Badge>
          <DifficultyMeter value={q.difficulty} className="ml-auto" />
        </div>
        <RichText text={q.text} className="mt-3.5 text-lg font-medium leading-relaxed" />

        <div className="mt-5 space-y-2">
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
                type="button"
                disabled={answered}
                onClick={() => choose(i)}
                className={cx(
                  'flex w-full items-start gap-3.5 rounded-[7px] border-[1.5px] bg-sheet px-4 py-3 text-left transition-colors disabled:cursor-default',
                  tone,
                )}
              >
                <Bubble label={LETTERS[i]} state={state} />
                <span className="min-w-0 pt-1 leading-snug">{o.text}</span>
              </button>
            )
          })}
        </div>

        {answered && (
          <div className={cx('pop-in mt-5 rounded-[8px] border-l-4 px-4 py-3 text-sm', isRight ? 'border-pass bg-pass-wash' : 'border-omr bg-omr-wash')}>
            <div className={cx('flex items-center gap-1.5 font-bold', isRight ? 'text-pass' : 'text-omr')}>
              {isRight ? <CheckCircle2 className="size-4" /> : <XCircle className="size-4" />}
              {isRight ? 'Spot on!' : 'Good to review'}
            </div>
            <p className="mt-1 text-ink">{q.explanation}</p>
          </div>
        )}

        <div className="mt-5 flex justify-end">
          <Button disabled={!answered} onClick={() => (setIdx((n) => n + 1), setPicked(null))}>
            {idx === questions.length - 1 ? 'Finish sprint' : 'Next question'}
          </Button>
        </div>
      </div>
    </div>
  )
}

/* ---------------------------------------------------------------- Saved & Mistakes Bank */

function SavedBank({ saved, onDelete, onDrill }) {
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('all')

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    return saved.filter((item) => {
      if (filter === 'mistakes' && !item.mistake) return false
      if (filter === 'bookmarks' && !item.bookmarked) return false
      if (q && !item.text.toLowerCase().includes(q) && !(item.domain || '').toLowerCase().includes(q)) return false
      return true
    })
  }, [saved, query, filter])

  if (saved.length === 0) {
    return (
      <EmptyState title="No saved or missed questions yet" action={<Button to="/tests">Take a mock test</Button>}>
        Bookmark tricky questions during Practice mode or Score Reports—and any missed questions are automatically saved here so
        you can turn them into flashcards.
      </EmptyState>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-52 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <input
            className="field pl-9"
            placeholder="Search saved & missed questions"
            aria-label="Search saved questions"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        {[
          ['all', 'All'],
          ['mistakes', 'Mistakes'],
          ['bookmarks', 'Bookmarked'],
        ].map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => setFilter(k)}
            className={cx(
              'rounded-full border px-3 py-1.5 text-xs font-semibold',
              filter === k ? 'border-ink bg-ink text-paper' : 'border-rule-strong bg-sheet text-ink-soft hover:text-ink',
            )}
          >
            {label}
          </button>
        ))}
        <Button size="sm" onClick={() => onDrill(filter === 'all' ? 'mistakes' : filter)}>
          <Layers className="size-3.5" /> Drill as flashcards
        </Button>
      </div>

      {shown.length === 0 ? (
        <p className="panel px-5 py-8 text-center text-ink-soft">No questions match this filter.</p>
      ) : (
        <ul className="space-y-3">
          {shown.map((item) => (
            <li key={item.id} className="panel px-5 py-4">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <Badge>{item.domain}</Badge>
                {item.mistake && <Badge tone="fail">Missed</Badge>}
                {item.bookmarked && <Badge tone="pen">Bookmarked</Badge>}
                <DifficultyMeter value={item.difficulty} />
                <button
                  type="button"
                  onClick={() => onDelete(item.id)}
                  className="ml-auto inline-flex items-center gap-1 rounded px-2 py-1 text-muted hover:bg-omr-wash hover:text-omr"
                  aria-label="Remove saved question"
                >
                  <Trash2 className="size-3.5" /> Remove
                </button>
              </div>
              <RichText text={item.text} className="mt-2.5 text-[15px] font-medium" />
              {item.correctAnswers?.length > 0 && (
                <div className="mt-3 rounded-[6px] border-l-4 border-pass bg-pass-wash px-3.5 py-2 text-sm">
                  <div className="font-bold text-pass">Correct answer</div>
                  <ul className="mt-0.5 list-disc pl-4 text-ink">
                    {item.correctAnswers.map((ans) => (
                      <li key={ans}>{ans}</li>
                    ))}
                  </ul>
                </div>
              )}
              {item.explanation && <RichText text={item.explanation} className="mt-2.5 text-sm text-ink-soft" />}
              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 empty:hidden">
                <ServiceTags services={item.services} />
                <DocsLink href={item.referenceUrl} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function hashSort(str, seed) {
  let h = seed * 2654435761
  for (let i = 0; i < str.length; i++) {
    h = (Math.imul(h ^ str.charCodeAt(i), 16777619) >>> 0)
  }
  return h
}
