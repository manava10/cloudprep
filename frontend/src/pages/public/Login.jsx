import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { authApi } from '../../api/endpoints'
import { useAuth } from '../../auth/AuthContext'
import { PasswordInput } from '../../components/PasswordField'
import { AuthCard, TextLink } from '../../components/PublicLayout'
import { Button, Field, FormError, useToast } from '../../components/ui'
import { useTitle } from '../../hooks/useTitle'

export default function Login() {
  useTitle('Log in')
  const { signIn } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const toast = useToast()
  const [form, setForm] = useState({ email: '', password: '' })
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(false)
  const [resending, setResending] = useState(false)

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  const submit = async (e) => {
    e.preventDefault()
    setError(null)
    if (!form.email || !form.password) {
      setError({ message: 'Enter your email and password.' })
      return
    }
    setLoading(true)
    try {
      const res = await authApi.login({ email: form.email.trim(), password: form.password })
      signIn(res)
      const home = res.user.role === 'ADMIN' ? '/admin' : '/dashboard'
      navigate(location.state?.from || home, { replace: true })
    } catch (err) {
      setError(err)
    } finally {
      setLoading(false)
    }
  }

  const resend = async () => {
    setResending(true)
    try {
      await authApi.resendVerification(form.email.trim())
      navigate(`/check-email?email=${encodeURIComponent(form.email.trim())}`)
    } catch (err) {
      toast(err.message, 'error')
    } finally {
      setResending(false)
    }
  }

  return (
    <AuthCard
      title="Log in"
      subtitle="Pick up where you left off."
      footer={
        <>
          New to CloudPrep? <TextLink to="/register">Create a free account</TextLink>
        </>
      }
    >
      <form onSubmit={submit} noValidate className="space-y-4">
        {error && error.code === 'EMAIL_NOT_VERIFIED' ? (
          <div role="alert" className="rounded-[6px] border border-pen/30 bg-pen-wash px-3 py-3 text-sm">
            <p className="font-semibold text-pen-dark">Confirm your email first</p>
            <p className="mt-0.5 text-ink-soft">Open the link we sent to {form.email}. Can't find it?</p>
            <Button type="button" size="sm" variant="secondary" className="mt-2.5" loading={resending} onClick={resend}>
              Send a new link
            </Button>
          </div>
        ) : (
          <FormError message={error?.message} />
        )}
        <Field label="Email" type="email" autoComplete="email" value={form.email} onChange={set('email')} />
        <div>
          <PasswordInput label="Password" autoComplete="current-password" value={form.password} onChange={set('password')} />
          <Link to="/forgot-password" className="mt-2 inline-block text-sm font-semibold text-pen hover:underline">
            Forgot password?
          </Link>
        </div>
        <Button type="submit" size="lg" className="w-full" loading={loading}>
          Log in
        </Button>
      </form>
    </AuthCard>
  )
}
