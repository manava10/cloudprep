import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { CircleAlert, CircleCheck, Info, X } from 'lucide-react'

const ToastContext = createContext(() => {})
const DURATION = 4200

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])
  const timers = useRef(new Map())

  const dismiss = useCallback((id) => {
    const t = timers.current.get(id)
    if (t) clearTimeout(t)
    timers.current.delete(id)
    setToasts((list) => list.filter((x) => x.id !== id))
  }, [])

  const schedule = useCallback(
    (id, ms = DURATION) => {
      const existing = timers.current.get(id)
      if (existing) clearTimeout(existing)
      timers.current.set(
        id,
        setTimeout(() => dismiss(id), ms),
      )
    },
    [dismiss],
  )

  const pause = useCallback((id) => {
    const t = timers.current.get(id)
    if (t) clearTimeout(t)
    timers.current.delete(id)
  }, [])

  const push = useCallback(
    (message, tone = 'success') => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
      setToasts((list) => [...list.slice(-3), { id, message, tone }])
      schedule(id, tone === 'error' ? 5500 : DURATION)
    },
    [schedule],
  )

  useEffect(
    () => () => {
      timers.current.forEach((t) => clearTimeout(t))
      timers.current.clear()
    },
    [],
  )

  return (
    <ToastContext.Provider value={push}>
      {children}
      <div className="no-print pointer-events-none fixed bottom-4 left-1/2 z-[60] flex w-[min(92vw,440px)] -translate-x-1/2 flex-col gap-2">
        {toasts.map((t) => {
          const isError = t.tone === 'error'
          const isInfo = t.tone === 'info'
          const Icon = isError ? CircleAlert : isInfo ? Info : CircleCheck
          return (
            <div
              key={t.id}
              role={isError ? 'alert' : 'status'}
              aria-live={isError ? 'assertive' : 'polite'}
              onMouseEnter={() => pause(t.id)}
              onMouseLeave={() => schedule(t.id, 1800)}
              onFocus={() => pause(t.id)}
              onBlur={() => schedule(t.id, 1800)}
              className={`toast-in pointer-events-auto flex items-start gap-2.5 rounded-[6px] px-4 py-3 text-sm font-medium text-white shadow-lg ${
                isError ? 'bg-omr' : isInfo ? 'bg-pen-dark' : 'bg-[#1a2151]'
              }`}
            >
              <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
              <span className="min-w-0 flex-1 leading-snug">{t.message}</span>
              <button
                type="button"
                onClick={() => dismiss(t.id)}
                className="-mr-1 -mt-0.5 grid size-6 shrink-0 place-items-center rounded text-white/75 hover:bg-white/15 hover:text-white"
                aria-label="Dismiss notification"
              >
                <X className="size-3.5" />
              </button>
            </div>
          )
        })}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  return useContext(ToastContext)
}
