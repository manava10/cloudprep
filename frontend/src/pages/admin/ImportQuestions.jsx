import { useState } from 'react'
import { Upload } from 'lucide-react'
import { adminApi } from '../../api/endpoints'
import { Button, FormError, Modal } from '../../components/ui'

const example = (domain) =>
  JSON.stringify(
    [
      {
        domain: domain || 'Domain name exactly as in the certification',
        text: 'Which AWS service ...?',
        explanation: 'Why the answer is correct.',
        options: [
          { text: 'Option A', correct: true },
          { text: 'Option B', correct: false },
          { text: 'Option C', correct: false },
          { text: 'Option D', correct: false },
        ],
      },
    ],
    null,
    2,
  )

export default function ImportQuestions({ testId, domains, existingCount, onClose, onImported }) {
  const [raw, setRaw] = useState('')
  const [replace, setReplace] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const parse = () => {
    let data
    try {
      data = JSON.parse(raw)
    } catch (e) {
      throw new Error(`That isn't valid JSON: ${e.message}`)
    }
    const list = Array.isArray(data) ? data : data?.questions
    if (!Array.isArray(list) || list.length === 0) throw new Error('Paste an array of questions, or an object with a "questions" array.')
    return list
  }

  const onFile = async (e) => {
    const file = e.target.files?.[0]
    if (file) setRaw(await file.text())
  }

  const submit = async () => {
    setError('')
    let questions
    try {
      questions = parse()
    } catch (e) {
      return setError(e.message)
    }
    setLoading(true)
    try {
      onImported(await adminApi.importQuestions(testId, { questions, replaceExisting: replace }))
    } catch (err) {
      setError(err.message)
      setLoading(false)
    }
  }

  const count = (() => {
    try {
      return parse().length
    } catch {
      return null
    }
  })()

  return (
    <Modal
      open
      wide
      onClose={onClose}
      title="Import questions from JSON"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={submit} loading={loading} disabled={!raw.trim()}>
            {count ? `Import ${count} questions` : 'Import questions'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <FormError message={error} />
        <p className="text-ink-soft">
          Each question needs <code className="rounded bg-paper px-1">text</code> and{' '}
          <code className="rounded bg-paper px-1">options</code>. Questions with more than one correct option become
          multiple response. If any question is invalid, nothing is imported.
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-[6px] border border-rule-strong px-3 py-2 text-sm font-semibold hover:border-ink-soft">
            <Upload className="size-4" /> Choose .json file
            <input type="file" accept="application/json,.json" className="sr-only" onChange={onFile} />
          </label>
          <span className="text-sm text-muted">or paste below</span>
        </div>
        <textarea
          className="field h-64 font-mono text-[13px] leading-relaxed"
          spellCheck={false}
          aria-label="Questions JSON"
          placeholder={example(domains[0]?.name)}
          value={raw}
          onChange={(e) => setRaw(e.target.value)}
        />
        <p className="text-sm text-ink-soft">
          Valid domains: {domains.length ? domains.map((d) => `"${d.name}"`).join(', ') : 'none yet (questions import without a domain)'}
        </p>
        {existingCount > 0 && (
          <label className="flex items-start gap-2.5 rounded-[6px] bg-omr-wash px-3 py-2.5 text-sm">
            <input type="checkbox" className="mt-0.5 size-4 accent-[#cc2e64]" checked={replace} onChange={(e) => setReplace(e.target.checked)} />
            <span>
              Replace the {existingCount} existing questions instead of adding to them. Students' answers to the old
              questions are removed.
            </span>
          </label>
        )}
      </div>
    </Modal>
  )
}
