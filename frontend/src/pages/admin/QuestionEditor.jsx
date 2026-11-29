import { useState } from 'react'
import { Plus, X } from 'lucide-react'
import { adminApi } from '../../api/endpoints'
import { Button, Field, FormError, Modal, cx } from '../../components/ui'
import { LETTERS, choose } from '../../lib/format'

const blankOption = () => ({ id: null, text: '', correct: false, key: Math.random().toString(36).slice(2) })

export default function QuestionEditor({ testId, domains, question, onClose, onSaved }) {
  const isNew = !question
  const [text, setText] = useState(question?.text || '')
  const [domainId, setDomainId] = useState(question?.domainId ? String(question.domainId) : domains[0] ? String(domains[0].id) : '')
  const [explanation, setExplanation] = useState(question?.explanation || '')
  const [options, setOptions] = useState(
    question ? question.options.map((o) => ({ ...o, key: String(o.id) })) : [blankOption(), blankOption(), blankOption(), blankOption()],
  )
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const correctCount = options.filter((o) => o.correct).length
  const type = correctCount > 1 ? 'MULTIPLE' : 'SINGLE'

  const setOption = (i, patch) => setOptions((os) => os.map((o, j) => (j === i ? { ...o, ...patch } : o)))

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    const clean = options.map((o) => ({ ...o, text: o.text.trim() }))
    if (!text.trim()) return setError('Write the question text.')
    if (clean.some((o) => !o.text)) return setError('Fill in every option, or remove the empty ones.')
    if (correctCount === 0) return setError('Mark at least one option as correct.')
    if (correctCount === clean.length) return setError('At least one option must be wrong.')

    const body = {
      text: text.trim(),
      domainId: domainId ? Number(domainId) : null,
      explanation: explanation.trim() || null,
      type,
      options: clean.map(({ id, text, correct }) => ({ id, text, correct })),
    }
    setSaving(true)
    try {
      const saved = isNew ? await adminApi.createQuestion(testId, body) : await adminApi.updateQuestion(question.id, body)
      onSaved(saved, isNew)
    } catch (err) {
      setError(err.message)
      setSaving(false)
    }
  }

  return (
    <Modal
      open
      wide
      onClose={onClose}
      title={isNew ? 'Add question' : 'Edit question'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="question-form" loading={saving}>
            {isNew ? 'Add question' : 'Save question'}
          </Button>
        </>
      }
    >
      <form id="question-form" onSubmit={submit} className="space-y-5">
        <FormError message={error} />
        <Field label="Question" as="textarea" rows={4} value={text} onChange={(e) => setText(e.target.value)} placeholder="A company wants to..." />

        <Field label="Domain" as="select" value={domainId} onChange={(e) => setDomainId(e.target.value)}>
          <option value="">No domain</option>
          {domains.map((d) => (
            <option key={d.id} value={String(d.id)}>
              {d.name} ({d.weightPercent}%)
            </option>
          ))}
        </Field>

        <fieldset>
          <legend className="mb-1.5 flex w-full items-baseline justify-between text-sm font-semibold">
            Options
            <span className={cx('font-medium', type === 'MULTIPLE' ? 'text-pen' : 'text-muted')}>
              {correctCount === 0
                ? 'Tick the correct answer'
                : type === 'MULTIPLE'
                  ? `Multiple response: students see "${choose(correctCount)}"`
                  : 'Single answer'}
            </span>
          </legend>
          <div className="space-y-2">
            {options.map((o, i) => (
              <div key={o.key} className={cx('flex items-center gap-2 rounded-[6px] border px-2 py-1.5', o.correct ? 'border-pass bg-pass-wash' : 'border-rule')}>
                <label className="flex cursor-pointer items-center gap-2 pl-1" title="Correct answer">
                  <input type="checkbox" className="size-4 accent-[#13805a]" checked={o.correct} onChange={(e) => setOption(i, { correct: e.target.checked })} aria-label={`Option ${LETTERS[i]} is correct`} />
                  <span className="w-4 text-sm font-bold">{LETTERS[i]}</span>
                </label>
                <input
                  className="min-w-0 flex-1 bg-transparent px-1 py-1.5 outline-none"
                  placeholder={`Option ${LETTERS[i]}`}
                  aria-label={`Option ${LETTERS[i]} text`}
                  value={o.text}
                  onChange={(e) => setOption(i, { text: e.target.value })}
                />
                <button
                  type="button"
                  className="rounded p-1.5 text-muted hover:bg-ink/5 hover:text-omr disabled:opacity-30"
                  onClick={() => setOptions((os) => os.filter((_, j) => j !== i))}
                  disabled={options.length <= 2}
                  aria-label={`Remove option ${LETTERS[i]}`}
                >
                  <X className="size-4" />
                </button>
              </div>
            ))}
          </div>
          {options.length < 8 && (
            <Button type="button" variant="ghost" size="sm" className="mt-2" onClick={() => setOptions((os) => [...os, blankOption()])}>
              <Plus className="size-4" /> Add option
            </Button>
          )}
        </fieldset>

        <Field
          label="Explanation"
          as="textarea"
          rows={3}
          value={explanation}
          onChange={(e) => setExplanation(e.target.value)}
          hint="Shown after the student answers. Explain why the right answer is right and the others aren't."
        />
      </form>
    </Modal>
  )
}
