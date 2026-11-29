import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { ClipboardList, History, LayoutDashboard, LogOut, Menu, Shield, UserRound, X } from 'lucide-react'
import { useAuth } from '../auth/AuthContext'
import { Logo, cx } from './ui'

const links = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/tests', label: 'Mock tests', icon: ClipboardList },
  { to: '/history', label: 'My attempts', icon: History },
  { to: '/profile', label: 'Profile', icon: UserRound },
]

export default function AppShell() {
  const { user, isAdmin, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [open, setOpen] = useState(false)

  // Close the mobile menu whenever the page changes.
  useEffect(() => setOpen(false), [location.pathname])

  const doLogout = () => {
    logout()
    navigate('/')
  }

  const initials = (user?.fullName || '?')
    .split(' ')
    .filter(Boolean)
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()

  const nav = (
    <nav className="space-y-0.5" aria-label="Main">
      {links.map(({ to, label, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          className={({ isActive }) =>
            cx(
              'group flex items-center gap-3 rounded-[8px] px-3 py-2.5 text-[15px] font-medium transition-colors',
              isActive ? 'bg-pen-wash text-pen-dark' : 'text-ink-soft hover:bg-ink/[0.04] hover:text-ink',
            )
          }
        >
          {({ isActive }) => (
            <>
              <Icon className={cx('size-[18px]', isActive ? 'text-pen' : 'text-muted group-hover:text-ink-soft')} />
              {label}
            </>
          )}
        </NavLink>
      ))}
      {isAdmin && (
        <NavLink
          to="/admin"
          className="flex items-center gap-3 rounded-[8px] px-3 py-2.5 text-[15px] font-medium text-omr hover:bg-omr-wash"
        >
          <Shield className="size-[18px]" />
          Admin portal
        </NavLink>
      )}
    </nav>
  )

  const account = (
    <div className="flex items-center gap-3 rounded-[10px] border border-rule bg-paper/60 p-2.5">
      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-ink text-xs font-bold text-white">{initials}</span>
      <div className="min-w-0 flex-1 leading-tight">
        <div className="truncate text-sm font-semibold">{user?.fullName}</div>
        <div className="truncate text-xs text-muted">{user?.email}</div>
      </div>
      <button
        onClick={doLogout}
        className="grid size-8 shrink-0 place-items-center rounded-[6px] text-muted transition-colors hover:bg-ink/5 hover:text-ink"
        aria-label="Log out"
        title="Log out"
      >
        <LogOut className="size-4" />
      </button>
    </div>
  )

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[256px_1fr]">
      {/* desktop sidebar */}
      <aside className="sticky top-0 hidden h-screen flex-col border-r border-rule bg-sheet px-4 py-5 lg:flex">
        <div className="px-2">
          <Logo to="/dashboard" />
        </div>
        <div className="mt-8 flex-1">{nav}</div>
        {account}
      </aside>

      {/* mobile top bar */}
      <header className="sticky top-0 z-40 flex h-14 items-center justify-between border-b border-rule bg-sheet/95 px-4 backdrop-blur lg:hidden">
        <Logo to="/dashboard" size={26} />
        <button onClick={() => setOpen(true)} className="rounded p-2" aria-label="Open menu">
          <Menu className="size-5" />
        </button>
      </header>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-ink/40" onClick={() => setOpen(false)} />
          <aside className="drawer-in absolute inset-y-0 left-0 flex w-72 flex-col bg-sheet px-4 py-5 shadow-xl">
            <div className="flex items-center justify-between px-2">
              <Logo to="/dashboard" />
              <button onClick={() => setOpen(false)} className="rounded p-1.5 text-muted" aria-label="Close menu">
                <X className="size-5" />
              </button>
            </div>
            <div className="mt-8 flex-1">{nav}</div>
            {account}
          </aside>
        </div>
      )}

      <main className="min-w-0 px-4 py-7 sm:px-8 lg:py-10">
        <div key={location.pathname} className="page-enter mx-auto max-w-6xl">
          <Outlet />
        </div>
      </main>
    </div>
  )
}
