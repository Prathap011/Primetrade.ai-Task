import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { tasksApi } from '../api/client'
import { useToast } from '../components/Toast'

const PRIORITY_BADGE = {
  low: 'badge-gray',
  medium: 'badge-blue',
  high: 'badge-yellow',
  critical: 'badge-red',
}

const STATUS_BADGE = {
  todo: 'badge-gray',
  in_progress: 'badge-blue',
  done: 'badge-green',
  cancelled: 'badge-red',
}

export default function Dashboard() {
  const { user } = useAuth()
  const toast = useToast()
  const [stats, setStats] = useState(null)
  const [recent, setRecent] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const load = async () => {
      try {
        const [statsRes, tasksRes] = await Promise.all([
          tasksApi.stats(),
          tasksApi.list({ per_page: 5, page: 1 }),
        ])
        setStats(statsRes.data)
        setRecent(tasksRes.data.items)
      } catch {
        toast('Failed to load dashboard data', 'error')
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  const formatDate = (iso) => {
    if (!iso) return '—'
    return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
  }

  if (loading) {
    return (
      <div className="loading-wrap">
        <div className="spinner" />
      </div>
    )
  }

  return (
    <main className="page">
      <div className="page-header">
        <div>
          <h1 className="page-title">
            Welcome back, {user?.full_name || user?.username}! 👋
          </h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '.9rem', marginTop: '.25rem' }}>
            {user?.email} &bull; Role:{' '}
            <span
              className={`badge ${user?.role === 'admin' ? 'badge-purple' : 'badge-blue'}`}
              style={{ verticalAlign: 'middle' }}
            >
              {user?.role}
            </span>
          </p>
        </div>
        <Link to="/tasks" className="btn btn-primary">+ New Task</Link>
      </div>

      {/* Stats */}
      {stats && (
        <div className="stats-grid">
          <div className="stat-card">
            <div className="stat-num stat-blue">{stats.total}</div>
            <div className="stat-label">Total Tasks</div>
          </div>
          <div className="stat-card">
            <div className="stat-num stat-gray">{stats.todo}</div>
            <div className="stat-label">To Do</div>
          </div>
          <div className="stat-card">
            <div className="stat-num stat-yellow">{stats.in_progress}</div>
            <div className="stat-label">In Progress</div>
          </div>
          <div className="stat-card">
            <div className="stat-num stat-green">{stats.done}</div>
            <div className="stat-label">Completed</div>
          </div>
          <div className="stat-card">
            <div className="stat-num stat-gray">{stats.cancelled}</div>
            <div className="stat-label">Cancelled</div>
          </div>
          <div className="stat-card">
            <div className="stat-num stat-red">{stats.overdue}</div>
            <div className="stat-label">Overdue</div>
          </div>
        </div>
      )}

      {/* Progress bar */}
      {stats && stats.total > 0 && (
        <div className="card" style={{ marginBottom: '1.5rem' }}>
          <div className="card-body">
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '.5rem' }}>
              <span style={{ fontSize: '.85rem', fontWeight: 600 }}>Completion Progress</span>
              <span style={{ fontSize: '.85rem', color: 'var(--text-muted)' }}>
                {stats.done} / {stats.total} done ({Math.round((stats.done / stats.total) * 100)}%)
              </span>
            </div>
            <div style={{ background: 'var(--border)', borderRadius: '999px', height: '10px', overflow: 'hidden' }}>
              <div
                style={{
                  width: `${(stats.done / stats.total) * 100}%`,
                  background: 'var(--success)',
                  height: '100%',
                  borderRadius: '999px',
                  transition: 'width .5s ease',
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Recent Tasks */}
      <div className="card">
        <div className="card-body">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
            <h2 style={{ fontSize: '1rem', fontWeight: 700 }}>Recent Tasks</h2>
            <Link to="/tasks" style={{ fontSize: '.85rem', color: 'var(--primary)', textDecoration: 'none', fontWeight: 600 }}>
              View all →
            </Link>
          </div>

          {recent.length === 0 ? (
            <div className="empty-state">
              <h3>No tasks yet</h3>
              <p>Create your first task to get started.</p>
              <Link to="/tasks" className="btn btn-primary" style={{ marginTop: '1rem' }}>
                + Create Task
              </Link>
            </div>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Title</th>
                    <th>Status</th>
                    <th>Priority</th>
                    <th>Due Date</th>
                  </tr>
                </thead>
                <tbody>
                  {recent.map((t) => (
                    <tr key={t.id}>
                      <td style={{ fontWeight: 500 }}>{t.title}</td>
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
                      <td style={{ color: 'var(--text-muted)' }}>{formatDate(t.due_date)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </main>
  )
}
