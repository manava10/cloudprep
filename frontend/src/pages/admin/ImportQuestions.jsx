import { useMemo, useState } from 'react'
import { AlertCircle, CheckCircle2, ChevronDown, ChevronUp, FileCode2, Upload } from 'lucide-react'
import { adminApi } from '../../api/endpoints'
import { Button, FormError, Modal, cx } from '../../components/ui'

const VALID_DIFF = new Set(['EASY', 'MEDIUM', 'HARD'])
const isUrl = (v) => !v || /^https?:\/\/\S+$/i.test(String(v).trim())

const buildExample = (domain) =>
  JSON.stringify(
    [
      {
        domain: domain || 'Domain name exactly as in the certification',
        text: 'Which AWS service ...?',
        explanation: 'Why the answer is correct.',
        difficulty: 'MEDIUM',
        services: ['Amazon S3'],
        referenceUrl: 'https://docs.aws.amazon.com/...',
        imageUrl: null,
        options: [
          { text: 'Option A', correct: true },
          { text: 'Option B', correct: false, explanation: 'Why B is wrong (optional).' },
          { text: 'Option C', correct: false, explanation: 'Why C is wrong (optional).' },
          { text: 'Option D', correct: false, explanation: 'Why D is wrong (optional).' },
        ],
      },
    ],
    null,
    2,
  )

function parseAndValidate(raw, domains) {
  if (!raw.trim()) return { questions: null, issues: [], syntaxError: '' }
  let data
  try {
    data = JSON.parse(raw)
  } catch (e) {
    return { questions: null, issues: [], syntaxError: `Invalid JSON: ${e.message}` }
  }
  const list = Array.isArray(data) ? data : data?.questions
  if (!Array.isArray(list) || list.length === 0) {
    return {
      questions: null,
      issues: [],
      syntaxError: 'Paste an array of questions, or an object with a non-empty "questions" array.',
    }
  }
  const normalized = list.map((q) =>
    q && typeof q.services === 'string'
      ? { ...q, services: q.services.split(',').map((x) => x.trim()).filter(Boolean) }
      : q,
  )

  const domainNames = new Set((domains || []).map((d) => d.name.toLowerCase()))
  const issues = []
  normalized.forEach((q, idx) => {
    const n = idx + 1
    if (!q || typeof q !== 'object') {
      issues.push(`Question ${n}: must be an object.`)
      return
    }
    if (!String(q.text || '').trim()) issues.push(`Question ${n}: missing "text".`)
    if (!Array.isArray(q.options) || q.options.length < 2 || q.options.length > 8) {
      issues.push(`Question ${n}: needs between 2 and 8 options.`)
    } else {
      const emptyOpt = q.options.some((o) => !String(o?.text || '').trim())
      if (emptyOpt) issues.push(`Question ${n}: every option needs non-empty "text".`)
      const correctCount = q.options.filter((o) => Boolean(o?.correct)).length
      if (correctCount === 0) issues.push(`Question ${n}: mark at least one option as correct.`)
      else if (correctCount === q.options.length) issues.push(`Question ${n}: at least one option must be wrong.`)
    }
    if (q.difficulty && !VALID_DIFF.has(String(q.difficulty).toUpperCase())) {
      issues.push(`Question ${n}: invalid difficulty "${q.difficulty}" (use EASY, MEDIUM, or HARD).`)
    }
    if (q.domain && domainNames.size > 0 && !domainNames.has(String(q.domain).trim().toLowerCase())) {
      issues.push(`Question ${n}: unknown domain "${q.domain}".`)
    }
    if (!isUrl(q.referenceUrl)) issues.push(`Question ${n}: referenceUrl must start with http(s)://.`)
    if (!isUrl(q.imageUrl)) issues.push(`Question ${n}: imageUrl must start with http(s)://.`)
  })

  return { questions: normalized, issues, syntaxError: '' }
}

export default function ImportQuestions({ testId, domains, existingCount, onClose, onImported }) {
  const [raw, setRaw] = useState('')
  const [replace, setReplace] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [showPreview, setShowPreview] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const parsed = useMemo(() => parseAndValidate(raw, domains), [raw, domains])

  const loadFile = async (file) => {
    if (!file) return
    setError('')
    setRaw(await file.text())
  }

  const onDrop = async (e) => {
    e.preventDefault()
    setDragging(false)
    const file = e.dataTransfer?.files?.[0]
    if (file) await loadFile(file)
  }

  const submit = async () => {
    setError('')
    if (parsed.syntaxError) return setError(parsed.syntaxError)
    if (!parsed.questions?.length) return setError('Add at least one question to import.')
    if (parsed.issues.length > 0) return setError(parsed.issues[0])

    setLoading(true)
    try {
      onImported(await adminApi.importQuestions(testId, { questions: parsed.questions, replaceExisting: replace }))
    } catch (err) {
      setError(err.message)
      setLoading(false)
    }
  }

  const readyCount = parsed.questions && parsed.issues.length === 0 ? parsed.questions.length : null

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
          <Button onClick={submit} loading={loading} disabled={!raw.trim() || Boolean(parsed.syntaxError) || parsed.issues.length > 0}>
            {readyCount ? `Import ${readyCount} ${readyCount === 1 ? 'question' : 'questions'}` : 'Import questions'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <FormError message={error} />
        <p className="text-sm text-ink-soft">
          Each question needs <code className="rounded bg-paper px-1">text</code> and{' '}
          <code className="rounded bg-paper px-1">options</code>. Questions with 2+ correct options become multiple response.
          Optional: <code className="rounded bg-paper px-1">difficulty</code>, <code className="rounded bg-paper px-1">services</code>,{' '}
          <code className="rounded bg-paper px-1">referenceUrl</code>, <code className="rounded bg-paper px-1">imageUrl</code>, and
          per-option <code className="rounded bg-paper px-1">explanation</code>.
        </p>

        {/* Dropzone & quick actions */}
        <div
          onDragOver={(e) => {
            e.preventDefault()
            setDragging(true)
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          className={cx(
            'flex flex-wrap items-center gap-3 rounded-[6px] border border-dashed px-4 py-3 transition-colors',
            dragging ? 'border-pen bg-pen-wash' : 'border-rule-strong bg-paper/50',
          )}
        >
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-[6px] border border-rule-strong bg-sheet px-3 py-1.5 text-sm font-semibold hover:border-ink-soft">
            <Upload className="size-4" /> Choose .json file
            <input type="file" accept="application/json,.json" className="sr-only" onChange={(e) => loadFile(e.target.files?.[0])} />
          </label>
          <span className="text-sm text-muted">or drop a file here / paste below</span>
          <button
            type="button"
            onClick={() => setRaw(buildExample(domains[0]?.name))}
            className="ml-auto inline-flex items-center gap-1.5 text-xs font-semibold text-pen hover:underline"
          >
            <FileCode2 className="size-3.5" /> Insert example JSON
          </button>
        </div>

        <textarea
          className="field h-60 font-mono text-[13px] leading-relaxed"
          spellCheck={false}
          aria-label="Questions JSON"
          placeholder={buildExample(domains[0]?.name)}
          value={raw}
          onChange={(e) => {
            setError('')
            setRaw(e.target.value)
          }}
        />

        {/* Live client-side validation banner */}
        {raw.trim() && (
          parsed.syntaxError ? (
            <div className="flex items-start gap-2 rounded-[6px] border border-omr/30 bg-omr-wash px-3 py-2.5 text-sm text-omr">
              <AlertCircle className="mt-0.5 size-4 shrink-0" />
              <span>{parsed.syntaxError}</span>
            </div>
          ) : parsed.issues.length > 0 ? (
            <div className="rounded-[6px] border border-omr/30 bg-omr-wash px-3.5 py-3 text-sm text-omr">
              <div className="flex items-center gap-2 font-semibold">
                <AlertCircle className="size-4 shrink-0" />
                {parsed.issues.length} validation {parsed.issues.length === 1 ? 'issue' : 'issues'} found
              </div>
              <ul className="mt-1.5 list-disc space-y-0.5 pl-5 text-xs">
                {parsed.issues.slice(0, 6).map((msg) => (
                  <li key={msg}>{msg}</li>
                ))}
                {parsed.issues.length > 6 && <li>and {parsed.issues.length - 6} more…</li>}
              </ul>
            </div>
          ) : (
            <div className="rounded-[6px] border border-pass/30 bg-pass-wash px-3.5 py-2.5 text-sm">
              <div className="flex items-center justify-between gap-2 text-pass">
                <span className="flex items-center gap-2 font-semibold">
                  <CheckCircle2 className="size-4 shrink-0" />
                  {parsed.questions.length} {parsed.questions.length === 1 ? 'question' : 'questions'} valid and ready to import
                </span>
                <button
                  type="button"
                  onClick={() => setShowPreview((v) => !v)}
                  className="inline-flex items-center gap-1 text-xs font-semibold underline"
                >
                  {showPreview ? 'Hide preview' : 'Preview list'}
                  {showPreview ? <ChevronUp className="size-3.5" /> : <ChevronDown className="size-3.5" />}
                </button>
              </div>
              {showPreview && (
                <ol className="mt-2.5 max-h-40 space-y-1.5 overflow-y-auto border-t border-pass/20 pt-2 text-xs text-ink">
                  {parsed.questions.map((q, i) => (
                    <li key={i} className="flex gap-2">
                      <span className="w-5 shrink-0 text-right font-bold tnum text-muted">{i + 1}.</span>
                      <span className="min-w-0 flex-1 truncate">{q.text}</span>
                      {q.domain && <span className="shrink-0 text-muted">{q.domain}</span>}
                    </li>
                  ))}
                </ol>
              )}
            </div>
          )
        )}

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
