import { useEffect, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { ClipboardList, History, LayoutDashboard, LogOut, Menu, Search, Shield, Sparkles, UserRound, X } from 'lucide-react'
import { useAuth } from '../auth/AuthContext'
import { CommandPalette } from './InteractiveBits'
import { ThemeToggle } from './ThemeToggle'
import { Logo, cx, useFocusTrap } from './ui'

const links = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/tests', label: 'Mock tests', icon: ClipboardList },
  { to: '/study', label: 'Study Studio', icon: Sparkles },
  { to: '/history', label: 'My attempts', icon: History },
  { to: '/profile', label: 'Profile', icon: UserRound },
]

export default function AppShell() {
  const { user, isAdmin, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [openPath, setOpenPath] = useState(null)
  const [paletteOpen, setPaletteOpen] = useState(false)
  const open = openPath === location.pathname
  const setOpen = (next) => setOpenPath(next ? location.pathname : null)
  const drawerRef = useRef(null)

  useFocusTrap(open, drawerRef, () => setOpen(false))

  // Global Cmd+K / Ctrl+K shortcut for Command Palette
  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setPaletteOpen((v) => !v)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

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
    <div className="space-y-4">
      <button
        type="button"
        onClick={() => {
          setOpen(false)
          setPaletteOpen(true)
        }}
        className="flex w-full items-center gap-2.5 rounded-[8px] border border-rule-strong bg-paper/70 px-3 py-2 text-sm text-muted transition-colors hover:border-pen hover:text-ink"
      >
        <Search className="size-4 shrink-0" aria-hidden />
        <span className="flex-1 text-left">Quick jump...</span>
        <kbd className="rounded border border-rule bg-sheet px-1.5 py-0.5 font-mono text-[10px] font-semibold">⌘K</kbd>
      </button>

      <nav className="space-y-0.5" aria-label="Main">
        {links.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              cx(
                'group flex items-center gap-3 rounded-[8px] px-3 py-2.5 text-[15px] font-medium transition-colors',
                isActive ? 'bg-pen-wash text-pen-dark font-semibold' : 'text-ink-soft hover:bg-ink/[0.04] hover:text-ink',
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
    </div>
  )

  const account = (
    <div className="space-y-2">
      <div className="flex items-center justify-between px-1">
        <span className="text-xs font-medium text-muted">Appearance</span>
        <ThemeToggle />
      </div>
      <div className="flex items-center gap-3 rounded-[10px] border border-rule bg-paper/60 p-2.5">
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-ink text-xs font-bold text-paper">{initials}</span>
        <div className="min-w-0 flex-1 leading-tight">
          <div className="truncate text-sm font-semibold">{user?.fullName}</div>
          <div className="truncate text-xs text-muted">{user?.email}</div>
        </div>
        <button
          type="button"
          onClick={doLogout}
          className="grid size-8 shrink-0 place-items-center rounded-[6px] text-muted transition-colors hover:bg-ink/5 hover:text-ink"
          aria-label="Log out"
          title="Log out"
        >
          <LogOut className="size-4" />
        </button>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[260px_1fr]">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      {/* desktop sidebar */}
      <aside className="no-print sticky top-0 hidden h-screen flex-col border-r border-rule bg-sheet px-4 py-5 lg:flex">
        <div className="px-2">
          <Logo to="/dashboard" />
        </div>
        <div className="mt-6 flex-1">{nav}</div>
        {account}
      </aside>

      {/* mobile top bar */}
      <header className="no-print sticky top-0 z-40 flex h-14 items-center justify-between border-b border-rule bg-sheet/95 px-4 backdrop-blur lg:hidden">
        <Logo to="/dashboard" size={26} />
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            className="grid size-9 place-items-center rounded-[6px] text-ink-soft hover:bg-ink/5 hover:text-ink"
            aria-label="Open command palette"
          >
            <Search className="size-4" />
          </button>
          <ThemeToggle />
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="rounded p-2 text-ink"
            aria-label="Open menu"
            aria-expanded={open}
          >
            <Menu className="size-5" />
          </button>
        </div>
      </header>
      {open && (
        <div className="no-print fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-[#0f1324]/55" onClick={() => setOpen(false)} aria-hidden />
          <aside
            ref={drawerRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-label="Navigation menu"
            className="drawer-in absolute inset-y-0 left-0 flex w-72 flex-col bg-sheet px-4 py-5 shadow-xl outline-none"
          >
            <div className="flex items-center justify-between px-2">
              <Logo to="/dashboard" />
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded p-1.5 text-muted hover:text-ink"
                aria-label="Close menu"
              >
                <X className="size-5" />
              </button>
            </div>
            <div className="mt-6 flex-1">{nav}</div>
            {account}
          </aside>
        </div>
      )}

      <main id="main-content" tabIndex={-1} className="min-w-0 px-4 py-7 outline-none sm:px-8 lg:py-10">
        <div key={location.pathname} className="page-enter mx-auto max-w-6xl">
          <Outlet />
        </div>
      </main>

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </div>
  )
}
