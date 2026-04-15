import { useEffect, useState, useCallback } from 'react'
import { tasksApi } from '../api/client'
import TaskModal from '../components/TaskModal'
import { useToast } from '../components/Toast'

const STATUS_BADGE = {
  todo: 'badge-gray',
  in_progress: 'badge-blue',
  done: 'badge-green',
  cancelled: 'badge-red',
}
const PRIORITY_BADGE = {
  low: 'badge-gray',
  medium: 'badge-blue',
  high: 'badge-yellow',
  critical: 'badge-red',
}

const STATUSES = ['', 'todo', 'in_progress', 'done', 'cancelled']
const PRIORITIES = ['', 'low', 'medium', 'high', 'critical']

export default function Tasks() {
  const toast = useToast()
  const [tasks, setTasks] = useState([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [pages, setPages] = useState(1)
  const [loading, setLoading] = useState(true)
  const [modalTask, setModalTask] = useState(undefined) // undefined=closed, null=new, obj=edit
  const [confirmDelete, setConfirmDelete] = useState(null)

  const [filters, setFilters] = useState({
    status: '',
    priority: '',
    category: '',
    search: '',
  })

  const load = useCallback(
    async (p = page) => {
      setLoading(true)
      try {
        const params = { page: p, per_page: 12 }
        if (filters.status) params.status = filters.status
        if (filters.priority) params.priority = filters.priority
        if (filters.category) params.category = filters.category
        if (filters.search) params.search = filters.search
        const { data } = await tasksApi.list(params)
        setTasks(data.items)
        setTotal(data.total)
        setPages(data.pages)
      } catch {
        toast('Failed to load tasks', 'error')
      } finally {
        setLoading(false)
      }
    },
    [page, filters]
  )

  useEffect(() => {
    load(page)
  }, [page])

  const handleFilterChange = (key, val) => {
    setFilters((prev) => ({ ...prev, [key]: val }))
    setPage(1)
  }

  const applyFilters = (e) => {
    e.preventDefault()
    setPage(1)
    load(1)
  }

  const resetFilters = () => {
    setFilters({ status: '', priority: '', category: '', search: '' })
    setPage(1)
    load(1)
  }

  const handleSave = async (formData) => {
    try {
      if (modalTask?.id) {
        await tasksApi.update(modalTask.id, formData)
        toast('Task updated successfully', 'success')
      } else {
        await tasksApi.create(formData)
        toast('Task created successfully', 'success')
      }
      setModalTask(undefined)
      load(page)
    } catch (err) {
      const msg = err.response?.data?.detail || 'Failed to save task'
      toast(msg, 'error')
    }
  }

  const handleDelete = async (id) => {
    try {
      await tasksApi.delete(id)
      toast('Task deleted', 'success')
      setConfirmDelete(null)
      load(page)
    } catch {
      toast('Failed to delete task', 'error')
    }
  }

  const formatDate = (iso) => {
    if (!iso) return null
    const d = new Date(iso)
    const now = new Date()
    const overdue = d < now
    return { label: d.toLocaleDateString(), overdue }
  }

  return (
    <main className="page">
      <div className="page-header">
        <div>
          <h1 className="page-title">My Tasks</h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '.85rem' }}>
            {total} task{total !== 1 ? 's' : ''} total
          </p>
        </div>
        <button className="btn btn-primary" onClick={() => setModalTask(null)}>
          + New Task
        </button>
      </div>

      {/* Filters */}
      <form onSubmit={applyFilters}>
        <div className="filters-bar">
          <input
            className="form-control search-input"
            placeholder="🔍 Search tasks…"
            value={filters.search}
            onChange={(e) => handleFilterChange('search', e.target.value)}
          />
          <select
            className="form-control form-select"
            value={filters.status}
            onChange={(e) => handleFilterChange('status', e.target.value)}
          >
            {STATUSES.map((s) => (
              <option key={s} value={s}>{s ? s.replace('_', ' ').toUpperCase() : 'All Status'}</option>
            ))}
          </select>
          <select
            className="form-control form-select"
            value={filters.priority}
            onChange={(e) => handleFilterChange('priority', e.target.value)}
          >
            {PRIORITIES.map((p) => (
              <option key={p} value={p}>{p ? p.toUpperCase() : 'All Priority'}</option>
            ))}
          </select>
          <input
            className="form-control"
            placeholder="Category"
            value={filters.category}
            onChange={(e) => handleFilterChange('category', e.target.value)}
          />
          <button type="submit" className="btn btn-primary btn-sm">Apply</button>
          <button type="button" className="btn btn-outline btn-sm" onClick={resetFilters}>Reset</button>
        </div>
      </form>

      {/* Task Grid */}
      {loading ? (
        <div className="loading-wrap"><div className="spinner" /></div>
      ) : tasks.length === 0 ? (
        <div className="empty-state">
          <h3>No tasks found</h3>
          <p>Try adjusting filters or create a new task.</p>
          <button className="btn btn-primary" style={{ marginTop: '1rem' }} onClick={() => setModalTask(null)}>
            + Create Task
          </button>
        </div>
      ) : (
        <div className="tasks-grid">
          {tasks.map((task) => {
            const due = formatDate(task.due_date)
            return (
              <div key={task.id} className="task-card">
                <div className="task-card-header">
                  <p className="task-title">{task.title}</p>
                </div>
                {task.description && <p className="task-desc">{task.description}</p>}
                <div className="task-meta">
                  <span className={`badge ${STATUS_BADGE[task.status]}`}>
                    {task.status.replace('_', ' ')}
                  </span>
                  <span className={`badge ${PRIORITY_BADGE[task.priority]}`}>
                    {task.priority}
                  </span>
                  {task.category && (
                    <span className="badge badge-purple">{task.category}</span>
                  )}
                </div>
                {task.tags?.length > 0 && (
                  <div style={{ display: 'flex', gap: '.35rem', flexWrap: 'wrap', marginBottom: '.5rem' }}>
                    {task.tags.map((tag) => (
                      <span
                        key={tag}
                        style={{
                          fontSize: '.72rem',
                          background: 'var(--bg)',
                          border: '1px solid var(--border)',
                          borderRadius: '999px',
                          padding: '.1rem .5rem',
                          color: 'var(--text-muted)',
                        }}
                      >
                        #{tag}
                      </span>
                    ))}
                  </div>
                )}
                {due && (
                  <p className={`task-due ${due.overdue && task.status !== 'done' ? 'overdue' : ''}`}>
                    🗓 {due.label}
                    {due.overdue && task.status !== 'done' && ' — Overdue!'}
                  </p>
                )}
                <div className="task-actions">
                  <button
                    className="btn btn-outline btn-sm"
                    onClick={() => setModalTask(task)}
                  >
                    Edit
                  </button>
                  <button
                    className="btn btn-danger btn-sm"
                    onClick={() => setConfirmDelete(task)}
                  >
                    Delete
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Pagination */}
      {pages > 1 && (
        <div className="pagination">
          <button
            className="page-btn"
            disabled={page <= 1}
            onClick={() => setPage(page - 1)}
          >
            ‹ Prev
          </button>
          {Array.from({ length: pages }, (_, i) => i + 1).map((p) => (
            <button
              key={p}
              className={`page-btn ${p === page ? 'active' : ''}`}
              onClick={() => setPage(p)}
            >
              {p}
            </button>
          ))}
          <button
            className="page-btn"
            disabled={page >= pages}
            onClick={() => setPage(page + 1)}
          >
            Next ›
          </button>
        </div>
      )}

      {/* Create / Edit Modal */}
      {modalTask !== undefined && (
        <TaskModal
          task={modalTask}
          onClose={() => setModalTask(undefined)}
          onSave={handleSave}
        />
      )}

      {/* Delete Confirmation Modal */}
      {confirmDelete && (
        <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && setConfirmDelete(null)}>
          <div className="modal" style={{ maxWidth: '400px' }}>
            <div className="modal-header">
              <h2 className="modal-title">Delete Task</h2>
              <button className="btn-icon" onClick={() => setConfirmDelete(null)}>✕</button>
            </div>
            <div className="modal-body">
              <p>
                Are you sure you want to delete{' '}
                <strong>"{confirmDelete.title}"</strong>? This action cannot be undone.
              </p>
            </div>
            <div className="modal-footer">
              <button className="btn btn-outline" onClick={() => setConfirmDelete(null)}>Cancel</button>
              <button className="btn btn-danger" onClick={() => handleDelete(confirmDelete.id)}>
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  )
}
