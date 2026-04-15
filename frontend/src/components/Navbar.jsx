import { Link, useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

export default function Navbar() {
  const { user, logout, isAdmin, loading } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  const handleLogout = async () => {
    await logout()
    navigate('/login')
  }

  const isActive = (path) => location.pathname === path ? 'nav-link active' : 'nav-link'

  if (loading) return null

  return (
    <nav className="navbar">
      <div className="navbar-inner">
        <Link to="/" className="navbar-brand">
          Prime<span>Trade</span>
        </Link>

        {user ? (
          <>
            <div className="navbar-links">
              <Link to="/dashboard" className={isActive('/dashboard')}>Dashboard</Link>
              <Link to="/tasks" className={isActive('/tasks')}>Tasks</Link>
              {isAdmin && (
                <Link to="/admin" className={isActive('/admin')}>
                  Admin <span className="nav-badge">⚡</span>
                </Link>
              )}
            </div>
            <div className="navbar-user">
              <span className="user-pill">
                {user.role === 'admin' ? '👑 ' : '👤 '}
                {user.username}
              </span>
              <button className="btn-logout" onClick={handleLogout}>
                Logout
              </button>
            </div>
          </>
        ) : (
          <div className="navbar-links">
            <Link to="/login" className={isActive('/login')}>Login</Link>
            <Link to="/register" className={isActive('/register')}>Register</Link>
          </div>
        )}
      </div>
    </nav>
  )
}
