import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'

const STORAGE_KEY = 'cloudprep.theme'
const ThemeContext = createContext({ preference: 'system', resolved: 'light', setPreference: () => {}, cycle: () => {} })

function systemDark() {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-color-scheme: dark)').matches
    : false
}

export function ThemeProvider({ children }) {
  const [preference, setPrefState] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY)
      return saved === 'light' || saved === 'dark' || saved === 'system' ? saved : 'system'
    } catch {
      return 'system'
    }
  })
  const [isSystemDark, setIsSystemDark] = useState(systemDark)

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = (e) => setIsSystemDark(e.matches)
    mq.addEventListener?.('change', onChange)
    return () => mq.removeEventListener?.('change', onChange)
  }, [])

  const resolved = preference === 'system' ? (isSystemDark ? 'dark' : 'light') : preference

  useEffect(() => {
    const root = document.documentElement
    if (resolved === 'dark') root.dataset.theme = 'dark'
    else delete root.dataset.theme
  }, [resolved])

  const setPreference = useCallback((next) => {
    setPrefState(next)
    try {
      localStorage.setItem(STORAGE_KEY, next)
    } catch {
      /* ignore storage errors */
    }
  }, [])

  const cycle = useCallback(() => {
    setPrefState((prev) => {
      const order = ['light', 'dark', 'system']
      const next = order[(order.indexOf(prev) + 1) % order.length]
      try {
        localStorage.setItem(STORAGE_KEY, next)
      } catch {
        /* ignore */
      }
      return next
    })
  }, [])

  const value = useMemo(
    () => ({ preference, resolved, setPreference, cycle }),
    [preference, resolved, setPreference, cycle],
  )

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

export function useTheme() {
  return useContext(ThemeContext)
}
