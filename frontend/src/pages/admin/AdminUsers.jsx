import { useMemo, useState } from 'react'
import { Search } from 'lucide-react'
import { adminApi } from '../../api/endpoints'
import { useAuth } from '../../auth/AuthContext'
import { Badge, Button, ConfirmModal, ErrorState, PageSkeleton, cx, useLoad, useToast } from '../../components/ui'
import { useTitle } from '../../hooks/useTitle'
import { formatDate } from '../../lib/format'

const FILTERS = [
  ['all', 'All'],
  ['students', 'Students'],
  ['admins', 'Admins'],
  ['unverified', 'Unverified'],
]

export default function AdminUsers() {
  useTitle('Admin · Users')
  const { user: me } = useAuth()
  const toast = useToast()
  const { data, error, loading, reload, setData } = useLoad(({ signal }) => adminApi.users({ signal }), [])
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('all')
  const [pending, setPending] = useState(null)
  const [saving, setSaving] = useState(false)

  const shown = useMemo(() => {
    if (!data) return []
    const q = query.trim().toLowerCase()
    return data.filter((u) => {
      if (filter === 'admins' && u.role !== 'ADMIN') return false
      if (filter === 'students' && u.role !== 'USER') return false
      if (filter === 'unverified' && u.emailVerified) return false
      if (q && !u.fullName.toLowerCase().includes(q) && !u.email.toLowerCase().includes(q)) return false
      return true
    })
  }, [data, query, filter])

  if (loading) return <PageSkeleton />
  if (error) return <ErrorState error={error} onRetry={reload} />

  const counts = {
    all: data.length,
    students: data.filter((u) => u.role === 'USER').length,
    admins: data.filter((u) => u.role === 'ADMIN').length,
    unverified: data.filter((u) => !u.emailVerified).length,
  }

  const changeRole = async () => {
    setSaving(true)
    const role = pending.role === 'ADMIN' ? 'USER' : 'ADMIN'
    try {
      const updated = await adminApi.changeRole(pending.id, role)
      setData((list) => list.map((u) => (u.id === updated.id ? updated : u)))
      toast(role === 'ADMIN' ? `${updated.fullName} is now an admin.` : `${updated.fullName} is now a student.`)
      setPending(null)
    } catch (err) {
      toast(err.message, 'error')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div>
      <h1 className="text-3xl font-bold wide">Users</h1>
      <p className="mt-1 text-ink-soft">
        {data.length} accounts, {data.filter((u) => u.emailVerified).length} verified.
      </p>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <div className="relative w-full max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <input
            className="field pl-9"
            placeholder="Search by name or email"
            aria-label="Search users"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Filter users">
          {FILTERS.map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={filter === key}
              onClick={() => setFilter(key)}
              className={cx(
                'rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors',
                filter === key ? 'border-ink bg-ink text-paper' : 'border-rule-strong bg-sheet text-ink-soft hover:text-ink',
              )}
            >
              {label} <span className="tnum opacity-70">{counts[key]}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Mobile stacked cards */}
      <ul className="mt-4 space-y-2.5 md:hidden">
        {shown.map((u) => (
          <li key={u.id} className="panel px-4 py-3.5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="truncate font-semibold">{u.fullName}</div>
                <div className="truncate text-xs text-muted">{u.email}</div>
              </div>
              <div className="flex shrink-0 flex-wrap gap-1">
                {u.role === 'ADMIN' ? <Badge tone="fail">Admin</Badge> : <Badge>Student</Badge>}
                {!u.emailVerified && <Badge tone="fail">Unverified</Badge>}
              </div>
            </div>
            <div className="mt-2.5 flex items-center justify-between border-t border-rule pt-2.5 text-xs text-ink-soft">
              <span>
                Joined {formatDate(u.createdAt)} · <strong className="tnum">{u.attemptCount}</strong> attempts
              </span>
              {u.id !== me.id && (u.emailVerified || u.role === 'ADMIN') && (
                <Button size="sm" variant="ghost" onClick={() => setPending(u)}>
                  {u.role === 'ADMIN' ? 'Make student' : 'Make admin'}
                </Button>
              )}
            </div>
          </li>
        ))}
        {shown.length === 0 && <li className="panel px-5 py-8 text-center text-ink-soft">No users match your search.</li>}
      </ul>

      {/* Desktop table */}
      <div className="mt-4 panel hidden overflow-x-auto md:block">
        <table className="w-full text-left text-[15px]">
          <thead>
            <tr className="border-b border-rule text-sm text-ink-soft">
              <th className="px-5 py-3 font-semibold">Name</th>
              <th className="px-3 py-3 font-semibold">Email</th>
              <th className="px-3 py-3 font-semibold">Joined</th>
              <th className="px-3 py-3 text-right font-semibold">Attempts</th>
              <th className="px-3 py-3 font-semibold">Role</th>
              <th className="px-5 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-rule">
            {shown.map((u) => (
              <tr key={u.id} className="hover:bg-paper/50">
                <td className="px-5 py-3 font-semibold">{u.fullName}</td>
                <td className="px-3 py-3">
                  {u.email}
                  {!u.emailVerified && <Badge tone="fail" className="ml-2">Not verified</Badge>}
                </td>
                <td className="px-3 py-3 text-ink-soft">{formatDate(u.createdAt)}</td>
                <td className="px-3 py-3 text-right tnum">{u.attemptCount}</td>
                <td className="px-3 py-3">{u.role === 'ADMIN' ? <Badge tone="fail">Admin</Badge> : <Badge>Student</Badge>}</td>
                <td className="px-5 py-3 text-right">
                  {u.id !== me.id && (u.emailVerified || u.role === 'ADMIN') && (
                    <Button size="sm" variant="ghost" onClick={() => setPending(u)}>
                      {u.role === 'ADMIN' ? 'Make student' : 'Make admin'}
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {shown.length === 0 && <p className="px-5 py-8 text-center text-ink-soft">No users match your search.</p>}
      </div>

      <ConfirmModal
        open={Boolean(pending)}
        onClose={() => setPending(null)}
        title={pending?.role === 'ADMIN' ? `Make ${pending?.fullName} a student?` : `Make ${pending?.fullName} an admin?`}
        confirmLabel={pending?.role === 'ADMIN' ? 'Make student' : 'Make admin'}
        danger={pending?.role !== 'ADMIN'}
        loading={saving}
        onConfirm={changeRole}
      >
        {pending?.role === 'ADMIN'
          ? 'They will lose access to the admin portal.'
          : 'Admins can edit and delete certifications, tests and questions, and change other users’ roles.'}
      </ConfirmModal>
    </div>
  )
}
