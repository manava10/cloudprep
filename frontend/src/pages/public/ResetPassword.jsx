import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { authApi } from '../../api/endpoints'
import { AuthCard, TextLink } from '../../components/PublicLayout'
import { Button, Field, FormError } from '../../components/ui'

export default function ResetPassword() {
  const [params] = useSearchParams()
  const token = params.get('token') || ''
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)
  const [loading, setLoading] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    if (!/^(?=.*[A-Za-z])(?=.*\d).{8,72}$/.test(password)) {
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
        <Field label="New password" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} hint="At least 8 characters, with a letter and a number." />
        <Field label="Confirm new password" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
        <Button type="submit" size="lg" className="w-full" loading={loading} disabled={!token}>
          Reset password
        </Button>
      </form>
    </AuthCard>
  )
}
