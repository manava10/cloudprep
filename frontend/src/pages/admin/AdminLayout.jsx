import { useRef, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { Award, LayoutDashboard, LogOut, Menu, MonitorSmartphone, UserRound, Users, X } from 'lucide-react'
import { useAuth } from '../../auth/AuthContext'
import { ThemeToggle } from '../../components/ThemeToggle'
import { Logo, cx, useFocusTrap } from '../../components/ui'

const nav = [
  { to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/admin/certifications', label: 'Certifications and tests', icon: Award },
  { to: '/admin/users', label: 'Users', icon: Users },
]

export default function AdminLayout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [openPath, setOpenPath] = useState(null)
  const open = openPath === location.pathname
  const setOpen = (next) => setOpenPath(next ? location.pathname : null)
  const drawerRef = useRef(null)

  useFocusTrap(open, drawerRef, () => setOpen(false))

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center gap-2 px-5">
        <Logo to="/admin" light />
        <span className="rounded bg-omr px-1.5 py-0.5 text-[11px] font-bold text-white">Admin</span>
      </div>
      <nav className="mt-2 flex-1 space-y-0.5 px-3" aria-label="Admin">
        {nav.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              cx(
                'flex items-center gap-2.5 rounded-[6px] px-3 py-2.5 text-[15px] font-medium transition-colors',
                isActive ? 'bg-white/15 text-white' : 'text-white/75 hover:bg-white/8 hover:text-white',
              )
            }
          >
            <Icon className="size-4.5" />
            {label}
          </NavLink>
        ))}
      </nav>
      <div className="space-y-0.5 border-t border-white/10 px-3 py-3">
        <ThemeToggle light showLabel className="w-full justify-start text-sm" />
        <NavLink to="/profile" className="flex items-center gap-2.5 rounded-[6px] px-3 py-2 text-sm text-white/75 hover:bg-white/8 hover:text-white">
          <UserRound className="size-4" /> My profile and password
        </NavLink>
        <NavLink to="/dashboard" className="flex items-center gap-2.5 rounded-[6px] px-3 py-2 text-sm text-white/75 hover:bg-white/8 hover:text-white">
          <MonitorSmartphone className="size-4" /> Student view
        </NavLink>
        <button
          type="button"
          onClick={() => (logout(), navigate('/'))}
          className="flex w-full items-center gap-2.5 rounded-[6px] px-3 py-2 text-sm text-white/75 hover:bg-white/8 hover:text-white"
        >
          <LogOut className="size-4" /> Log out
        </button>
        <div className="truncate px-3 pt-2 text-xs text-white/55">{user?.email}</div>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[260px_1fr]">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <aside className="sticky top-0 hidden h-screen bg-[#141937] text-white lg:block">{sidebar}</aside>

      <header className="sticky top-0 z-40 flex h-14 items-center justify-between bg-[#141937] px-4 text-white lg:hidden">
        <Logo to="/admin" light size={26} />
        <div className="flex items-center gap-1">
          <ThemeToggle light />
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="rounded p-2 text-white"
            aria-label="Open menu"
            aria-expanded={open}
          >
            <Menu className="size-5" />
          </button>
        </div>
      </header>

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-[#0f1324]/60" onClick={() => setOpen(false)} aria-hidden />
          <aside
            ref={drawerRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-label="Admin navigation"
            className="drawer-in absolute inset-y-0 left-0 w-72 bg-[#141937] text-white shadow-2xl outline-none"
          >
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="absolute right-3 top-4 rounded p-1 text-white/75 hover:bg-white/10 hover:text-white"
              aria-label="Close menu"
            >
              <X className="size-5" />
            </button>
            {sidebar}
          </aside>
        </div>
      )}

      <main id="main-content" tabIndex={-1} className="min-w-0 px-4 py-8 outline-none sm:px-8 lg:py-10">
        <div key={location.pathname} className="page-enter mx-auto max-w-6xl">
          <Outlet />
        </div>
      </main>
    </div>
  )
}
