import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Copy, Pencil, Trash2 } from 'lucide-react'
import { adminApi } from '../../api/endpoints'
import { DomainWeightBar } from '../../components/CertificationList'
import {
  Badge,
  Button,
  ConfirmModal,
  EmptyState,
  ErrorState,
  Field,
  FormError,
  Modal,
  PageSkeleton,
  cx,
  invalidateCache,
  useLoad,
  useToast,
} from '../../components/ui'
import { useTitle } from '../../hooks/useTitle'
import { formatDate, levelLabel } from '../../lib/format'

export default function AdminCertificationTests() {
  const { certId } = useParams()
  const navigate = useNavigate()
  const toast = useToast()
  const cert = useLoad(({ signal }) => adminApi.certification(certId, { signal }), [certId])
  const tests = useLoad(({ signal }) => adminApi.tests(certId, { signal }), [certId])
  const [createOpen, setCreateOpen] = useState(false)
  const [newTest, setNewTest] = useState({ title: '', description: '' })
  const [createError, setCreateError] = useState('')
  const [busy, setBusy] = useState(null)
  const [toDelete, setToDelete] = useState(null)

  useTitle(cert.data?.code ? `Admin · ${cert.data.code} tests` : 'Admin · Certification')

  if (cert.loading || tests.loading) return <PageSkeleton />
  if (cert.error) return <ErrorState error={cert.error} onRetry={cert.reload} />
  if (tests.error) return <ErrorState error={tests.error} onRetry={tests.reload} />
  const c = cert.data

  const bustStudentCaches = () => invalidateCache('public-certs', 'certs', 'cert:', 'dashboard')

  const create = async (e) => {
    e.preventDefault()
    setCreateError('')
    setBusy('create')
    try {
      const t = await adminApi.createTest(certId, { ...newTest, published: false })
      bustStudentCaches()
      navigate(`/admin/tests/${t.id}`)
    } catch (err) {
      setCreateError(err.message)
      setBusy(null)
    }
  }

  const togglePublish = async (t) => {
    setBusy(t.id)
    try {
      const updated = await adminApi.updateTest(t.id, { title: t.title, description: t.description, published: !t.published })
      tests.setData((list) => list.map((x) => (x.id === t.id ? updated : x)))
      bustStudentCaches()
      toast(updated.published ? `"${t.title}" is now visible to students.` : `"${t.title}" is hidden from students.`)
    } catch (err) {
      toast(err.message, 'error')
    } finally {
      setBusy(null)
    }
  }

  const duplicate = async (t) => {
    setBusy(t.id)
    try {
      const copy = await adminApi.duplicateTest(t.id)
      tests.setData((list) => [...list, copy])
      bustStudentCaches()
      toast(`Copied to "${copy.title}". It starts unpublished.`)
    } catch (err) {
      toast(err.message, 'error')
    } finally {
      setBusy(null)
    }
  }

  const remove = async () => {
    setBusy('delete')
    try {
      await adminApi.deleteTest(toDelete.id)
      tests.setData((list) => list.filter((x) => x.id !== toDelete.id))
      bustStudentCaches()
      toast('Mock test deleted.')
      setToDelete(null)
    } catch (err) {
      toast(err.message, 'error')
    } finally {
      setBusy(null)
    }
  }

  return (
    <div>
      <Link to="/admin/certifications" className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-soft hover:text-ink">
        <ArrowLeft className="size-4" /> All certifications
      </Link>

      <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="pen">{c.code}</Badge>
            <Badge>{levelLabel(c.level)}</Badge>
            {!c.active && <Badge tone="fail">Hidden from students</Badge>}
          </div>
          <h1 className="mt-2 text-3xl font-bold wide">{c.name}</h1>
          <p className="mt-1 text-ink-soft">
            {c.durationMinutes} minutes, {c.questionsPerTest} questions per test, pass mark {c.passingScore}/1000
          </p>
        </div>
        <Button variant="secondary" to={`/admin/certifications/${certId}/edit`}>
          <Pencil className="size-4" /> Edit details and domains
        </Button>
      </div>

      {c.domains.length > 0 && (
        <div className="mt-6 panel px-5 py-5">
          <DomainWeightBar domains={c.domains} showLegend />
        </div>
      )}

      <section className="mt-10">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 className="text-xl font-bold">Mock tests</h2>
          <Button onClick={() => setCreateOpen(true)}>New mock test</Button>
        </div>
        <div className="mt-3">
          {tests.data.length === 0 ? (
            <EmptyState title="No mock tests yet" action={<Button onClick={() => setCreateOpen(true)}>New mock test</Button>}>
              Create a test, then add questions one by one or import them as JSON.
            </EmptyState>
          ) : (
            <ul className="panel divide-y divide-rule">
              {tests.data.map((t) => {
                const complete = t.questionCount >= t.targetQuestionCount
                return (
                  <li key={t.id} className="flex flex-wrap items-center gap-4 px-5 py-4">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link to={`/admin/tests/${t.id}`} className="text-lg font-bold hover:text-pen">
                          {t.title}
                        </Link>
                        {t.published ? <Badge tone="pass">Published</Badge> : <Badge>Draft</Badge>}
                      </div>
                      <div className="mt-1 flex flex-wrap gap-x-5 text-sm text-ink-soft">
                        <span className={cx('tnum', !complete && 'text-omr')}>
                          {t.questionCount} of {t.targetQuestionCount} questions
                        </span>
                        <span>{t.attemptCount} attempts</span>
                        <span>Updated {formatDate(t.updatedAt)}</span>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Button size="sm" to={`/admin/tests/${t.id}`}>
                        Edit questions
                      </Button>
                      <Button size="sm" variant="secondary" loading={busy === t.id} onClick={() => togglePublish(t)}>
                        {t.published ? 'Unpublish' : 'Publish'}
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => duplicate(t)} aria-label={`Duplicate ${t.title}`} title="Duplicate">
                        <Copy className="size-4" />
                      </Button>
                      <Button size="sm" variant="dangerGhost" onClick={() => setToDelete(t)} aria-label={`Delete ${t.title}`} title="Delete">
                        <Trash2 className="size-4" />
                      </Button>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      </section>

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="New mock test"
        footer={
          <>
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="new-test" loading={busy === 'create'}>
              Create test
            </Button>
          </>
        }
      >
        <form id="new-test" onSubmit={create} className="space-y-4">
          <FormError message={createError} />
          <Field
            label="Title"
            placeholder={`Practice Exam ${tests.data.length + 1}`}
            value={newTest.title}
            onChange={(e) => setNewTest((t) => ({ ...t, title: e.target.value }))}
            required
          />
          <Field
            label="Description"
            as="textarea"
            rows={3}
            value={newTest.description}
            onChange={(e) => setNewTest((t) => ({ ...t, description: e.target.value }))}
          />
          <p className="text-sm text-muted">New tests start as drafts. Publish when the questions are ready.</p>
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(toDelete)}
        onClose={() => setToDelete(null)}
        title={`Delete "${toDelete?.title}"?`}
        confirmLabel="Delete test"
        danger
        loading={busy === 'delete'}
        onConfirm={remove}
      >
        This permanently deletes {toDelete?.questionCount} questions and {toDelete?.attemptCount} student attempts. To keep
        the history, unpublish the test instead.
      </ConfirmModal>
    </div>
  )
}
