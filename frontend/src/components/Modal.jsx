import { useEffect, useId, useRef } from 'react'
import { X } from 'lucide-react'

const FOCUSABLE =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'

/**
 * Traps Tab/Shift+Tab focus inside `containerRef`, handles Escape, locks body scroll,
 * and restores focus to the trigger element when closed.
 */
export function useFocusTrap(open, containerRef, onClose) {
  const onCloseRef = useRef(onClose)
  useEffect(() => {
    onCloseRef.current = onClose
  }, [onClose])

  useEffect(() => {
    if (!open) return
    const prev = document.activeElement
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    // Move focus inside the container if it isn't already there.
    const el = containerRef.current
    if (el && !el.contains(document.activeElement)) {
      el.focus()
    }

    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        onCloseRef.current?.()
        return
      }
      if (e.key !== 'Tab' || !containerRef.current) return
      const nodes = [...containerRef.current.querySelectorAll(FOCUSABLE)].filter(
        (n) => n.offsetParent !== null || n === document.activeElement,
      )
      if (!nodes.length) {
        e.preventDefault()
        containerRef.current.focus()
        return
      }
      const first = nodes[0]
      const last = nodes[nodes.length - 1]
      if (e.shiftKey) {
        if (document.activeElement === first || document.activeElement === containerRef.current) {
          e.preventDefault()
          last.focus()
        }
      } else if (document.activeElement === last) {
        e.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prevOverflow
      prev?.focus?.()
    }
  }, [open, containerRef])
}

export function Modal({ open, onClose, title, children, footer, wide = false, maxWidth }) {
  const ref = useRef(null)
  const titleId = useId()
  useFocusTrap(open, ref, onClose)

  if (!open) return null
  const widthClass = maxWidth || (wide ? 'max-w-3xl' : 'max-w-md')

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-[#0f1324]/55 p-4 backdrop-blur-[1px] sm:items-center">
      <div className="absolute inset-0" onClick={onClose} aria-hidden />
      <div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        className={`panel relative my-8 w-full shadow-xl outline-none ${widthClass}`}
      >
        {title && (
          <div className="flex items-center justify-between border-b border-rule px-5 py-4">
            <h2 id={titleId} className="text-lg font-bold">
              {title}
            </h2>
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="rounded p-1 text-muted hover:bg-ink/5 hover:text-ink"
                aria-label="Close"
              >
                <X className="size-5" />
              </button>
            )}
          </div>
        )}
        <div className="px-5 py-5">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-rule px-5 py-3.5">{footer}</div>}
      </div>
    </div>
  )
}
