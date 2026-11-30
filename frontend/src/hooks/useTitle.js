import { useEffect } from 'react'

const DEFAULT_TITLE = 'CloudPrep: free AWS mock tests'

/** Updates document.title for the current route and restores the default on unmount. */
export function useTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} · CloudPrep` : DEFAULT_TITLE
    return () => {
      document.title = DEFAULT_TITLE
    }
  }, [title])
}
