import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Plus, Sparkles, Trash2 } from 'lucide-react'
import { adminApi } from '../../api/endpoints'
import { Button, ConfirmModal, Field, FormError, PageSkeleton, cx, invalidateCache, useToast } from '../../components/ui'
import { useTitle } from '../../hooks/useTitle'

const EMPTY = {
  code: '',
  name: '',
  level: 'ASSOCIATE',
  description: '',
  durationMinutes: 130,
  questionsPerTest: 65,
  passingScore: 720,
  active: true,
  domains: [{ id: null, name: '', weightPercent: 0 }],
}

/** One-click official AWS exam guide presets for quick admin setup. */
const AWS_PRESETS = [
  {
    code: 'SAA-C03',
    name: 'AWS Certified Solutions Architect – Associate',
    level: 'ASSOCIATE',
    description: 'Design resilient, high-performing, secure and cost-optimized architectures on AWS.',
    durationMinutes: 130,
    questionsPerTest: 65,
    passingScore: 720,
    domains: [
      { id: null, name: 'Design Secure Architectures', weightPercent: 30 },
      { id: null, name: 'Design Resilient Architectures', weightPercent: 26 },
      { id: null, name: 'Design High-Performing Architectures', weightPercent: 24 },
      { id: null, name: 'Design Cost-Optimized Architectures', weightPercent: 20 },
    ],
  },
  {
    code: 'DVA-C02',
    name: 'AWS Certified Developer – Associate',
    level: 'ASSOCIATE',
    description: 'Develop, deploy, secure and troubleshoot cloud-native applications on AWS.',
    durationMinutes: 130,
    questionsPerTest: 65,
    passingScore: 720,
    domains: [
      { id: null, name: 'Development with AWS Services', weightPercent: 32 },
      { id: null, name: 'Security', weightPercent: 26 },
      { id: null, name: 'Deployment', weightPercent: 24 },
      { id: null, name: 'Troubleshooting and Optimization', weightPercent: 18 },
    ],
  },
  {
    code: 'SOA-C02',
    name: 'AWS Certified SysOps Administrator – Associate',
    level: 'ASSOCIATE',
    description: 'Deploy, manage, monitor and operate secure workloads on AWS.',
    durationMinutes: 130,
    questionsPerTest: 65,
    passingScore: 720,
    domains: [
      { id: null, name: 'Monitoring, Logging, and Remediation', weightPercent: 20 },
      { id: null, name: 'Reliability and Business Continuity', weightPercent: 16 },
      { id: null, name: 'Deployment, Provisioning, and Automation', weightPercent: 18 },
      { id: null, name: 'Security and Compliance', weightPercent: 16 },
      { id: null, name: 'Networking and Content Delivery', weightPercent: 18 },
      { id: null, name: 'Cost and Performance Optimization', weightPercent: 12 },
    ],
  },
  {
    code: 'AIF-C01',
    name: 'AWS Certified AI Practitioner',
    level: 'FOUNDATIONAL',
    description: 'Core AI, ML and generative AI concepts, foundation models and responsible AI on AWS.',
    durationMinutes: 90,
    questionsPerTest: 65,
    passingScore: 700,
    domains: [
      { id: null, name: 'Fundamentals of AI and ML', weightPercent: 20 },
      { id: null, name: 'Fundamentals of Generative AI', weightPercent: 24 },
      { id: null, name: 'Applications of Foundation Models', weightPercent: 28 },
      { id: null, name: 'Guidelines for Responsible AI', weightPercent: 14 },
      { id: null, name: 'Security, Compliance, and Governance for AI Solutions', weightPercent: 14 },
    ],
  },
]

export default function AdminCertificationForm() {
  const { certId } = useParams()
  const editing = Boolean(certId)
  const navigate = useNavigate()
  const toast = useToast()
  const [form, setForm] = useState(EMPTY)
  const [loading, setLoading] = useState(editing)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [stats, setStats] = useState(null)

  useTitle(editing ? `Edit ${form.code || 'certification'}` : 'Add certification')

  useEffect(() => {
    if (!editing) return
    adminApi
      .certification(certId)
      .then((c) => {
        setForm({
          code: c.code,
          name: c.name,
          level: c.level,
          description: c.description || '',
          durationMinutes: c.durationMinutes,
          questionsPerTest: c.questionsPerTest,
          passingScore: c.passingScore,
          active: c.active,
          domains: c.domains.map((d) => ({ id: d.id, name: d.name, weightPercent: d.weightPercent, questionCount: d.questionCount })),
        })
        setStats(c)
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false))
  }, [certId, editing])

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }))
  const setDomain = (i, k, v) =>
    setForm((f) => ({ ...f, domains: f.domains.map((d, j) => (j === i ? { ...d, [k]: v } : d)) }))
  const addDomain = () => setForm((f) => ({ ...f, domains: [...f.domains, { id: null, name: '', weightPercent: 0 }] }))
  const removeDomain = (i) => setForm((f) => ({ ...f, domains: f.domains.filter((_, j) => j !== i) }))

  const applyPreset = (preset) => {
    setForm({ ...preset, active: true, domains: preset.domains.map((d) => ({ ...d })) })
    setFieldErrors({})
    setError('')
    toast(`Filled ${preset.code} preset — double-check weights against the current AWS exam guide.`, 'info')
  }

  const totalWeight = form.domains.reduce((s, d) => s + (Number(d.weightPercent) || 0), 0)

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    setFieldErrors({})
    const domains = form.domains
      .filter((d) => d.name.trim())
      .map((d) => ({ id: d.id, name: d.name.trim(), weightPercent: Number(d.weightPercent) || 0 }))
    const body = {
      ...form,
      durationMinutes: Number(form.durationMinutes),
      questionsPerTest: Number(form.questionsPerTest),
      passingScore: Number(form.passingScore),
      domains,
    }
    setSaving(true)
    try {
      const saved = editing ? await adminApi.updateCertification(certId, body) : await adminApi.createCertification(body)
      invalidateCache('public-certs', 'certs', 'cert:', 'dashboard')
      toast(editing ? 'Certification saved.' : 'Certification added. Now create its first mock test.')
      navigate(`/admin/certifications/${saved.id}`)
    } catch (err) {
      setFieldErrors(err.errors || {})
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  const remove = async () => {
    setDeleting(true)
    try {
      await adminApi.deleteCertification(certId)
      invalidateCache('public-certs', 'certs', 'cert:', 'dashboard')
      toast('Certification deleted.')
      navigate('/admin/certifications')
    } catch (err) {
      toast(err.message, 'error')
      setDeleting(false)
    }
  }

  if (loading) return <PageSkeleton />

  return (
    <div className="max-w-3xl">
      <Link
        to={editing ? `/admin/certifications/${certId}` : '/admin/certifications'}
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-soft hover:text-ink"
      >
        <ArrowLeft className="size-4" /> Back
      </Link>
      <h1 className="mt-3 text-3xl font-bold wide">{editing ? `Edit ${form.code}` : 'Add certification'}</h1>
      <p className="mt-1 text-ink-soft">Use the values from the official AWS exam guide so the mock feels like the real exam.</p>

      {!editing && (
        <section className="mt-6 panel px-5 py-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-ink">
            <Sparkles className="size-4 text-pen" aria-hidden /> Quick-fill from AWS exam guide presets
          </div>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {AWS_PRESETS.map((p) => (
              <button
                key={p.code}
                type="button"
                onClick={() => applyPreset(p)}
                className={cx(
                  'rounded-[6px] border px-3 py-1.5 text-xs font-semibold transition-colors',
                  form.code === p.code
                    ? 'border-pen bg-pen-wash text-pen-dark'
                    : 'border-rule-strong bg-sheet text-ink-soft hover:border-ink-soft hover:text-ink',
                )}
              >
                {p.code} · {p.level.charAt(0) + p.level.slice(1).toLowerCase()}
              </button>
            ))}
          </div>
        </section>
      )}

      <form onSubmit={submit} className="mt-6 space-y-8">
        <FormError message={error} />

        <section className="panel space-y-5 px-6 py-6">
          <h2 className="font-bold">Exam details</h2>
          <div className="grid gap-4 sm:grid-cols-[180px_1fr]">
            <Field label="Exam code" placeholder="SAA-C03" value={form.code} onChange={set('code')} error={fieldErrors.code} required />
            <Field label="Name" placeholder="AWS Certified Solutions Architect – Associate" value={form.name} onChange={set('name')} error={fieldErrors.name} required />
          </div>
          <div className="grid gap-4 sm:grid-cols-4">
            <Field label="Level" as="select" value={form.level} onChange={set('level')}>
              <option value="FOUNDATIONAL">Foundational</option>
              <option value="ASSOCIATE">Associate</option>
              <option value="PROFESSIONAL">Professional</option>
              <option value="SPECIALTY">Specialty</option>
            </Field>
            <Field label="Time limit (min)" type="number" min="1" value={form.durationMinutes} onChange={set('durationMinutes')} error={fieldErrors.durationMinutes} />
            <Field label="Questions per test" type="number" min="1" value={form.questionsPerTest} onChange={set('questionsPerTest')} error={fieldErrors.questionsPerTest} />
            <Field label="Pass mark (/1000)" type="number" min="100" max="1000" value={form.passingScore} onChange={set('passingScore')} error={fieldErrors.passingScore} />
          </div>
          <Field label="Description" as="textarea" rows={3} value={form.description} onChange={set('description')} hint="Shown to students on the certification page." />
          <label className="flex items-center gap-2.5 text-[15px]">
            <input type="checkbox" className="size-4 accent-pen" checked={form.active} onChange={set('active')} />
            Visible to students
          </label>
        </section>

        <section className="panel px-6 py-6">
          <div className="flex items-baseline justify-between">
            <h2 className="font-bold">Domains</h2>
            <span className={cx('text-sm tnum font-semibold', totalWeight === 100 ? 'text-pass' : 'text-omr')}>
              Total {totalWeight}%{totalWeight !== 100 && ' (should be 100%)'}
            </span>
          </div>
          <p className="mt-1 text-sm text-ink-soft">Each question is tagged with a domain, and students get a score per domain.</p>
          <div className="mt-4 space-y-2.5">
            {form.domains.map((d, i) => (
              <div key={d.id ?? `new-${i}`} className="flex items-center gap-2">
                <input
                  className="field flex-1"
                  placeholder={`Domain ${i + 1} name`}
                  aria-label={`Domain ${i + 1} name`}
                  value={d.name}
                  onChange={(e) => setDomain(i, 'name', e.target.value)}
                />
                <div className="relative w-24">
                  <input
                    className="field pr-7 text-right tnum"
                    type="number"
                    min="0"
                    max="100"
                    aria-label={`Domain ${i + 1} weight`}
                    value={d.weightPercent}
                    onChange={(e) => setDomain(i, 'weightPercent', e.target.value)}
                  />
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted">%</span>
                </div>
                <Button
                  type="button"
                  variant="dangerGhost"
                  size="sm"
                  className="size-10 px-0"
                  onClick={() => removeDomain(i)}
                  aria-label={`Remove domain ${i + 1}`}
                  title={d.questionCount ? `${d.questionCount} questions will lose this domain tag` : 'Remove domain'}
                >
                  <Trash2 className="size-4" />
                </Button>
              </div>
            ))}
          </div>
          <Button type="button" variant="ghost" size="sm" className="mt-3" onClick={addDomain}>
            <Plus className="size-4" /> Add domain
          </Button>
        </section>

        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" size="lg" loading={saving}>
            {editing ? 'Save changes' : 'Add certification'}
          </Button>
          {editing && (
            <Button type="button" variant="dangerGhost" className="ml-auto" onClick={() => setDeleteOpen(true)}>
              Delete certification
            </Button>
          )}
        </div>
      </form>

      <ConfirmModal
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title={`Delete ${form.code}?`}
        confirmLabel="Delete certification"
        danger
        loading={deleting}
        onConfirm={remove}
      >
        This permanently deletes {stats?.testCount ?? 0} mock tests, {stats?.questionCount ?? 0} questions and{' '}
        {stats?.attemptCount ?? 0} student attempts. To keep the history, untick "Visible to students" instead.
      </ConfirmModal>
    </div>
  )
}
