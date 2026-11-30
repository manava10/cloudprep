import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { authApi } from '../../api/endpoints'
import { PasswordInput, PasswordRules, isStrongPassword } from '../../components/PasswordField'
import { AuthCard, TextLink } from '../../components/PublicLayout'
import { Button, Field, FormError } from '../../components/ui'
import { useTitle } from '../../hooks/useTitle'

export default function Register() {
  useTitle('Create account')
  const navigate = useNavigate()
  const [form, setForm] = useState({ fullName: '', email: '', password: '' })
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [loading, setLoading] = useState(false)

  const set = (k) => (e) => {
    setForm((f) => ({ ...f, [k]: e.target.value }))
    setErrors((prev) => (prev[k] ? { ...prev, [k]: undefined } : prev))
  }

  const validate = () => {
    const e = {}
    if (!form.fullName.trim()) e.fullName = 'Enter your name'
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) e.email = 'Enter a valid email'
    if (!isStrongPassword(form.password)) e.password = 'Use at least 8 characters with a letter and a number'
    setErrors(e)
    return Object.keys(e).length === 0
  }

  const submit = async (e) => {
    e.preventDefault()
    setFormError('')
    if (!validate()) return
    setLoading(true)
    try {
      await authApi.register({ ...form, fullName: form.fullName.trim(), email: form.email.trim() })
      navigate(`/check-email?email=${encodeURIComponent(form.email.trim())}`)
    } catch (err) {
      setErrors(err.errors || {})
      setFormError(Object.keys(err.errors || {}).length ? '' : err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthCard
      title="Create your account"
      subtitle="Free forever. You'll confirm your email before your first test."
      footer={
        <>
          Already have an account? <TextLink to="/login">Log in</TextLink>
        </>
      }
    >
      <form onSubmit={submit} noValidate className="space-y-4">
        <FormError message={formError} />
        <Field label="Full name" autoComplete="name" value={form.fullName} onChange={set('fullName')} error={errors.fullName} />
        <Field label="Email" type="email" autoComplete="email" value={form.email} onChange={set('email')} error={errors.email} />
        <div className="space-y-2">
          <PasswordInput
            label="Password"
            autoComplete="new-password"
            value={form.password}
            onChange={set('password')}
            error={errors.password}
          />
          <PasswordRules password={form.password} />
        </div>
        <Button type="submit" size="lg" className="w-full" loading={loading}>
          Create account
        </Button>
      </form>
    </AuthCard>
  )
}
