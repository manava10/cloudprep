import { useState } from 'react'
import { Check, Eye, EyeOff, KeyRound, Mail, ShieldCheck, UserRound } from 'lucide-react'
import { authApi } from '../../api/endpoints'
import { useAuth } from '../../auth/AuthContext'
import { Badge, Button, Field, FormError, cx, useToast } from '../../components/ui'
import { formatDate } from '../../lib/format'

const RULES = [
  { test: (p) => p.length >= 8, label: 'At least 8 characters' },
  { test: (p) => /[A-Za-z]/.test(p), label: 'A letter' },
  { test: (p) => /\d/.test(p), label: 'A number' },
]

export default function Profile() {
  const { user, setUser } = useAuth()
  const toast = useToast()

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-3xl font-bold wide">Profile</h1>
        <p className="mt-1 text-ink-soft">Your account details and password.</p>
      </div>

      <AccountSection user={user} setUser={setUser} toast={toast} />
      <PasswordSection toast={toast} />
      <ResetLinkSection email={user.email} toast={toast} />
    </div>
  )
}

function Section({ icon: Icon, title, description, children }) {
  return (
    <section className="panel grid gap-6 px-6 py-6 md:grid-cols-[220px_1fr]">
      <div>
        <div className="flex items-center gap-2">
          <Icon className="size-[18px] text-pen" aria-hidden />
          <h2 className="font-bold">{title}</h2>
        </div>
        {description && <p className="mt-1.5 text-sm text-ink-soft">{description}</p>}
      </div>
      <div>{children}</div>
    </section>
  )
}

function AccountSection({ user, setUser, toast }) {
  const [name, setName] = useState(user.fullName)
  const [saving, setSaving] = useState(false)
  const changed = name.trim() && name.trim() !== user.fullName

  const save = async (e) => {
    e.preventDefault()
    setSaving(true)
    try {
      setUser(await authApi.updateProfile(name.trim()))
      toast('Name saved.')
    } catch (err) {
      toast(err.message, 'error')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Section icon={UserRound} title="Account" description="Your name appears on your dashboard and score reports.">
      <form onSubmit={save} className="space-y-4">
        <Field label="Full name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
        <div>
          <div className="mb-1.5 text-sm font-semibold">Email</div>
          <div className="flex flex-wrap items-center gap-2 rounded-[6px] border border-rule bg-paper px-3 py-2.5">
            <span className="min-w-0 flex-1 truncate">{user.email}</span>
            {user.emailVerified && <Badge tone="pass">Verified</Badge>}
            {user.role === 'ADMIN' && <Badge tone="fail">Admin</Badge>}
          </div>
          <p className="mt-1.5 text-sm text-muted">Member since {formatDate(user.createdAt)}. Your email can't be changed.</p>
        </div>
        <Button type="submit" loading={saving} disabled={!changed}>
          Save name
        </Button>
      </form>
    </Section>
  )
}

function PasswordInput({ label, value, onChange, autoComplete, show, onToggle }) {
  return (
    <Field label={label}>
      {(id) => (
        <div className="relative">
          <input
            id={id}
            className="field pr-11"
            type={show ? 'text' : 'password'}
            value={value}
            onChange={onChange}
            autoComplete={autoComplete}
          />
          <button
            type="button"
            onClick={onToggle}
            className="absolute right-1.5 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-[6px] text-muted hover:bg-ink/5 hover:text-ink"
            aria-label={show ? 'Hide passwords' : 'Show passwords'}
          >
            {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        </div>
      )}
    </Field>
  )
}

function PasswordSection({ toast }) {
  const [form, setForm] = useState({ current: '', next: '', confirm: '' })
  const [show, setShow] = useState(false)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  const strongEnough = RULES.every((r) => r.test(form.next))
  const matches = form.next && form.next === form.confirm
  const canSave = form.current && strongEnough && matches

  const save = async (e) => {
    e.preventDefault()
    setError('')
    setSaving(true)
    try {
      await authApi.changePassword(form.current, form.next)
      setForm({ current: '', next: '', confirm: '' })
      toast('Password changed.')
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Section icon={KeyRound} title="Change password" description="Use your current password to set a new one.">
      <form onSubmit={save} className="space-y-4">
        <FormError message={error} />
        <PasswordInput label="Current password" value={form.current} onChange={set('current')} autoComplete="current-password"
          show={show} onToggle={() => setShow((s) => !s)} />
        <PasswordInput label="New password" value={form.next} onChange={set('next')} autoComplete="new-password"
          show={show} onToggle={() => setShow((s) => !s)} />
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm" aria-label="Password requirements">
          {RULES.map((r) => {
            const ok = r.test(form.next)
            return (
              <li key={r.label} className={cx('flex items-center gap-1.5', ok ? 'text-pass' : 'text-muted')}>
                <Check className={cx('size-3.5', !ok && 'opacity-30')} aria-hidden />
                {r.label}
              </li>
            )
          })}
        </ul>
        <div>
          <PasswordInput label="Confirm new password" value={form.confirm} onChange={set('confirm')} autoComplete="new-password"
            show={show} onToggle={() => setShow((s) => !s)} />
          {form.confirm && !matches && <p className="mt-1.5 text-sm text-omr">The two new passwords don't match.</p>}
        </div>
        <Button type="submit" loading={saving} disabled={!canSave}>
          Change password
        </Button>
      </form>
    </Section>
  )
}

function ResetLinkSection({ email, toast }) {
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState(false)

  const send = async () => {
    setSending(true)
    try {
      await authApi.forgotPassword(email)
      setSent(true)
      toast(`Reset link sent to ${email}.`)
    } catch (err) {
      toast(err.message, 'error')
    } finally {
      setSending(false)
    }
  }

  return (
    <Section icon={ShieldCheck} title="Forgot your password?"
      description="We'll email you a link to set a new password without the current one.">
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="secondary" onClick={send} loading={sending} disabled={sent}>
          <Mail className="size-4" /> {sent ? 'Reset link sent' : 'Email me a reset link'}
        </Button>
        <span className="text-sm text-ink-soft">
          {sent ? 'Check your inbox. The link works for 1 hour.' : `It goes to ${email}.`}
        </span>
      </div>
    </Section>
  )
}
