import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, FileJson, Pencil, Plus, Search, Trash2 } from 'lucide-react'
import { adminApi } from '../../api/endpoints'
import { Badge, Button, ConfirmModal, EmptyState, ErrorState, Field, FormError, Modal, PageSkeleton, cx, useLoad, useToast } from '../../components/ui'
import { LETTERS } from '../../lib/format'
import QuestionEditor from './QuestionEditor'
import ImportQuestions from './ImportQuestions'

export default function AdminTestEditor() {
  const { testId } = useParams()
  const toast = useToast()
  const { data, error, loading, reload, setData } = useLoad(() => adminApi.test(testId), [testId])
  const [query, setQuery] = useState('')
  const [domainFilter, setDomainFilter] = useState('all')
  const [editing, setEditing] = useState(null) // question object, or {} for new
  const [importOpen, setImportOpen] = useState(false)
  const [toDelete, setToDelete] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const [detailsOpen, setDetailsOpen] = useState(false)
  const [details, setDetails] = useState({ title: '', description: '' })
  const [detailsError, setDetailsError] = useState('')
  const [savingDetails, setSavingDetails] = useState(false)
  const [publishing, setPublishing] = useState(false)

  const filtered = useMemo(() => {
    if (!data) return []
    const q = query.trim().toLowerCase()
    return data.questions.filter((x) => {
      if (domainFilter === 'none' && x.domainId) return false
      if (domainFilter !== 'all' && domainFilter !== 'none' && String(x.domainId) !== domainFilter) return false
      if (q && !x.text.toLowerCase().includes(q) && !x.options.some((o) => o.text.toLowerCase().includes(q))) return false
      return true
    })
  }, [data, query, domainFilter])

  if (loading) return <PageSkeleton />
  if (error) return <ErrorState error={error} onRetry={reload} />
  const { test: t, domains, questions } = data
  const untagged = questions.filter((q) => !q.domainId).length

  const onSaved = (saved, isNew) => {
    setEditing(null)
    toast(isNew ? 'Question added.' : 'Question saved.')
    if (!isNew) setData((d) => ({ ...d, questions: d.questions.map((q) => (q.id === saved.id ? saved : q)) }))
    reload() // refresh per-domain counts
  }

  const remove = async () => {
    setDeleting(true)
    try {
      await adminApi.deleteQuestion(toDelete.id)
      toast('Question deleted.')
      setToDelete(null)
      reload()
    } catch (err) {
      toast(err.message, 'error')
    } finally {
      setDeleting(false)
    }
  }

  const saveTest = async (patch) => {
    return adminApi.updateTest(t.id, { title: t.title, description: t.description, published: t.published, ...patch })
  }

  const togglePublish = async () => {
    setPublishing(true)
    try {
      const updated = await saveTest({ published: !t.published })
      setData((d) => ({ ...d, test: updated }))
      toast(updated.published ? 'Published. Students can take this test now.' : 'Unpublished. Students no longer see this test.')
    } catch (err) {
      toast(err.message, 'error')
    } finally {
      setPublishing(false)
    }
  }

  const saveDetails = async (e) => {
    e.preventDefault()
    setDetailsError('')
    setSavingDetails(true)
    try {
      const updated = await saveTest({ title: details.title, description: details.description })
      setData((d) => ({ ...d, test: updated }))
      setDetailsOpen(false)
      toast('Test details saved.')
    } catch (err) {
      setDetailsError(err.message)
    } finally {
      setSavingDetails(false)
    }
  }

  return (
    <div>
      <Link to={`/admin/certifications/${t.certificationId}`} className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-soft hover:text-ink">
        <ArrowLeft className="size-4" /> {t.certificationCode} tests
      </Link>

      <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-3xl font-bold wide">{t.title}</h1>
            {t.published ? <Badge tone="pass">Published</Badge> : <Badge>Draft</Badge>}
          </div>
          {t.description && <p className="mt-1 max-w-2xl text-ink-soft">{t.description}</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            onClick={() => {
              setDetails({ title: t.title, description: t.description || '' })
              setDetailsOpen(true)
            }}
          >
            <Pencil className="size-4" /> Edit details
          </Button>
          <Button variant={t.published ? 'secondary' : 'primary'} loading={publishing} onClick={togglePublish}>
            {t.published ? 'Unpublish' : 'Publish test'}
          </Button>
        </div>
      </div>

      {/* coverage against the exam guide */}
      <section className="mt-6 panel px-5 py-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-bold">Coverage</h2>
          <span className={cx('text-sm font-semibold tnum', questions.length >= t.targetQuestionCount ? 'text-pass' : 'text-omr')}>
            {questions.length} of {t.targetQuestionCount} questions
          </span>
        </div>
        <ul className="mt-3 grid gap-x-8 gap-y-2 text-sm sm:grid-cols-2">
          {domains.map((d) => {
            const target = Math.round((d.weightPercent / 100) * t.targetQuestionCount)
            return (
              <li key={d.id} className="flex items-center gap-3">
                <span className="min-w-0 flex-1 truncate text-ink-soft">{d.name}</span>
                <span className={cx('tnum font-semibold', d.questionCount === target ? 'text-pass' : 'text-ink')}>
                  {d.questionCount}
                  <span className="font-normal text-muted"> / ~{target}</span>
                </span>
              </li>
            )
          })}
          {untagged > 0 && (
            <li className="flex items-center gap-3">
              <span className="flex-1 text-omr">No domain</span>
              <span className="tnum font-semibold">{untagged}</span>
            </li>
          )}
        </ul>
      </section>

      {/* toolbar */}
      <div className="mt-8 flex flex-wrap items-center gap-2">
        <div className="relative min-w-56 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <input className="field pl-9" placeholder="Search questions and options" aria-label="Search questions" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        <select className="field w-auto" aria-label="Filter by domain" value={domainFilter} onChange={(e) => setDomainFilter(e.target.value)}>
          <option value="all">All domains</option>
          {domains.map((d) => (
            <option key={d.id} value={String(d.id)}>
              {d.name}
            </option>
          ))}
          <option value="none">No domain</option>
        </select>
        <Button variant="secondary" onClick={() => setImportOpen(true)}>
          <FileJson className="size-4" /> Import JSON
        </Button>
        <Button onClick={() => setEditing({})}>
          <Plus className="size-4" /> Add question
        </Button>
      </div>

      <div className="mt-4">
        {questions.length === 0 ? (
          <EmptyState
            title="No questions yet"
            action={
              <div className="flex justify-center gap-2">
                <Button onClick={() => setEditing({})}>Add question</Button>
                <Button variant="secondary" onClick={() => setImportOpen(true)}>
                  Import JSON
                </Button>
              </div>
            }
          >
            Add questions one at a time, or paste a whole set as JSON.
          </EmptyState>
        ) : filtered.length === 0 ? (
          <p className="panel px-5 py-8 text-center text-ink-soft">No questions match your search.</p>
        ) : (
          <ol className="panel divide-y divide-rule">
            {filtered.map((q) => {
              const n = questions.indexOf(q) + 1
              const correct = q.options.map((o, i) => (o.correct ? LETTERS[i] : null)).filter(Boolean)
              return (
                <li key={q.id} className="flex gap-4 px-5 py-4">
                  <span className="w-7 shrink-0 pt-0.5 text-right text-sm font-bold tnum text-muted">{n}</span>
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 font-medium">{q.text}</p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs">
                      {q.domainName ? <Badge>{q.domainName}</Badge> : <Badge tone="fail">No domain</Badge>}
                      <Badge tone={q.type === 'MULTIPLE' ? 'pen' : 'neutral'}>
                        {q.type === 'MULTIPLE' ? `Multiple response (${correct.length})` : 'Single answer'}
                      </Badge>
                      <span className="text-muted">
                        {q.options.length} options, answer {correct.join(', ')}
                      </span>
                      {!q.explanation && <span className="text-omr">No explanation</span>}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-start gap-1">
                    <Button size="sm" variant="ghost" onClick={() => setEditing(q)} aria-label={`Edit question ${n}`}>
                      <Pencil className="size-4" />
                      <span className="hidden sm:inline">Edit</span>
                    </Button>
                    <Button size="sm" variant="dangerGhost" onClick={() => setToDelete({ ...q, n })} aria-label={`Delete question ${n}`}>
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                </li>
              )
            })}
          </ol>
        )}
      </div>

      {editing && (
        <QuestionEditor
          testId={t.id}
          domains={domains}
          question={editing.id ? editing : null}
          onClose={() => setEditing(null)}
          onSaved={onSaved}
        />
      )}

      {importOpen && (
        <ImportQuestions
          testId={t.id}
          domains={domains}
          existingCount={questions.length}
          onClose={() => setImportOpen(false)}
          onImported={(r) => {
            setImportOpen(false)
            toast(`Imported ${r.imported} questions. The test now has ${r.totalQuestions}.`)
            reload()
          }}
        />
      )}

      <ConfirmModal
        open={Boolean(toDelete)}
        onClose={() => setToDelete(null)}
        title={`Delete question ${toDelete?.n}?`}
        confirmLabel="Delete question"
        danger
        loading={deleting}
        onConfirm={remove}
      >
        <p className="line-clamp-3 italic">{toDelete?.text}</p>
        <p className="mt-3">Students' answers to this question are removed from past attempts too. Scores already given don't change.</p>
      </ConfirmModal>

      <Modal
        open={detailsOpen}
        onClose={() => setDetailsOpen(false)}
        title="Test details"
        footer={
          <>
            <Button variant="secondary" onClick={() => setDetailsOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="test-details" loading={savingDetails}>
              Save details
            </Button>
          </>
        }
      >
        <form id="test-details" onSubmit={saveDetails} className="space-y-4">
          <FormError message={detailsError} />
          <Field label="Title" value={details.title} onChange={(e) => setDetails((d) => ({ ...d, title: e.target.value }))} required />
          <Field label="Description" as="textarea" rows={3} value={details.description} onChange={(e) => setDetails((d) => ({ ...d, description: e.target.value }))} />
        </form>
      </Modal>
    </div>
  )
}
