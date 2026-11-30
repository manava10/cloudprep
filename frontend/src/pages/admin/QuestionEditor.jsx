import { useRef, useState } from 'react'
import { Eye, Pencil, Plus, X } from 'lucide-react'
import { adminApi } from '../../api/endpoints'
import { DifficultyMeter, DocsLink, OptionNote, QuestionImage, RichText, ServiceTags } from '../../components/QuestionBits'
import { Badge, Bubble, Button, Field, FormError, Modal, cx } from '../../components/ui'
import { LETTERS, choose, stripChooseHint } from '../../lib/format'

const blankOption = () => ({ id: null, text: '', correct: false, explanation: '', key: Math.random().toString(36).slice(2) })
const DIFFICULTIES = ['EASY', 'MEDIUM', 'HARD']
const isLink = (v) => !v.trim() || /^https?:\/\/\S+$/i.test(v.trim())

export default function QuestionEditor({ testId, domains, question, onClose, onSaved }) {
  const isNew = !question
  const [tab, setTab] = useState('edit') // 'edit' | 'preview'
  const [text, setText] = useState(question?.text || '')
  const [domainId, setDomainId] = useState(question?.domainId ? String(question.domainId) : domains[0] ? String(domains[0].id) : '')
  const [explanation, setExplanation] = useState(question?.explanation || '')
  const [difficulty, setDifficulty] = useState(question?.difficulty || '')
  const [services, setServices] = useState((question?.services || []).join(', '))
  const [referenceUrl, setReferenceUrl] = useState(question?.referenceUrl || '')
  const [imageUrl, setImageUrl] = useState(question?.imageUrl || '')
  const [options, setOptions] = useState(
    question
      ? question.options.map((o) => ({ ...o, explanation: o.explanation || '', key: String(o.id) }))
      : [blankOption(), blankOption(), blankOption(), blankOption()],
  )
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const diffRefs = useRef([])

  const correctCount = options.filter((o) => o.correct).length
  const type = correctCount > 1 ? 'MULTIPLE' : 'SINGLE'
  const parsedServices = services.split(',').map((x) => x.trim()).filter(Boolean)
  const domainName = domains.find((d) => String(d.id) === domainId)?.name

  const setOption = (i, patch) => setOptions((os) => os.map((o, j) => (j === i ? { ...o, ...patch } : o)))

  const diffChoices = ['', ...DIFFICULTIES]
  const onDiffKeyDown = (e, i) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault()
      const next = (i + 1) % diffChoices.length
      setDifficulty(diffChoices[next])
      diffRefs.current[next]?.focus()
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault()
      const prev = (i - 1 + diffChoices.length) % diffChoices.length
      setDifficulty(diffChoices[prev])
      diffRefs.current[prev]?.focus()
    }
  }

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    const clean = options.map((o) => ({ ...o, text: o.text.trim() }))
    if (!text.trim()) return setError('Write the question text.')
    if (clean.some((o) => !o.text)) return setError('Fill in every option, or remove the empty ones.')
    if (correctCount === 0) return setError('Mark at least one option as correct.')
    if (correctCount === clean.length) return setError('At least one option must be wrong.')
    if (!isLink(referenceUrl)) return setError('The reference link must start with https://')
    if (!isLink(imageUrl)) return setError('The image link must start with https://')

    const body = {
      text: text.trim(),
      domainId: domainId ? Number(domainId) : null,
      explanation: explanation.trim() || null,
      difficulty: difficulty || null,
      services: parsedServices,
      referenceUrl: referenceUrl.trim() || null,
      imageUrl: imageUrl.trim() || null,
      type,
      options: clean.map(({ id, text, correct, explanation }) => ({ id, text, correct, explanation: explanation.trim() || null })),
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
      {/* Edit / Preview mode switch */}
      <div className="mb-5 flex items-center justify-between gap-3 border-b border-rule pb-3">
        <div className="inline-flex rounded-[6px] bg-paper p-0.5 text-sm" role="tablist" aria-label="Editor view">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'edit'}
            onClick={() => setTab('edit')}
            className={cx(
              'inline-flex items-center gap-1.5 rounded-[5px] px-3 py-1.5 font-semibold transition-colors',
              tab === 'edit' ? 'bg-sheet text-ink shadow-xs' : 'text-ink-soft hover:text-ink',
            )}
          >
            <Pencil className="size-3.5" /> Edit
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'preview'}
            onClick={() => setTab('preview')}
            className={cx(
              'inline-flex items-center gap-1.5 rounded-[5px] px-3 py-1.5 font-semibold transition-colors',
              tab === 'preview' ? 'bg-sheet text-ink shadow-xs' : 'text-ink-soft hover:text-ink',
            )}
          >
            <Eye className="size-3.5" /> Student preview
          </button>
        </div>
        <span className="text-xs text-muted">
          {tab === 'preview' ? 'Previewing revealed practice/report view' : 'Supports ```code``` and `inline`'}
        </span>
      </div>

      <form id="question-form" onSubmit={submit} className={cx('space-y-5', tab !== 'edit' && 'hidden')}>
        <FormError message={error} />
        <Field
          label="Question"
          as="textarea"
          rows={4}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="A company wants to..."
          hint="Wrap code, IAM policies or CLI commands in ``` on their own lines. Use `backticks` for short code."
        />

        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Domain" as="select" value={domainId} onChange={(e) => setDomainId(e.target.value)}>
            <option value="">No domain</option>
            {domains.map((d) => (
              <option key={d.id} value={String(d.id)}>
                {d.name} ({d.weightPercent}%)
              </option>
            ))}
          </Field>
          <fieldset>
            <legend className="mb-1.5 text-sm font-semibold">Difficulty</legend>
            <div className="flex rounded-[6px] border border-rule-strong p-0.5" role="radiogroup">
              {diffChoices.map((d, i) => (
                <button
                  key={d || 'none'}
                  ref={(el) => {
                    diffRefs.current[i] = el
                  }}
                  type="button"
                  role="radio"
                  aria-checked={difficulty === d}
                  tabIndex={difficulty === d ? 0 : -1}
                  onClick={() => setDifficulty(d)}
                  onKeyDown={(e) => onDiffKeyDown(e, i)}
                  className={cx(
                    'flex flex-1 items-center justify-center rounded-[4px] px-2 py-1.5 text-sm font-semibold',
                    difficulty === d ? 'bg-ink/[0.08] text-ink' : 'text-ink-soft hover:text-ink',
                  )}
                >
                  {d ? <DifficultyMeter value={d} /> : 'Not set'}
                </button>
              ))}
            </div>
          </fieldset>
        </div>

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
              <div key={o.key} className={cx('rounded-[6px] border px-2 py-1.5', o.correct ? 'border-pass bg-pass-wash' : 'border-rule')}>
                <div className="flex items-center gap-2">
                  <label className="flex cursor-pointer items-center gap-2 pl-1" title="Correct answer">
                    <input
                      type="checkbox"
                      className="size-4 accent-[#13805a]"
                      checked={o.correct}
                      onChange={(e) => setOption(i, { correct: e.target.checked })}
                      aria-label={`Option ${LETTERS[i]} is correct`}
                    />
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
                <input
                  className="ml-[52px] block w-[calc(100%-88px)] border-t border-dashed border-rule bg-transparent px-1 py-1.5 text-sm text-ink-soft outline-none placeholder:text-muted"
                  placeholder={o.correct ? 'Why this is right (optional)' : 'Why this is wrong (optional)'}
                  aria-label={`Why option ${LETTERS[i]} is ${o.correct ? 'right' : 'wrong'}`}
                  value={o.explanation}
                  onChange={(e) => setOption(i, { explanation: e.target.value })}
                  maxLength={1000}
                />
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
          hint="Shown after the student answers. Explain why the right answer is right; the per-option notes above cover the wrong ones."
        />

        <div className="grid gap-5 sm:grid-cols-2">
          <Field
            label="AWS services"
            value={services}
            onChange={(e) => setServices(e.target.value)}
            placeholder="Amazon S3, AWS KMS"
            hint="Comma-separated. Shown to students after they answer."
          />
          <Field
            label="Reference link"
            type="url"
            value={referenceUrl}
            onChange={(e) => setReferenceUrl(e.target.value)}
            placeholder="https://docs.aws.amazon.com/..."
            hint="AWS docs page that explains the topic."
          />
        </div>
        <Field
          label="Image link"
          type="url"
          value={imageUrl}
          onChange={(e) => setImageUrl(e.target.value)}
          placeholder="https://..."
          hint="Optional architecture diagram or screenshot, shown under the question."
        />
        {imageUrl.trim() && isLink(imageUrl) && <QuestionImage key={imageUrl} src={imageUrl.trim()} />}
      </form>

      {/* Live student preview */}
      {tab === 'preview' && (
        <div className="space-y-4">
          <FormError message={error} />
          <div className="rounded-[6px] border border-rule bg-paper/40 p-5">
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className="font-semibold text-ink-soft">Preview</span>
              {domainName ? <Badge>{domainName}</Badge> : <Badge tone="fail">No domain</Badge>}
              <DifficultyMeter value={difficulty} />
            </div>

            {text.trim() ? (
              <RichText text={stripChooseHint(text)} className="mt-3 text-[1.1rem] font-medium leading-relaxed" />
            ) : (
              <p className="mt-3 text-sm italic text-muted">No question text yet.</p>
            )}

            {imageUrl.trim() && isLink(imageUrl) && <QuestionImage src={imageUrl.trim()} className="mt-3" />}
            {type === 'MULTIPLE' && <p className="mt-2 text-sm font-semibold text-pen">{choose(correctCount)}.</p>}

            <ul className="mt-4 space-y-2">
              {options.map((o, i) => (
                <li
                  key={o.key}
                  className={cx(
                    'flex items-start gap-3 rounded-[6px] border-[1.5px] bg-sheet px-4 py-3',
                    o.correct ? 'border-pass bg-pass-wash' : 'border-rule',
                  )}
                >
                  <Bubble label={LETTERS[i]} state={o.correct ? 'correct' : 'empty'} square={type === 'MULTIPLE'} />
                  <span className="min-w-0 pt-1">
                    <span className={cx('leading-snug', !o.text.trim() && 'italic text-muted')}>
                      {o.text.trim() || `Option ${LETTERS[i]} (empty)`}
                    </span>
                    <OptionNote text={o.explanation.trim()} tone={o.correct ? 'right' : 'neutral'} />
                  </span>
                </li>
              ))}
            </ul>

            {(explanation.trim() || parsedServices.length > 0 || (referenceUrl.trim() && isLink(referenceUrl))) && (
              <div className="mt-4 rounded-[6px] border-l-4 border-pass bg-pass-wash px-4 py-3 text-[15px]">
                {explanation.trim() && <RichText text={explanation.trim()} />}
                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 empty:hidden">
                  <ServiceTags services={parsedServices} />
                  {isLink(referenceUrl) && <DocsLink href={referenceUrl.trim()} />}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </Modal>
  )
}
