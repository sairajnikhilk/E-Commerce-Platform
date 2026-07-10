import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useToastContext } from '../context/ToastContext'
import { useForm } from '../hooks/useForm'

export default function Login() {
  const { login } = useAuth()
  const { showToast } = useToastContext()
  const navigate = useNavigate()

  const { values, errors, handleChange, validateForm } = useForm(
    { email: '', password: '' },
    (v) => {
      const e = {}
      if (!v.email.includes('@')) e.email = 'Valid email is required'
      if (!v.password) e.password = 'Password is required'
      return e
    }
  )

  async function handleSubmit(e) {
    e.preventDefault()
    if (!validateForm()) { showToast('Please fix the errors below', 'error'); return }
    try {
      await login(values.email, values.password)
      showToast('Welcome back!', 'success')
      navigate('/')
    } catch (err) {
      showToast(err.response?.data?.error || 'Login failed', 'error')
    }
  }

  return (
    <div style={{ minHeight: 'calc(100vh - 64px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
      <div style={{ width: '100%', maxWidth: 420 }}>
        <div style={{ textAlign: 'center', marginBottom: 28 }}>
          <span className="eyebrow">Welcome back</span>
          <h1>Login to ShopApp</h1>
          <p className="muted" style={{ marginTop: 6 }}>Good to see you again.</p>
        </div>

        <div className="panel">
          <form onSubmit={handleSubmit}>
            <label>Email address</label>
            <input name="email" type="email" value={values.email} onChange={handleChange} placeholder="you@example.com" />
            {errors.email && <p className="error-text">{errors.email}</p>}

            <label>Password</label>
            <input type="password" name="password" value={values.password} onChange={handleChange} placeholder="Your password" />
            {errors.password && <p className="error-text">{errors.password}</p>}

            <button type="submit" style={{ width: '100%', marginTop: 20, padding: '12px' }}>Login</button>
          </form>
        </div>

        <p className="muted" style={{ textAlign: 'center', marginTop: 16, fontSize: 14 }}>
          No account? <Link to="/register" style={{ fontWeight: 600 }}>Register here</Link>
        </p>
      </div>
    </div>
  )
}
