import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { setUnauthorizedHandler, tokenStore } from '../api/client'
import { authApi } from '../api/endpoints'
import { clearCache, useToast } from '../components/ui'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const toast = useToast()
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(() => Boolean(tokenStore.get()))
  const [authError, setAuthError] = useState(null)
  const expiryNotified = useRef(false)

  const logout = useCallback(() => {
    tokenStore.clear()
    clearCache() // don't show one user's cached data to the next person on this browser
    setUser(null)
    setAuthError(null)
  }, [])

  // Called after login, email verification or password reset.
  const signIn = useCallback(({ token, user }) => {
    expiryNotified.current = false
    tokenStore.set(token)
    setAuthError(null)
    setUser(user)
  }, [])

  const fetchMe = useCallback(() => {
    return authApi
      .me()
      .then((u) => {
        expiryNotified.current = false
        setUser(u)
      })
      .catch((err) => {
        // Only drop credentials when the server rejects the token; keep them on transient network errors.
        if (err?.status === 401 || err?.status === 403) {
          logout()
        } else {
          setAuthError(err)
        }
      })
      .finally(() => setLoading(false))
  }, [logout])

  const retryAuth = useCallback(() => {
    if (!tokenStore.get()) {
      setLoading(false)
      return
    }
    setLoading(true)
    setAuthError(null)
    fetchMe()
  }, [fetchMe])

  useEffect(() => {
    setUnauthorizedHandler(() => {
      logout()
      if (!expiryNotified.current) {
        expiryNotified.current = true
        toast('Your session expired. Please log in again.', 'error')
      }
    })
    if (!tokenStore.get()) return
    fetchMe()
  }, [logout, fetchMe, toast])

  const value = useMemo(
    () => ({
      user,
      setUser,
      loading,
      authError,
      retryAuth,
      signIn,
      logout,
      isAdmin: user?.role === 'ADMIN',
    }),
    [user, loading, authError, retryAuth, signIn, logout],
  )
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
