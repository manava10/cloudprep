import { useState } from 'react'
import { KeyRound, Mail, Monitor, Moon, Palette, ShieldCheck, Sun, UserRound } from 'lucide-react'
import { authApi } from '../../api/endpoints'
import { useAuth } from '../../auth/AuthContext'
import { PasswordInput, PasswordRules, isStrongPassword } from '../../components/PasswordField'
import { Badge, Button, Field, FormError, cx, useToast } from '../../components/ui'
import { useTitle } from '../../hooks/useTitle'
import { formatDate } from '../../lib/format'
import { useTheme } from '../../theme/ThemeContext'

export default function Profile() {
  useTitle('Profile')
  const { user, setUser } = useAuth()
  const toast = useToast()

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-3xl font-bold wide">Profile</h1>
        <p className="mt-1 text-ink-soft">Your account details, theme preference and password.</p>
      </div>

      <AccountSection user={user} setUser={setUser} toast={toast} />
      <AppearanceSection />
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

function AppearanceSection() {
  const { preference, setPreference } = useTheme()
  const options = [
    { id: 'light', label: 'Light', icon: Sun },
    { id: 'dark', label: 'Dark', icon: Moon },
    { id: 'system', label: 'System', icon: Monitor },
  ]
  return (
    <Section icon={Palette} title="Appearance" description="Pick a light paper look or a low-glare dark study theme.">
      <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Theme preference">
        {options.map(({ id, label, icon: Icon }) => {
          const active = preference === id
          return (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => setPreference(id)}
              className={cx(
                'flex items-center justify-center gap-2 rounded-[6px] border px-3 py-2.5 text-sm font-semibold transition-colors',
                active ? 'border-pen bg-pen-wash text-pen-dark' : 'border-rule-strong bg-sheet text-ink-soft hover:border-ink-soft hover:text-ink',
              )}
            >
              <Icon className="size-4" aria-hidden />
              {label}
            </button>
          )
        })}
      </div>
    </Section>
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

function PasswordSection({ toast }) {
  const [form, setForm] = useState({ current: '', next: '', confirm: '' })
  const [show, setShow] = useState(false)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  const strongEnough = isStrongPassword(form.next)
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
        <PasswordInput
          label="Current password"
          value={form.current}
          onChange={set('current')}
          autoComplete="current-password"
          show={show}
          onToggle={() => setShow((s) => !s)}
        />
        <PasswordInput
          label="New password"
          value={form.next}
          onChange={set('next')}
          autoComplete="new-password"
          show={show}
          onToggle={() => setShow((s) => !s)}
        />
        <PasswordRules password={form.next} />
        <PasswordInput
          label="Confirm new password"
          value={form.confirm}
          onChange={set('confirm')}
          autoComplete="new-password"
          show={show}
          onToggle={() => setShow((s) => !s)}
          error={form.confirm && !matches ? "The two new passwords don't match." : undefined}
        />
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
