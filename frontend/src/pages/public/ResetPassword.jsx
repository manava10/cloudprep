import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { authApi } from '../../api/endpoints'
import { PasswordInput, PasswordRules, isStrongPassword } from '../../components/PasswordField'
import { AuthCard, TextLink } from '../../components/PublicLayout'
import { Button, FormError } from '../../components/ui'
import { useTitle } from '../../hooks/useTitle'

export default function ResetPassword() {
  useTitle('Reset password')
  const [params] = useSearchParams()
  const token = params.get('token') || ''
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [show, setShow] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)
  const [loading, setLoading] = useState(false)

  const matches = password && password === confirm

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    if (!isStrongPassword(password)) {
      setError('Use at least 8 characters with a letter and a number.')
      return
    }
    if (password !== confirm) {
      setError("The two passwords don't match.")
      return
    }
    setLoading(true)
    try {
      await authApi.resetPassword(token, password)
      setDone(true)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  if (done) {
    return (
      <AuthCard title="Password reset">
        <p className="text-ink-soft">Your password has been changed. Log in with the new one.</p>
        <Button className="mt-5 w-full" to="/login">
          Log in
        </Button>
      </AuthCard>
    )
  }

  return (
    <AuthCard title="Choose a new password" footer={<TextLink to="/forgot-password">Request a new link</TextLink>}>
      <form onSubmit={submit} className="space-y-4">
        <FormError message={!token ? 'This link is missing its token. Request a new one.' : error} />
        <div className="space-y-2">
          <PasswordInput
            label="New password"
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            show={show}
            onToggle={() => setShow((s) => !s)}
          />
          <PasswordRules password={password} />
        </div>
        <PasswordInput
          label="Confirm new password"
          autoComplete="new-password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          show={show}
          onToggle={() => setShow((s) => !s)}
          error={confirm && !matches ? "The two passwords don't match." : undefined}
        />
        <Button type="submit" size="lg" className="w-full" loading={loading} disabled={!token}>
          Reset password
        </Button>
      </form>
    </AuthCard>
  )
}
