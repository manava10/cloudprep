import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from './AuthContext'
import { PageSpinner } from '../components/ui'

export function RequireAuth() {
  const { user, loading } = useAuth()
  const location = useLocation()
  if (loading) return <PageSpinner />
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  return <Outlet />
}

export function RequireAdmin() {
  const { user, loading, isAdmin } = useAuth()
  if (loading) return <PageSpinner />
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
