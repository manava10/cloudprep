import { useState } from 'react'
import { authApi } from '../../api/endpoints'
import { AuthCard, TextLink } from '../../components/PublicLayout'
import { Button, Field, FormError } from '../../components/ui'
import { useTitle } from '../../hooks/useTitle'

export default function ForgotPassword() {
  useTitle('Forgot password')
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      await authApi.forgotPassword(email.trim())
      setSent(true)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthCard
      title="Reset your password"
      subtitle={sent ? null : "Enter your account email and we'll send you a reset link."}
      footer={<TextLink to="/login">Back to log in</TextLink>}
    >
      {sent ? (
        <p className="text-ink-soft">
          If an account exists for <strong className="text-ink">{email}</strong>, a reset link is on its way. It works for 1
          hour.
        </p>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <FormError message={error} />
          <Field label="Email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          <Button type="submit" size="lg" className="w-full" loading={loading}>
            Send reset link
          </Button>
        </form>
      )}
    </AuthCard>
  )
}
