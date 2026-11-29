import { useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { Award, LayoutDashboard, LogOut, Menu, MonitorSmartphone, UserRound, Users, X } from 'lucide-react'
import { useAuth } from '../../auth/AuthContext'
import { Logo, cx } from '../../components/ui'

const nav = [
  { to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/admin/certifications', label: 'Certifications and tests', icon: Award },
  { to: '/admin/users', label: 'Users', icon: Users },
]

export default function AdminLayout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [open, setOpen] = useState(false)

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
            onClick={() => setOpen(false)}
            className={({ isActive }) =>
              cx(
                'flex items-center gap-2.5 rounded-[6px] px-3 py-2.5 text-[15px] font-medium',
                isActive ? 'bg-white/12 text-white' : 'text-white/70 hover:bg-white/6 hover:text-white',
              )
            }
          >
            <Icon className="size-4.5" />
            {label}
          </NavLink>
        ))}
      </nav>
      <div className="space-y-0.5 border-t border-white/10 px-3 py-3">
        <NavLink to="/profile" className="flex items-center gap-2.5 rounded-[6px] px-3 py-2 text-sm text-white/70 hover:bg-white/6 hover:text-white">
          <UserRound className="size-4" /> My profile and password
        </NavLink>
        <NavLink to="/dashboard" className="flex items-center gap-2.5 rounded-[6px] px-3 py-2 text-sm text-white/70 hover:bg-white/6 hover:text-white">
          <MonitorSmartphone className="size-4" /> Student view
        </NavLink>
        <button
          onClick={() => (logout(), navigate('/'))}
          className="flex w-full items-center gap-2.5 rounded-[6px] px-3 py-2 text-sm text-white/70 hover:bg-white/6 hover:text-white"
        >
          <LogOut className="size-4" /> Log out
        </button>
        <div className="truncate px-3 pt-2 text-xs text-white/50">{user?.email}</div>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[260px_1fr]">
      <aside className="sticky top-0 hidden h-screen bg-ink lg:block">{sidebar}</aside>

      <div className="flex h-14 items-center justify-between bg-ink px-4 lg:hidden">
        <Logo to="/admin" light />
        <button onClick={() => setOpen(true)} className="p-2 text-white" aria-label="Open menu">
          <Menu className="size-5" />
        </button>
      </div>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-ink/50" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 bg-ink">
            <button onClick={() => setOpen(false)} className="absolute right-3 top-4 p-1 text-white/70" aria-label="Close menu">
              <X className="size-5" />
            </button>
            {sidebar}
          </aside>
        </div>
      )}

      <main className="min-w-0 px-4 py-8 sm:px-8 lg:py-10">
        <div key={location.pathname} className="page-enter mx-auto max-w-6xl">
          <Outlet />
        </div>
      </main>
    </div>
  )
}
