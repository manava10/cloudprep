import { useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { CircleCheck } from 'lucide-react'
import { authApi } from '../../api/endpoints'
import { useAuth } from '../../auth/AuthContext'
import { AuthCard } from '../../components/PublicLayout'
import { Button, Field, FormError, Spinner, useToast } from '../../components/ui'

export default function VerifyEmail() {
  const [params] = useSearchParams()
  const token = params.get('token')
  const { signIn } = useAuth()
  const navigate = useNavigate()
  const toast = useToast()
  const [state, setState] = useState(token ? 'verifying' : 'error')
  const [error, setError] = useState(token ? '' : 'This link is missing its token.')
  const [email, setEmail] = useState('')
  const [sending, setSending] = useState(false)
  const started = useRef(false)

  useEffect(() => {
    if (!token || started.current) return
    started.current = true // the token is one-time; don't send it twice in StrictMode
    authApi
      .verifyEmail(token)
      .then((res) => {
        signIn(res)
        setState('done')
        setTimeout(() => navigate(res.user.role === 'ADMIN' ? '/admin' : '/dashboard', { replace: true }), 1800)
      })
      .catch((err) => {
        setState('error')
        setError(err.message)
      })
  }, [token, signIn, navigate])

  const resend = async (e) => {
    e.preventDefault()
    setSending(true)
    try {
      await authApi.resendVerification(email.trim())
      navigate(`/check-email?email=${encodeURIComponent(email.trim())}`)
    } catch (err) {
      toast(err.message, 'error')
    } finally {
      setSending(false)
    }
  }

  if (state === 'verifying') {
    return (
      <AuthCard title="Verifying your email">
        <div className="flex items-center gap-3 text-ink-soft">
          <Spinner /> One moment...
        </div>
      </AuthCard>
    )
  }

  if (state === 'done') {
    return (
      <AuthCard title="Email verified">
        <div className="flex gap-3">
          <CircleCheck className="size-6 shrink-0 text-pass" aria-hidden />
          <p className="text-ink-soft">Your account is active. Taking you to your dashboard.</p>
        </div>
        <Button className="mt-5 w-full" to="/dashboard">
          Go to dashboard
        </Button>
      </AuthCard>
    )
  }

  return (
    <AuthCard title="This link didn't work">
      <FormError message={error} />
      <form onSubmit={resend} className="mt-5 space-y-4">
        <Field label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <Button type="submit" className="w-full" loading={sending}>
          Send a new verification link
        </Button>
      </form>
    </AuthCard>
  )
}
