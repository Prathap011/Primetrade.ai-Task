import { useEffect, useState, useCallback } from 'react'
import { usersApi, tasksApi } from '../api/client'
import { useToast } from '../components/Toast'

const ROLE_BADGE = { admin: 'badge-purple', user: 'badge-blue' }
const STATUS_BADGE = {
  todo: 'badge-gray', in_progress: 'badge-blue', done: 'badge-green', cancelled: 'badge-red',
}
const PRIORITY_BADGE = {
  low: 'badge-gray', medium: 'badge-blue', high: 'badge-yellow', critical: 'badge-red',
}

export default function Admin() {
  const toast = useToast()
  const [tab, setTab] = useState('users')

  // Users state
  const [users, setUsers] = useState([])
  const [userPage, setUserPage] = useState(1)
  const [userPages, setUserPages] = useState(1)
  const [userTotal, setUserTotal] = useState(0)
  const [usersLoading, setUsersLoading] = useState(true)

  // Tasks state
  const [tasks, setTasks] = useState([])
  const [taskPage, setTaskPage] = useState(1)
  const [taskPages, setTaskPages] = useState(1)
  const [taskTotal, setTaskTotal] = useState(0)
  const [tasksLoading, setTasksLoading] = useState(true)
  const [taskStatusFilter, setTaskStatusFilter] = useState('')

  const loadUsers = useCallback(async (p = userPage) => {
    setUsersLoading(true)
    try {
      const { data } = await usersApi.list(p, 15)
      setUsers(data.items)
      setUserTotal(data.total)
      setUserPages(data.pages)
    } catch {
      toast('Failed to load users', 'error')
    } finally {
      setUsersLoading(false)
    }
  }, [userPage])

  const loadTasks = useCallback(async (p = taskPage) => {
    setTasksLoading(true)
    try {
      const params = { page: p, per_page: 15 }
      if (taskStatusFilter) params.status = taskStatusFilter
      const { data } = await tasksApi.adminAll(params)
      setTasks(data.items)
      setTaskTotal(data.total)
      setTaskPages(data.pages)
    } catch {
      toast('Failed to load tasks', 'error')
    } finally {
      setTasksLoading(false)
    }
  }, [taskPage, taskStatusFilter])

  useEffect(() => { if (tab === 'users') loadUsers(userPage) }, [userPage, tab])
  useEffect(() => { if (tab === 'tasks') loadTasks(taskPage) }, [taskPage, tab, taskStatusFilter])

  const handleToggleStatus = async (userId) => {
    try {
      const { data } = await usersApi.toggleStatus(userId)
      toast(`User ${data.is_active ? 'activated' : 'deactivated'}`, 'success')
      loadUsers(userPage)
    } catch (err) {
      toast(err.response?.data?.detail || 'Failed to toggle status', 'error')
    }
  }

  const handlePromote = async (userId) => {
    try {
      await usersApi.promote(userId)
      toast('User promoted to admin', 'success')
      loadUsers(userPage)
    } catch (err) {
      toast(err.response?.data?.detail || 'Failed to promote', 'error')
    }
  }

  const handleDemote = async (userId) => {
    try {
      await usersApi.demote(userId)
      toast('User demoted to user role', 'success')
      loadUsers(userPage)
    } catch (err) {
      toast(err.response?.data?.detail || 'Failed to demote', 'error')
    }
  }

  const formatDate = (iso) =>
    iso ? new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : '—'

  return (
    <main className="page">
      <div className="page-header">
        <h1 className="page-title">Admin Panel 👑</h1>
        <div style={{ display: 'flex', gap: '.5rem' }}>
          <span className="badge badge-blue">{userTotal} users</span>
          <span className="badge badge-gray">{taskTotal} tasks</span>
        </div>
      </div>

      <div className="tabs">
        <button className={`tab-btn ${tab === 'users' ? 'active' : ''}`} onClick={() => setTab('users')}>
          👥 Users ({userTotal})
        </button>
        <button className={`tab-btn ${tab === 'tasks' ? 'active' : ''}`} onClick={() => setTab('tasks')}>
          ✅ All Tasks ({taskTotal})
        </button>
      </div>

      {/* ── Users Tab ──────────────────────────────────────────── */}
      {tab === 'users' && (
        <div className="card">
          <div className="card-body">
            {usersLoading ? (
              <div className="loading-wrap"><div className="spinner" /></div>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>User</th>
                      <th>Email</th>
                      <th>Role</th>
                      <th>Status</th>
                      <th>Joined</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map((u) => (
                      <tr key={u.id}>
                        <td>
                          <div style={{ fontWeight: 600 }}>{u.username}</div>
                          {u.full_name && (
                            <div style={{ fontSize: '.78rem', color: 'var(--text-muted)' }}>{u.full_name}</div>
                          )}
                        </td>
                        <td style={{ color: 'var(--text-muted)', fontSize: '.85rem' }}>{u.email}</td>
                        <td>
                          <span className={`badge ${ROLE_BADGE[u.role]}`}>{u.role}</span>
                        </td>
                        <td>
                          <span className={`badge ${u.is_active ? 'badge-green' : 'badge-red'}`}>
                            {u.is_active ? 'Active' : 'Inactive'}
                          </span>
                        </td>
                        <td style={{ fontSize: '.82rem', color: 'var(--text-muted)' }}>
                          {formatDate(u.created_at)}
                        </td>
                        <td>
                          <div style={{ display: 'flex', gap: '.4rem', flexWrap: 'wrap' }}>
                            <button
                              className={`btn btn-sm ${u.is_active ? 'btn-danger' : 'btn-success'}`}
                              onClick={() => handleToggleStatus(u.id)}
                              title={u.is_active ? 'Deactivate' : 'Activate'}
                            >
                              {u.is_active ? 'Deactivate' : 'Activate'}
                            </button>
                            {u.role !== 'admin' ? (
                              <button
                                className="btn btn-outline btn-sm"
                                onClick={() => handlePromote(u.id)}
                                title="Promote to Admin"
                              >
                                ↑ Admin
                              </button>
                            ) : (
                              <button
                                className="btn btn-outline btn-sm"
                                onClick={() => handleDemote(u.id)}
                                title="Demote to User"
                              >
                                ↓ User
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {userPages > 1 && (
              <div className="pagination">
                <button className="page-btn" disabled={userPage <= 1} onClick={() => setUserPage(userPage - 1)}>‹ Prev</button>
                {Array.from({ length: userPages }, (_, i) => i + 1).map((p) => (
                  <button key={p} className={`page-btn ${p === userPage ? 'active' : ''}`} onClick={() => setUserPage(p)}>{p}</button>
                ))}
                <button className="page-btn" disabled={userPage >= userPages} onClick={() => setUserPage(userPage + 1)}>Next ›</button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── Tasks Tab ──────────────────────────────────────────── */}
      {tab === 'tasks' && (
        <div className="card">
          <div className="card-body">
            <div className="filters-bar" style={{ marginBottom: '1rem' }}>
              <select
                className="form-control form-select"
                value={taskStatusFilter}
                onChange={(e) => { setTaskStatusFilter(e.target.value); setTaskPage(1); }}
              >
                <option value="">All Status</option>
                {['todo', 'in_progress', 'done', 'cancelled'].map((s) => (
                  <option key={s} value={s}>{s.replace('_', ' ').toUpperCase()}</option>
                ))}
              </select>
            </div>

            {tasksLoading ? (
              <div className="loading-wrap"><div className="spinner" /></div>
            ) : tasks.length === 0 ? (
              <div className="empty-state">
                <h3>No tasks found</h3>
                <p>No tasks match the current filter.</p>
              </div>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Title</th>
                      <th>Status</th>
                      <th>Priority</th>
                      <th>Category</th>
                      <th>Due</th>
                      <th>Created</th>
                    </tr>
                  </thead>
                  <tbody>
                    {tasks.map((t) => (
                      <tr key={t.id}>
                        <td>
                          <div style={{ fontWeight: 600 }}>{t.title}</div>
                          {t.description && (
                            <div style={{ fontSize: '.78rem', color: 'var(--text-muted)', maxWidth: '250px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {t.description}
                            </div>
                          )}
                        </td>
                        <td>
                          <span className={`badge ${STATUS_BADGE[t.status]}`}>
                            {t.status.replace('_', ' ')}
                          </span>
                        </td>
                        <td>
                          <span className={`badge ${PRIORITY_BADGE[t.priority]}`}>
                            {t.priority}
                          </span>
                        </td>
                        <td style={{ color: 'var(--text-muted)', fontSize: '.85rem' }}>
                          {t.category || '—'}
                        </td>
                        <td style={{ fontSize: '.82rem', color: 'var(--text-muted)' }}>
                          {formatDate(t.due_date)}
                        </td>
                        <td style={{ fontSize: '.82rem', color: 'var(--text-muted)' }}>
                          {formatDate(t.created_at)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {taskPages > 1 && (
              <div className="pagination">
                <button className="page-btn" disabled={taskPage <= 1} onClick={() => setTaskPage(taskPage - 1)}>‹ Prev</button>
                {Array.from({ length: taskPages }, (_, i) => i + 1).map((p) => (
                  <button key={p} className={`page-btn ${p === taskPage ? 'active' : ''}`} onClick={() => setTaskPage(p)}>{p}</button>
                ))}
                <button className="page-btn" disabled={taskPage >= taskPages} onClick={() => setTaskPage(taskPage + 1)}>Next ›</button>
              </div>
            )}
          </div>
        </div>
      )}
    </main>
  )
}
