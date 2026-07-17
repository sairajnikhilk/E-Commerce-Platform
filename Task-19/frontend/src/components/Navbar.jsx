import { Link, useNavigate } from 'react-router-dom'
import { useCart } from '../context/CartContext'
import { useAuth } from '../context/AuthContext'
import { useTheme } from '../context/ThemeContext'
import NotificationBell from './NotificationBell'

const IMAGE_BASE = 'http://localhost:5000'

function getInitials(name = '') {
  return name
    .trim()
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map(n => n[0].toUpperCase())
    .join('')
}

export default function Navbar() {
  const { cartCount } = useCart()
  const { user, isAdmin, logout } = useAuth()
  const { theme, toggleTheme } = useTheme()
  const navigate = useNavigate()

  async function handleLogout() {
    await logout()
    navigate('/login')
  }

  return (
    <nav className="navbar">
      <Link to="/" className="brand">
        ShopApp<span className="brand-dot" />
      </Link>

      <div className="nav-links">
        <Link to="/">Home</Link>
        {user && <Link to="/orders">My Orders</Link>}
        {isAdmin && <Link to="/admin/products">Admin Products</Link>}
        {isAdmin && <Link to="/admin/orders">Admin Orders</Link>}

        <Link to="/cart" className="cart-link">
          Cart
          {cartCount > 0 && <span className="cart-badge">{cartCount}</span>}
        </Link>

        <button
          className="theme-toggle"
          onClick={toggleTheme}
          aria-label="Toggle dark mode"
          title={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
        >
          {theme === 'light' ? '🌙' : '☀️'}
        </button>

        {user ? (
          <>
            <NotificationBell />
            <Link to="/profile" className="navbar-avatar-link" title="My Profile">
              <div className="navbar-avatar">
                {user.avatar_url
                  ? <img src={`${IMAGE_BASE}${user.avatar_url}`} alt="avatar" />
                  : <span>{getInitials(user.name)}</span>}
              </div>
              <span className="user-chip">Hi, {user.name.split(' ')[0]}</span>
            </Link>
            <button className="secondary" onClick={handleLogout}>Logout</button>
          </>
        ) : (
          <>
            <Link to="/login">Login</Link>
            <Link to="/register">
              <button>Register</button>
            </Link>
          </>
        )}
      </div>
    </nav>
  )
}
