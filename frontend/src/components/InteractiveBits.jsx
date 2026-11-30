import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ClipboardList,
  History,
  LayoutDashboard,
  Moon,
  Search,
  Shield,
  Sparkles,
  Sun,
  UserRound,
  Zap,
} from 'lucide-react'
import { useAuth } from '../auth/AuthContext'
import { useTheme } from '../theme/ThemeContext'
import { cx, useFocusTrap } from './ui'

/** Smoothly counts up (or down) a numeric value for scores and hero metrics. */
export function AnimatedNumber({ value, duration = 650, className }) {
  const numeric = Number(value)
  const valid = Number.isFinite(numeric)
  const [display, setDisplay] = useState(() => (valid ? numeric : value))
  const prevRef = useRef(valid ? numeric : 0)

  useEffect(() => {
    if (!valid) return
    const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (reduced) {
      prevRef.current = numeric
      return
    }
    const start = prevRef.current
    const diff = numeric - start
    if (diff === 0) return
    let raf = 0
    const t0 = performance.now()
    const step = (now) => {
      const p = Math.min(1, (now - t0) / duration)
      const eased = 1 - Math.pow(1 - p, 3)
      setDisplay(Math.round(start + diff * eased))
      if (p < 1) raf = requestAnimationFrame(step)
      else prevRef.current = numeric
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [numeric, valid, duration])

  return <span className={cx('tnum', className)}>{valid ? display : value}</span>
}

const CONFETTI_COLORS = ['#2b47d8', '#cc2e64', '#13805a', '#f59e0b', '#6e88ff', '#38c996']

/** Lightweight, zero-dependency celebratory burst triggered when `trigger` increments or becomes true. */
export function ConfettiBurst({ active }) {
  const pieces = useMemo(() => {
    if (!active) return []
    return Array.from({ length: 34 }, (_, i) => {
      const angle = (i / 34) * Math.PI * 2 + (i % 3) * 0.14
      const dist = 90 + ((i * 37) % 170)
      return {
        id: i,
        left: `${18 + ((i * 23) % 64)}%`,
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        dx: `${Math.round(Math.cos(angle) * dist)}px`,
        dy: `${Math.round(Math.sin(angle) * dist * 0.55 + 160 + (i % 5) * 28)}px`,
        rot: `${(i % 2 === 0 ? 1 : -1) * (180 + (i * 47) % 360)}deg`,
        dur: `${850 + (i % 6) * 140}ms`,
        round: i % 3 === 0,
      }
    })
  }, [active])

  if (!active) return null
  return (
    <div aria-hidden className="no-print pointer-events-none fixed inset-x-0 top-14 z-[70] h-0 overflow-visible">
      {pieces.map((p) => (
        <span
          key={p.id}
          className={cx('confetti-piece absolute top-0', p.round ? 'size-2.5 rounded-full' : 'h-2.5 w-1.5 rounded-[1px]')}
          style={{
            left: p.left,
            backgroundColor: p.color,
            '--dx': p.dx,
            '--dy': p.dy,
            '--rot': p.rot,
            '--dur': p.dur,
          }}
        />
      ))}
    </div>
  )
}

/** Global Cmd+K / Ctrl+K quick launcher for pages, Study Studio modes, and theme switching. */
export function CommandPalette({ open, onClose }) {
  const navigate = useNavigate()
  const { isAdmin } = useAuth()
  const { resolved, setPreference } = useTheme()
  const [query, setQuery] = useState('')
  const [activeIdx, setActiveIdx] = useState(0)
  const panelRef = useRef(null)
  const inputRef = useRef(null)

  useFocusTrap(open, panelRef, onClose)

  useEffect(() => {
    if (open) {
      requestAnimationFrame(() => inputRef.current?.focus())
    }
  }, [open])

  const items = useMemo(() => {
    const base = [
      { id: 'dash', label: 'Dashboard', hint: 'Readiness, streak & score trend', icon: LayoutDashboard, run: () => navigate('/dashboard') },
      { id: 'tests', label: 'Browse mock tests', hint: 'Full-length timed & practice exams', icon: ClipboardList, run: () => navigate('/tests') },
      { id: 'study', label: 'Study Studio — 3D Flashcards', hint: 'Flip cards & spaced repetition', icon: Sparkles, run: () => navigate('/study') },
      { id: 'sprint', label: 'Study Studio — Rapid-Fire Sprint', hint: '5-question timed speed quiz', icon: Zap, run: () => navigate('/study?tab=sprint') },
      { id: 'mistakes', label: 'Review Mistakes & Bookmarks', hint: 'Drill saved & missed questions', icon: Sparkles, run: () => navigate('/study?tab=bank') },
      { id: 'history', label: 'My attempts & reports', hint: 'Past scores & in-progress tests', icon: History, run: () => navigate('/history') },
      { id: 'profile', label: 'Profile & password', hint: 'Account settings & appearance', icon: UserRound, run: () => navigate('/profile') },
      {
        id: 'theme',
        label: resolved === 'dark' ? 'Switch to Light theme' : 'Switch to Dark study theme',
        hint: 'Toggle OMR paper / night-study look',
        icon: resolved === 'dark' ? Sun : Moon,
        run: () => setPreference(resolved === 'dark' ? 'light' : 'dark'),
      },
    ]
    if (isAdmin) {
      base.push({ id: 'admin', label: 'Admin portal', hint: 'Manage certifications, tests & users', icon: Shield, run: () => navigate('/admin') })
    }
    const q = query.trim().toLowerCase()
    return q ? base.filter((i) => i.label.toLowerCase().includes(q) || i.hint.toLowerCase().includes(q)) : base
  }, [query, isAdmin, resolved, navigate, setPreference])

  if (!open) return null

  const clampedIdx = Math.min(activeIdx, Math.max(0, items.length - 1))

  const choose = (item) => {
    onClose()
    setQuery('')
    setActiveIdx(0)
    item.run()
  }

  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActiveIdx((i) => (items.length ? (i + 1) % items.length : 0))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActiveIdx((i) => (items.length ? (i - 1 + items.length) % items.length : 0))
    } else if (e.key === 'Enter' && items[clampedIdx]) {
      e.preventDefault()
      choose(items[clampedIdx])
    }
  }

  return (
    <div className="no-print fixed inset-0 z-[75] flex items-start justify-center bg-[#0f1324]/55 px-4 pt-[12vh] backdrop-blur-[2px]">
      <div className="absolute inset-0" onClick={onClose} aria-hidden />
      <div
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label="Quick command palette"
        onKeyDown={onKeyDown}
        className="panel relative w-full max-w-lg overflow-hidden shadow-2xl outline-none"
      >
        <div className="flex items-center gap-3 border-b border-rule px-4 py-3">
          <Search className="size-4 text-muted" aria-hidden />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setActiveIdx(0)
            }}
            placeholder="Jump to a page, flashcard deck, or action..."
            aria-label="Search commands"
            className="min-w-0 flex-1 bg-transparent text-[15px] text-ink outline-none placeholder:text-muted"
          />
          <kbd className="rounded border border-rule-strong bg-paper px-1.5 py-0.5 font-mono text-[11px] font-semibold text-muted">
            ESC
          </kbd>
        </div>

        <ul className="max-h-80 overflow-y-auto p-1.5" role="listbox">
          {items.length === 0 ? (
            <li className="px-4 py-8 text-center text-sm text-muted">No matching actions.</li>
          ) : (
            items.map((item, i) => {
              const Icon = item.icon
              const active = i === clampedIdx
              return (
                <li key={item.id} role="option" aria-selected={active}>
                  <button
                    type="button"
                    onMouseEnter={() => setActiveIdx(i)}
                    onClick={() => choose(item)}
                    className={cx(
                      'flex w-full items-center gap-3 rounded-[7px] px-3 py-2.5 text-left transition-colors',
                      active ? 'bg-pen-wash text-pen-dark' : 'text-ink hover:bg-paper',
                    )}
                  >
                    <Icon className={cx('size-4 shrink-0', active ? 'text-pen' : 'text-muted')} aria-hidden />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-semibold">{item.label}</div>
                      <div className="truncate text-xs text-muted">{item.hint}</div>
                    </div>
                  </button>
                </li>
              )
            })
          )}
        </ul>

        <div className="flex items-center justify-between border-t border-rule bg-paper/60 px-4 py-2 text-[11px] text-muted">
          <span>↑↓ navigate · Enter open</span>
          <span>⌘K / Ctrl+K anytime</span>
        </div>
      </div>
    </div>
  )
}
