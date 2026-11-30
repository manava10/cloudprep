import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from './AuthContext'
import { Button, ErrorState, PageSpinner } from '../components/ui'

function SessionRecovery({ error, onRetry, onLogout }) {
  return (
    <div className="mx-auto max-w-lg px-4 py-20">
      <ErrorState error={error} onRetry={onRetry} />
      <div className="mt-4 text-center">
        <Button variant="ghost" onClick={onLogout}>
          Sign out instead
        </Button>
      </div>
    </div>
  )
}

export function RequireAuth() {
  const { user, loading, authError, retryAuth, logout } = useAuth()
  const location = useLocation()
  if (loading) return <PageSpinner />
  if (authError && !user) return <SessionRecovery error={authError} onRetry={retryAuth} onLogout={logout} />
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  return <Outlet />
}

export function RequireAdmin() {
  const { user, loading, isAdmin, authError, retryAuth, logout } = useAuth()
  if (loading) return <PageSpinner />
  if (authError && !user) return <SessionRecovery error={authError} onRetry={retryAuth} onLogout={logout} />
  if (!user) return <Navigate to="/login" replace />
  if (!isAdmin) return <Navigate to="/dashboard" replace />
  return <Outlet />
}

/** Login/register pages: send signed-in users to their home. */
export function GuestOnly() {
  const { user, loading, isAdmin } = useAuth()
  if (loading) return <PageSpinner />
  if (user) return <Navigate to={isAdmin ? '/admin' : '/dashboard'} replace />
  return <Outlet />
}
