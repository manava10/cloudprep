import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { MailCheck } from 'lucide-react'
import { authApi } from '../../api/endpoints'
import { AuthCard, TextLink } from '../../components/PublicLayout'
import { Button, useToast } from '../../components/ui'
import { useTitle } from '../../hooks/useTitle'

export default function CheckEmail() {
  useTitle('Check your email')
  const [params] = useSearchParams()
  const email = params.get('email') || ''
  const toast = useToast()
  const [cooldown, setCooldown] = useState(60)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (cooldown <= 0) return
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000)
    return () => clearTimeout(t)
  }, [cooldown])

  const resend = async () => {
    setLoading(true)
    try {
      await authApi.resendVerification(email)
      toast('New verification link sent.')
      setCooldown(60)
    } catch (err) {
      toast(err.message, 'error')
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthCard
      title="Check your email"
      footer={
        <>
          Wrong address? <TextLink to="/register">Sign up again</TextLink>
        </>
      }
    >
      <div className="flex gap-3">
        <MailCheck className="mt-0.5 size-6 shrink-0 text-pen" aria-hidden />
        <p className="text-ink-soft">
          We sent a verification link to <strong className="text-ink">{email || 'your email'}</strong>. Open it to activate
          your account. The link works for 24 hours.
        </p>
      </div>
      <p className="mt-4 text-sm text-muted">Not in your inbox? Check spam or promotions.</p>
      {email && (
        <Button variant="secondary" className="mt-5 w-full" loading={loading} disabled={cooldown > 0} onClick={resend}>
          {cooldown > 0 ? `Resend link in ${cooldown}s` : 'Resend link'}
        </Button>
      )}
    </AuthCard>
  )
}
