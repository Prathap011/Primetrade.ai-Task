import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { authApi } from '../api/client'
import { useToast } from '../components/Toast'

const requirements = [
  { test: (v) => v.length >= 8, text: 'At least 8 characters' },
  { test: (v) => /[A-Z]/.test(v), text: 'One uppercase letter' },
  { test: (v) => /[a-z]/.test(v), text: 'One lowercase letter' },
  { test: (v) => /\d/.test(v), text: 'One number' },
]

export default function Register() {
  const toast = useToast()
  const navigate = useNavigate()
  const [form, setForm] = useState({
    email: '', username: '', full_name: '', password: '', confirm: '',
  })
  const [showPw, setShowPw] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value })
    setError('')
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (form.password !== form.confirm) {
      setError('Passwords do not match')
      return
    }
    setLoading(true)
    setError('')
    try {
      await authApi.register({
        email: form.email,
        username: form.username,
        full_name: form.full_name || undefined,
        password: form.password,
      })
      toast('Account created! Please sign in.', 'success')
      navigate('/login')
    } catch (err) {
      const detail = err.response?.data
      let msg = 'Registration failed.'
      if (typeof detail === 'string') msg = detail
      else if (detail?.detail) msg = detail.detail
      else if (detail?.errors?.length) msg = detail.errors.map((e) => e.message).join('; ')
      setError(msg)
      toast(msg, 'error')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="auth-wrapper">
      <div className="auth-card">
        <div className="auth-logo">
          <h1>PrimeTrade</h1>
          <p>Create your account</p>
        </div>

        {error && <div className="alert alert-error">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
            <div className="form-group">
              <label className="form-label">Username *</label>
              <input
                name="username"
                className="form-control"
                placeholder="john_doe"
                value={form.username}
                onChange={handleChange}
                required
                minLength={3}
                maxLength={50}
                autoFocus
              />
            </div>
            <div className="form-group">
              <label className="form-label">Full Name</label>
              <input
                name="full_name"
                className="form-control"
                placeholder="John Doe"
                value={form.full_name}
                onChange={handleChange}
              />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Email *</label>
            <input
              name="email"
              type="email"
              className="form-control"
              placeholder="john@example.com"
              value={form.email}
              onChange={handleChange}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label">Password *</label>
            <div className="input-group">
              <input
                name="password"
                type={showPw ? 'text' : 'password'}
                className="form-control"
                placeholder="••••••••"
                value={form.password}
                onChange={handleChange}
                required
              />
              <button
                type="button"
                className="input-toggle"
                onClick={() => setShowPw(!showPw)}
                tabIndex={-1}
              >
                {showPw ? '🙈' : '👁️'}
              </button>
            </div>
            {form.password && (
              <div style={{ marginTop: '.5rem', display: 'flex', flexWrap: 'wrap', gap: '.35rem' }}>
                {requirements.map((r) => (
                  <span
                    key={r.text}
                    style={{
                      fontSize: '.72rem',
                      padding: '.15rem .5rem',
                      borderRadius: '999px',
                      background: r.test(form.password) ? '#d1fae5' : '#fee2e2',
                      color: r.test(form.password) ? '#065f46' : '#991b1b',
                    }}
                  >
                    {r.test(form.password) ? '✓' : '✗'} {r.text}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="form-group">
            <label className="form-label">Confirm Password *</label>
            <input
              name="confirm"
              type={showPw ? 'text' : 'password'}
              className="form-control"
              placeholder="••••••••"
              value={form.confirm}
              onChange={handleChange}
              required
            />
            {form.confirm && form.password !== form.confirm && (
              <p className="form-error">Passwords do not match</p>
            )}
          </div>

          <button
            type="submit"
            className="btn btn-primary btn-full"
            disabled={loading}
            style={{ marginTop: '0.5rem' }}
          >
            {loading ? 'Creating account…' : 'Create Account'}
          </button>
        </form>

        <p className="auth-footer">
          Already have an account? <Link to="/login">Sign in</Link>
        </p>
      </div>
    </div>
  )
}
