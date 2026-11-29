import { createContext, useCallback, useContext, useEffect, useId, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { CircleCheck, CircleAlert, Loader2, X } from 'lucide-react'

export function cx(...parts) {
  return parts.filter(Boolean).join(' ')
}

/* ---------------------------------------------------------------- brand */

/** CloudPrep mark: a cloud holding a row of answer bubbles with "B" marked. */
export function LogoMark({ size = 28, light = false, className }) {
  const body = light ? '#ffffff' : 'var(--color-ink)'
  const hole = light ? 'var(--color-ink)' : '#ffffff'
  const mark = light ? 'var(--color-pen)' : '#8ea0ff'
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden className={className}>
      <g fill={body}>
        <circle cx="9.6" cy="17.2" r="5.6" />
        <circle cx="17.6" cy="12.4" r="7.6" />
        <circle cx="25" cy="16.6" r="4.8" />
        <rect x="2.6" y="15.4" width="27.2" height="11.6" rx="5.8" />
      </g>
      <g stroke={hole} strokeWidth="1.3" fill="none">
        <circle cx="8.9" cy="21" r="1.8" />
        <circle cx="18.7" cy="21" r="1.8" />
        <circle cx="23.6" cy="21" r="1.8" />
      </g>
      <circle cx="13.8" cy="21" r="2.1" fill={mark} />
    </svg>
  )
}

export function Logo({ to = '/', light = false, size = 30 }) {
  return (
    <Link to={to} aria-label="CloudPrep home"
      className={cx('inline-flex items-center gap-2 text-[19px] font-extrabold tracking-[-0.02em]', light ? 'text-white' : 'text-ink')}
      style={{ fontStretch: '118%' }}>
      <LogoMark size={size} light={light} />
      CloudPrep
    </Link>
  )
}

/* ---------------------------------------------------------------- buttons */

const variants = {
  primary: 'bg-pen text-white hover:bg-pen-dark disabled:bg-pen/50',
  secondary: 'bg-sheet text-ink border border-rule-strong hover:border-ink-soft disabled:text-muted',
  ghost: 'text-ink-soft hover:text-ink hover:bg-ink/5 disabled:text-muted',
  danger: 'bg-omr text-white hover:bg-omr/90 disabled:bg-omr/50',
  dangerGhost: 'text-omr hover:bg-omr-wash disabled:opacity-50',
}
const sizes = {
  sm: 'h-8 px-3 text-sm gap-1.5',
  md: 'h-10 px-4 text-[15px] gap-2',
  lg: 'h-12 px-6 text-base gap-2',
}

export function Button({ variant = 'primary', size = 'md', loading = false, className, children, to, ...props }) {
  const classes = cx(
    'inline-flex items-center justify-center rounded-[6px] font-semibold whitespace-nowrap select-none',
    'transition-[background-color,border-color,color,transform,box-shadow] duration-150 active:translate-y-px active:scale-[0.985]',
    'disabled:cursor-not-allowed',
    variants[variant],
    sizes[size],
    className,
  )
  if (to) {
    return (
      <Link to={to} className={classes} {...props}>
        {children}
      </Link>
    )
  }
  return (
    <button className={classes} disabled={loading || props.disabled} {...props}>
      {loading && <Loader2 className="size-4 animate-spin" aria-hidden />}
      {children}
    </button>
  )
}

/* ---------------------------------------------------------------- form fields */

export function Field({ label, hint, error, as = 'input', className, children, ...props }) {
  const id = useId()
  const Comp = as
  return (
    <div className={className}>
      {label && (
        <label htmlFor={id} className="mb-1.5 block text-sm font-semibold text-ink">
          {label}
        </label>
      )}
      {typeof children === 'function' ? (
        children(id)
      ) : (
        <Comp
          id={id}
          className="field"
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={error || hint ? `${id}-msg` : undefined}
          {...props}
        >
          {children}
        </Comp>
      )}
      {(error || hint) && (
        <p id={`${id}-msg`} className={cx('mt-1.5 text-sm', error ? 'text-omr' : 'text-muted')}>
          {error || hint}
        </p>
      )}
    </div>
  )
}

export function FormError({ message }) {
  if (!message) return null
  return (
    <div role="alert" className="flex gap-2 rounded-[6px] border border-omr/30 bg-omr-wash px-3 py-2.5 text-sm text-omr">
      <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
      <span>{message}</span>
    </div>
  )
}

/* ---------------------------------------------------------------- feedback */

export function Spinner({ className }) {
  return <Loader2 className={cx('animate-spin text-pen', className || 'size-5')} aria-label="Loading" />
}

export function PageSpinner() {
  return (
    <div className="grid min-h-[50vh] place-items-center">
      <Spinner className="size-7" />
    </div>
  )
}

export function EmptyState({ title, children, action }) {
  return (
    <div className="panel px-6 py-12 text-center">
      <div aria-hidden className="mx-auto mb-4 flex justify-center gap-1.5">
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className="size-4 rounded-full border-2 border-rule-strong" />
        ))}
      </div>
      <h3 className="text-lg font-bold">{title}</h3>
      {children && <p className="mx-auto mt-1 max-w-md text-ink-soft">{children}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

export function ErrorState({ error, onRetry }) {
  return (
    <div className="panel px-6 py-10 text-center">
      <h3 className="text-lg font-bold">Couldn't load this page</h3>
      <p className="mt-1 text-ink-soft">{error?.message || 'Something went wrong.'}</p>
      {onRetry && (
        <Button variant="secondary" className="mt-4" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  )
}

const badgeTones = {
  neutral: 'bg-ink/5 text-ink-soft',
  pen: 'bg-pen-wash text-pen-dark',
  pass: 'bg-pass-wash text-pass',
  fail: 'bg-omr-wash text-omr',
}
export function Badge({ tone = 'neutral', children, className }) {
  return (
    <span className={cx('inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold', badgeTones[tone], className)}>
      {children}
    </span>
  )
}

/* ---------------------------------------------------------------- OMR bubble */

/**
 * state: empty | filled | correct | wrong | missed
 *  missed = a correct option the student didn't pick (outlined in green)
 */
export function Bubble({ label, state = 'empty', size = 'md', square = false }) {
  const s = size === 'sm' ? 'size-6 text-[11px]' : 'size-8 text-sm'
  const styles = {
    empty: 'border-ink-soft/60 text-ink-soft bg-sheet',
    filled: 'border-ink bg-ink text-white',
    correct: 'border-pass bg-pass text-white',
    wrong: 'border-omr bg-omr text-white',
    missed: 'border-pass text-pass bg-pass-wash border-dashed',
  }
  return (
    <span
      aria-hidden
      className={cx(
        'grid shrink-0 place-items-center border-[1.5px] font-bold transition-colors',
        square ? 'rounded-[5px]' : 'rounded-full',
        s,
        styles[state],
      )}
    >
      {label}
    </span>
  )
}

/* ---------------------------------------------------------------- modal */

export function Modal({ open, onClose, title, children, footer, wide = false }) {
  const ref = useRef(null)
  useEffect(() => {
    if (!open) return
    const prev = document.activeElement
    const onKey = (e) => e.key === 'Escape' && onClose?.()
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    ref.current?.focus()
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
      prev?.focus?.()
    }
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-ink/40 p-4 sm:items-center">
      <div className="absolute inset-0" onClick={onClose} aria-hidden />
      <div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={cx('panel relative my-8 w-full shadow-xl outline-none', wide ? 'max-w-3xl' : 'max-w-md')}
      >
        <div className="flex items-center justify-between border-b border-rule px-5 py-4">
          <h2 className="text-lg font-bold">{title}</h2>
          <button onClick={onClose} className="rounded p-1 text-muted hover:bg-ink/5 hover:text-ink" aria-label="Close">
            <X className="size-5" />
          </button>
        </div>
        <div className="px-5 py-5">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-rule px-5 py-3.5">{footer}</div>}
      </div>
    </div>
  )
}

export function ConfirmModal({ open, title, children, confirmLabel, danger = false, loading, onConfirm, onClose }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button variant={danger ? 'danger' : 'primary'} loading={loading} onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div className="text-ink-soft">{children}</div>
    </Modal>
  )
}

/* ---------------------------------------------------------------- toasts */

const ToastContext = createContext(() => {})

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])
  const push = useCallback((message, tone = 'success') => {
    const id = Math.random().toString(36).slice(2)
    setToasts((t) => [...t, { id, message, tone }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3800)
  }, [])
  return (
    <ToastContext.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed bottom-4 left-1/2 z-[60] flex w-[min(92vw,420px)] -translate-x-1/2 flex-col gap-2" aria-live="polite">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={cx(
              'toast-in pointer-events-auto flex items-start gap-2.5 rounded-[6px] px-4 py-3 text-sm font-medium text-white shadow-lg',
              t.tone === 'error' ? 'bg-omr' : 'bg-ink',
            )}
          >
            {t.tone === 'error' ? <CircleAlert className="mt-0.5 size-4 shrink-0" /> : <CircleCheck className="mt-0.5 size-4 shrink-0" />}
            {t.message}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  return useContext(ToastContext)
}

/* ---------------------------------------------------------------- data hook */

/*
 * Small in-memory cache so pages you've already seen open instantly.
 * useLoad shows the cached copy straight away and refreshes it in the background
 * ("stale-while-revalidate"), so going back to the dashboard or a report doesn't flash a spinner.
 */
const cache = new Map()

/** Store data under a key, e.g. after submitting a test we already have its result. */
export function primeCache(key, data) {
  cache.set(key, data)
}

/** Drop cached entries whose key starts with any of the prefixes (e.g. after a change). */
export function invalidateCache(...prefixes) {
  for (const k of [...cache.keys()]) {
    if (prefixes.some((p) => k.startsWith(p))) cache.delete(k)
  }
}

/** Read and remove a one-time cached value (e.g. a test session handed from one page to the next). */
export function takeCached(key) {
  const v = cache.get(key)
  // Removed shortly after, not immediately: React's dev mode runs effects twice in a row.
  if (v !== undefined) setTimeout(() => cache.delete(key), 1000)
  return v
}

export function clearCache() {
  cache.clear()
}

/**
 * const { data, error, loading, reload, setData } = useLoad(() => api.x(), [deps], 'cache-key')
 * Without a key it behaves like a plain loader. Pass { revalidate: false } for data that never
 * changes once cached (e.g. a submitted test's report), so it isn't fetched again.
 */
export function useLoad(fn, deps = [], key, { revalidate = true } = {}) {
  const initial = key && cache.has(key) ? cache.get(key) : null
  const [state, setState] = useState({ data: initial, error: null, loading: initial == null })
  const [tick, setTick] = useState(0)
  const depsKey = JSON.stringify(deps)
  const lastKey = useRef(depsKey)
  useEffect(() => {
    let alive = true
    const sameDeps = lastKey.current === depsKey
    lastKey.current = depsKey
    const cached = key && cache.has(key) ? cache.get(key) : null
    setState((s) => {
      if (cached != null) return { data: cached, loading: false, error: null }
      // A reload() keeps showing the current data; new deps without cache show the skeleton.
      return sameDeps && s.data != null ? { ...s, error: null } : { data: null, loading: true, error: null }
    })
    if (cached != null && !revalidate && tick === 0) return () => {}
    fn()
      .then((data) => {
        if (key) cache.set(key, data)
        if (alive) setState({ data, error: null, loading: false })
      })
      .catch((error) => {
        if (!alive) return
        // Keep showing cached data if a background refresh fails.
        setState((s) => (s.data != null ? { ...s, loading: false } : { data: null, error, loading: false }))
      })
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [depsKey, tick, key])
  const reload = useCallback(() => setTick((t) => t + 1), [])
  const setData = useCallback(
    (updater) =>
      setState((s) => {
        const data = typeof updater === 'function' ? updater(s.data) : updater
        if (key) cache.set(key, data)
        return { ...s, data }
      }),
    [key],
  )
  return { ...state, reload, setData }
}

/* ---------------------------------------------------------------- skeletons */

export function Skeleton({ className = '' }) {
  return <div aria-hidden className={cx('skeleton rounded-[6px]', className)} />
}

/** Placeholder page shown on the first load of a page (instead of a spinner). */
export function PageSkeleton({ variant = 'list' }) {
  return (
    <div className="space-y-6" role="status" aria-label="Loading">
      <div className="space-y-2">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-4 w-96 max-w-full" />
      </div>
      {variant === 'dashboard' ? (
        <>
          <div className="grid gap-4 lg:grid-cols-12">
            <Skeleton className="h-64 lg:col-span-5" />
            <div className="grid grid-cols-2 gap-4 lg:col-span-7">
              <Skeleton className="h-30" />
              <Skeleton className="h-30" />
              <Skeleton className="h-30" />
              <Skeleton className="h-30" />
            </div>
          </div>
          <div className="grid gap-4 lg:grid-cols-12">
            <Skeleton className="h-72 lg:col-span-8" />
            <Skeleton className="h-72 lg:col-span-4" />
          </div>
        </>
      ) : variant === 'report' ? (
        <>
          <Skeleton className="h-56" />
          <Skeleton className="h-48" />
          <Skeleton className="h-40" />
        </>
      ) : (
        <>
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
        </>
      )}
    </div>
  )
}
