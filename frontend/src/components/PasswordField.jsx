import { useState } from 'react'
import { Check, Eye, EyeOff } from 'lucide-react'
import { Field, cx } from './ui'

export const PASSWORD_RULES = [
  { test: (p) => p.length >= 8, label: 'At least 8 characters' },
  { test: (p) => /[A-Za-z]/.test(p), label: 'A letter' },
  { test: (p) => /\d/.test(p), label: 'A number' },
]

export function isStrongPassword(password) {
  return password.length <= 72 && PASSWORD_RULES.every((r) => r.test(password))
}

/** Password field with a built-in visibility toggle (supports controlled or uncontrolled visibility). */
export function PasswordInput({
  label,
  hint,
  error,
  value,
  onChange,
  autoComplete,
  show: controlledShow,
  onToggle,
  placeholder,
  className,
  required,
}) {
  const [localShow, setLocalShow] = useState(false)
  const isControlled = controlledShow !== undefined
  const show = isControlled ? controlledShow : localShow
  const toggle = isControlled ? onToggle : () => setLocalShow((s) => !s)

  return (
    <Field label={label} hint={hint} error={error} className={className}>
      {(id) => (
        <div className="relative">
          <input
            id={id}
            className="field pr-11"
            type={show ? 'text' : 'password'}
            value={value}
            onChange={onChange}
            autoComplete={autoComplete}
            placeholder={placeholder}
            required={required}
            aria-invalid={error ? 'true' : undefined}
            aria-describedby={error || hint ? `${id}-msg` : undefined}
          />
          <button
            type="button"
            onClick={toggle}
            className="absolute right-1.5 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-[6px] text-muted hover:bg-ink/5 hover:text-ink"
            aria-label={show ? `Hide ${label?.toLowerCase() || 'password'}` : `Show ${label?.toLowerCase() || 'password'}`}
            aria-pressed={show}
          >
            {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        </div>
      )}
    </Field>
  )
}

/** Live visual checklist of password strength requirements. */
export function PasswordRules({ password, className }) {
  return (
    <ul className={cx('flex flex-wrap gap-x-4 gap-y-1 text-sm', className)} aria-label="Password requirements">
      {PASSWORD_RULES.map((r) => {
        const ok = r.test(password || '')
        return (
          <li key={r.label} className={cx('flex items-center gap-1.5 transition-colors', ok ? 'text-pass' : 'text-muted')}>
            <Check className={cx('size-3.5', !ok && 'opacity-35')} aria-hidden />
            {r.label}
          </li>
        )
      })}
    </ul>
  )
}
