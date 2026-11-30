import { useRef, useState } from 'react'
import { BookOpen, Check, Copy, ExternalLink, ImageOff, X, ZoomIn, ZoomOut } from 'lucide-react'
import { cx, useFocusTrap } from './ui'

/* Shared pieces for showing a question's study details in the runner, the report and the admin preview. */

const LEVELS = { EASY: 1, MEDIUM: 2, HARD: 3 }
const LEVEL_NAMES = { EASY: 'Easy', MEDIUM: 'Medium', HARD: 'Hard' }
const LEVEL_TONES = { EASY: 'text-pass', MEDIUM: 'text-pen', HARD: 'text-omr' }

export function difficultyLabel(d) {
  return LEVEL_NAMES[d] || ''
}

/** Three short bars, filled up to the level: reads like a signal meter. */
export function DifficultyMeter({ value, className }) {
  if (!value) return null
  const n = LEVELS[value]
  if (!n) return null
  return (
    <span className={cx('inline-flex items-center gap-1.5 text-xs font-semibold', LEVEL_TONES[value], className)}>
      <span aria-hidden className="flex items-end gap-[2px]">
        {[1, 2, 3].map((i) => (
          <span
            key={i}
            className={cx('w-[4px] rounded-[1px]', i <= n ? 'bg-current' : 'bg-current opacity-20')}
            style={{ height: 4 + i * 3 }}
          />
        ))}
      </span>
      {LEVEL_NAMES[value]}
    </span>
  )
}

/** AWS service names the question is about. Optionally clickable to filter by service. */
export function ServiceTags({ services, className, active, onSelect }) {
  if (!services?.length) return null
  return (
    <ul className={cx('flex flex-wrap gap-1.5', className)} aria-label="AWS services">
      {services.map((s) => {
        const isActive = active === s
        if (onSelect) {
          return (
            <li key={s}>
              <button
                type="button"
                onClick={() => onSelect(isActive ? null : s)}
                aria-pressed={isActive}
                title={isActive ? `Remove ${s} filter` : `Filter questions by ${s}`}
                className={cx(
                  'rounded-[4px] border px-1.5 py-0.5 text-xs font-medium transition-colors',
                  isActive
                    ? 'border-pen bg-pen-wash text-pen-dark'
                    : 'border-rule bg-sheet text-ink-soft hover:border-pen hover:text-pen-dark',
                )}
              >
                {s}
              </button>
            </li>
          )
        }
        return (
          <li key={s} className="rounded-[4px] border border-rule bg-sheet px-1.5 py-0.5 text-xs font-medium text-ink-soft">
            {s}
          </li>
        )
      })}
    </ul>
  )
}

/**
 * Plain text with two bits of markup that questions need:
 *   ```fenced code blocks``` (for IAM policies, CLI commands) and `inline code`.
 * Blank lines start a new paragraph. Everything is rendered as React nodes, never raw HTML.
 */
export function RichText({ text, className, as: Tag = 'div' }) {
  if (!text) return null
  const parts = String(text).split(/```([a-zA-Z0-9_-]*)\n?([\s\S]*?)```/g)
  const nodes = []
  for (let i = 0; i < parts.length; i += 3) {
    const plain = parts[i]
    if (plain) {
      plain
        .split(/\n\s*\n/)
        .filter((p) => p.trim())
        .forEach((p, j) => {
          nodes.push(
            <p key={`p-${i}-${j}`} className="whitespace-pre-line">
              {inlineCode(p.trim())}
            </p>,
          )
        })
    }
    if (i + 2 < parts.length) {
      const lang = parts[i + 1] || ''
      const code = parts[i + 2].replace(/\n$/, '')
      nodes.push(<CodeBlock key={`c-${i}`} lang={lang} code={code} />)
    }
  }
  return <Tag className={cx('space-y-3', className)}>{nodes}</Tag>
}

function CodeBlock({ lang, code }) {
  const [copied, setCopied] = useState(false)
  const detectedLang = lang || (looksLikeJson(code) ? 'json' : looksLikeShell(code) ? 'sh' : '')

  const copy = async () => {
    try {
      await navigator.clipboard?.writeText(code)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      /* clipboard blocked */
    }
  }

  return (
    <div className="overflow-hidden rounded-[6px] border border-[var(--color-code-border)] bg-[var(--color-code-bg)] text-[var(--color-code-fg)]">
      <div className="no-print flex items-center justify-between border-b border-white/10 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-white/60">
        <span>{detectedLang || 'code'}</span>
        <button
          type="button"
          onClick={copy}
          className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-semibold normal-case text-white/75 transition-colors hover:bg-white/10 hover:text-white"
          aria-label="Copy code"
        >
          {copied ? <Check className="size-3.5 text-[#5ce1b8]" /> : <Copy className="size-3.5" />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <pre className="overflow-x-auto px-4 py-3 font-mono text-[13px] leading-relaxed font-normal">
        <code>{highlightCode(code, detectedLang)}</code>
      </pre>
    </div>
  )
}

function looksLikeJson(code) {
  const t = code.trim()
  return (t.startsWith('{') && t.endsWith('}')) || (t.startsWith('[') && t.endsWith(']'))
}

function looksLikeShell(code) {
  return /^\s*(\$\s*)?(aws|curl|ssh|kubectl|docker|terraform|export)\b/m.test(code)
}

/** Pure-React zero-dependency syntax highlighter for JSON/IAM policies and AWS CLI snippets. */
function highlightCode(code, lang) {
  const lower = (lang || '').toLowerCase()
  if (lower === 'json' || lower === 'iam') {
    const regex = /("(?:\\.|[^"\\])*")\s*:|("(?:\\.|[^"\\])*")|\b(true|false|null)\b|(-?\d+(?:\.\d+)?)/g
    return tokenize(code, regex, (m, i) => {
      if (m[1]) return <span key={i}><span className="text-[#8ab4ff]">{m[1]}</span>:</span>
      if (m[2]) return <span key={i} className="text-[#7ee7b8]">{m[2]}</span>
      if (m[3]) return <span key={i} className="text-[#f79fc0]">{m[3]}</span>
      return <span key={i} className="text-[#ffd27d]">{m[4]}</span>
    })
  }
  if (lower === 'sh' || lower === 'bash' || lower === 'shell' || lower === 'cli' || lower === 'yaml' || lower === 'yml') {
    const regex = /(#[^\n]*)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|(--[a-zA-Z0-9_-]+)|(\b(?:aws|curl|sudo|export|docker|kubectl|terraform)\b)/g
    return tokenize(code, regex, (m, i) => {
      if (m[1]) return <span key={i} className="text-white/50 italic">{m[1]}</span>
      if (m[2]) return <span key={i} className="text-[#7ee7b8]">{m[2]}</span>
      if (m[3]) return <span key={i} className="text-[#ffd27d]">{m[3]}</span>
      return <span key={i} className="font-semibold text-[#8ab4ff]">{m[4]}</span>
    })
  }
  return code
}

function tokenize(code, regex, renderMatch) {
  const out = []
  let last = 0
  let match
  let k = 0
  while ((match = regex.exec(code)) !== null) {
    if (match.index > last) out.push(code.slice(last, match.index))
    out.push(renderMatch(match, k++))
    last = regex.lastIndex
  }
  if (last < code.length) out.push(code.slice(last))
  return out
}

function inlineCode(text) {
  const bits = text.split(/`([^`\n]+)`/g)
  if (bits.length === 1) return text
  return bits.map((b, i) =>
    i % 2 === 1 ? (
      <code key={i} className="rounded-[3px] bg-ink/[0.08] px-1 py-px font-mono text-[0.88em]">
        {b}
      </code>
    ) : (
      b
    ),
  )
}

/** A diagram or screenshot attached to the question. Opens in an in-app zoomable lightbox. */
export function QuestionImage({ src, className }) {
  const [brokenSrc, setBrokenSrc] = useState(null)
  const [open, setOpen] = useState(false)
  const [zoomed, setZoomed] = useState(false)
  const dialogRef = useRef(null)
  const broken = brokenSrc === src

  useFocusTrap(open, dialogRef, () => {
    setOpen(false)
    setZoomed(false)
  })

  if (!src) return null
  if (broken) {
    return (
      <p className={cx('flex items-center gap-2 text-sm text-muted', className)}>
        <ImageOff className="size-4" /> The image for this question couldn't be loaded.
      </p>
    )
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={cx('group relative block w-fit text-left', className)}
        aria-label="Inspect diagram full size"
        title="Click to zoom diagram"
      >
        <img
          src={src}
          alt="Diagram for this question"
          loading="lazy"
          onError={() => setBrokenSrc(src)}
          className="max-h-[360px] max-w-full rounded-[6px] border border-rule bg-sheet object-contain transition-opacity group-hover:opacity-95"
        />
        <span
          aria-hidden
          className="no-print pointer-events-none absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-[5px] bg-[#0f1324]/80 px-2 py-1 text-xs font-semibold text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
        >
          <ZoomIn className="size-3.5" /> Zoom
        </span>
      </button>

      {open && (
        <div className="no-print fixed inset-0 z-[70] flex flex-col bg-[#0f1324]/90 p-4 backdrop-blur-xs">
          <div
            ref={dialogRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-label="Question diagram zoom view"
            className="flex h-full flex-col outline-none"
          >
            <div className="flex items-center justify-between gap-3 pb-3 text-white">
              <span className="text-sm font-semibold text-white/85">Diagram preview</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setZoomed((z) => !z)}
                  className="inline-flex items-center gap-1.5 rounded-[6px] bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/20"
                >
                  {zoomed ? <ZoomOut className="size-3.5" /> : <ZoomIn className="size-3.5" />}
                  {zoomed ? 'Fit screen' : 'Actual size'}
                </button>
                <a
                  href={src}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="inline-flex items-center gap-1.5 rounded-[6px] bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/20"
                >
                  <ExternalLink className="size-3.5" /> Open original
                </a>
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false)
                    setZoomed(false)
                  }}
                  aria-label="Close diagram"
                  className="grid size-8 place-items-center rounded-[6px] bg-white/10 text-white hover:bg-white/20"
                >
                  <X className="size-4" />
                </button>
              </div>
            </div>
            <div
              className="flex flex-1 items-center justify-center overflow-auto"
              onClick={(e) => {
                if (e.target === e.currentTarget) {
                  setOpen(false)
                  setZoomed(false)
                }
              }}
            >
              <img
                src={src}
                alt="Diagram for this question"
                onClick={() => setZoomed((z) => !z)}
                className={cx(
                  'rounded-[6px] bg-white shadow-2xl transition-all',
                  zoomed ? 'max-w-none cursor-zoom-out' : 'max-h-full max-w-full cursor-zoom-in object-contain',
                )}
              />
            </div>
          </div>
        </div>
      )}
    </>
  )
}

/** Link to the AWS page that explains the topic. */
export function DocsLink({ href, className }) {
  if (!href) return null
  let host
  try {
    host = new URL(href).hostname.replace(/^www\./, '')
  } catch {
    return null
  }
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer noopener"
      className={cx('inline-flex items-center gap-1.5 text-sm font-semibold text-pen hover:underline', className)}
    >
      <BookOpen className="size-4" aria-hidden />
      Read more on {host}
    </a>
  )
}

/** Why one option is right or wrong. Sits inside the option, under its text, once answers are revealed. */
export function OptionNote({ text, tone = 'neutral' }) {
  if (!text) return null
  return (
    <span
      className={cx(
        'mt-1.5 block max-w-[64ch] text-sm font-normal leading-snug',
        tone === 'right' ? 'text-pass' : tone === 'wrong' ? 'text-omr' : 'text-ink-soft',
      )}
    >
      {text}
    </span>
  )
}
