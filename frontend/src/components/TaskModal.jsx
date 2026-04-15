import { useEffect, useRef } from 'react'

const STATUSES = ['todo', 'in_progress', 'done', 'cancelled']
const PRIORITIES = ['low', 'medium', 'high', 'critical']

export default function TaskModal({ task, onClose, onSave }) {
  const isEdit = Boolean(task?.id)
  const formRef = useRef(null)

  useEffect(() => {
    const handleKey = (e) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', handleKey)
    return () => document.removeEventListener('keydown', handleKey)
  }, [onClose])

  const handleSubmit = (e) => {
    e.preventDefault()
    const fd = new FormData(formRef.current)

    const tagsRaw = fd.get('tags') || ''
    const tags = tagsRaw
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean)

    const dueDateRaw = fd.get('due_date')

    onSave({
      title: fd.get('title'),
      description: fd.get('description') || null,
      status: fd.get('status'),
      priority: fd.get('priority'),
      category: fd.get('category') || null,
      tags: tags.length ? tags : null,
      due_date: dueDateRaw ? new Date(dueDateRaw).toISOString() : null,
    })
  }

  const fmt = (iso) => {
    if (!iso) return ''
    return iso.slice(0, 16) // datetime-local format
  }

  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <div className="modal-header">
          <h2 className="modal-title">{isEdit ? 'Edit Task' : 'New Task'}</h2>
          <button className="btn-icon" onClick={onClose} aria-label="Close">✕</button>
        </div>

        <form ref={formRef} onSubmit={handleSubmit}>
          <div className="modal-body">
            <div className="form-group">
              <label className="form-label">Title *</label>
              <input
                name="title"
                className="form-control"
                defaultValue={task?.title ?? ''}
                placeholder="Task title"
                required
                maxLength={200}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Description</label>
              <textarea
                name="description"
                className="form-control"
                defaultValue={task?.description ?? ''}
                placeholder="Optional description"
                rows={3}
                style={{ resize: 'vertical' }}
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
              <div className="form-group">
                <label className="form-label">Status</label>
                <select name="status" className="form-control form-select" defaultValue={task?.status ?? 'todo'}>
                  {STATUSES.map((s) => (
                    <option key={s} value={s}>{s.replace('_', ' ').toUpperCase()}</option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Priority</label>
                <select name="priority" className="form-control form-select" defaultValue={task?.priority ?? 'medium'}>
                  {PRIORITIES.map((p) => (
                    <option key={p} value={p}>{p.toUpperCase()}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Category</label>
              <input
                name="category"
                className="form-control"
                defaultValue={task?.category ?? ''}
                placeholder="e.g. Work, Personal, Finance"
              />
            </div>

            <div className="form-group">
              <label className="form-label">Tags</label>
              <input
                name="tags"
                className="form-control"
                defaultValue={task?.tags?.join(', ') ?? ''}
                placeholder="Comma-separated: react, api, urgent"
              />
              <p className="form-hint">Separate multiple tags with commas</p>
            </div>

            <div className="form-group">
              <label className="form-label">Due Date</label>
              <input
                name="due_date"
                type="datetime-local"
                className="form-control"
                defaultValue={fmt(task?.due_date)}
              />
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-outline" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary">
              {isEdit ? 'Save Changes' : 'Create Task'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
