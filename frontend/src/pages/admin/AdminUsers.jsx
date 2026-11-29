import { useMemo, useState } from 'react'
import { adminApi } from '../../api/endpoints'
import { useAuth } from '../../auth/AuthContext'
import { Badge, Button, ConfirmModal, ErrorState, PageSkeleton, useLoad, useToast } from '../../components/ui'
import { formatDate } from '../../lib/format'

export default function AdminUsers() {
  const { user: me } = useAuth()
  const toast = useToast()
  const { data, error, loading, reload, setData } = useLoad(() => adminApi.users(), [])
  const [query, setQuery] = useState('')
  const [pending, setPending] = useState(null)
  const [saving, setSaving] = useState(false)

  const shown = useMemo(() => {
    if (!data) return []
    const q = query.trim().toLowerCase()
    return q ? data.filter((u) => u.fullName.toLowerCase().includes(q) || u.email.toLowerCase().includes(q)) : data
  }, [data, query])

  if (loading) return <PageSkeleton />
  if (error) return <ErrorState error={error} onRetry={reload} />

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

      <input
        className="field mt-6 max-w-sm"
        placeholder="Search by name or email"
        aria-label="Search users"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />

      <div className="mt-4 panel overflow-x-auto">
        <table className="w-full min-w-[720px] text-left text-[15px]">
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
              <tr key={u.id}>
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
