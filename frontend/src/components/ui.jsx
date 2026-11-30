import { useId } from 'react'
import { Link } from 'react-router-dom'
import { CircleAlert, Loader2 } from 'lucide-react'
import { Modal } from './Modal'

export { Modal, useFocusTrap } from './Modal'
export { ToastProvider, useToast } from './Toast'
export { clearCache, invalidateCache, primeCache, takeCached, useLoad } from '../lib/cache'

export function cx(...parts) {
  return parts.filter(Boolean).join(' ')
}

/* ---------------------------------------------------------------- brand */

/** CloudPrep mark: a cloud holding a row of answer bubbles with "B" marked. */
export function LogoMark({ size = 28, light = false, className }) {
  const body = light ? '#ffffff' : 'var(--color-ink)'
  const hole = light ? '#1a2151' : 'var(--color-sheet)'
  const mark = light ? '#6e88ff' : '#8ea0ff'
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

export function Logo({ to = '/', light = false, size = 30, onClick }) {
  return (
    <Link
      to={to}
      onClick={onClick}
      aria-label="CloudPrep home"
      className={cx('inline-flex items-center gap-2 text-[19px] font-extrabold tracking-[-0.02em]', light ? 'text-white' : 'text-ink')}
      style={{ fontStretch: '118%' }}
    >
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
  neutral: 'bg-ink/8 text-ink-soft',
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
    filled: 'border-ink bg-ink text-paper',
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

export function ConfirmModal({ open, title, children, confirmLabel, danger = false, loading, onConfirm, onClose }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={loading}>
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
