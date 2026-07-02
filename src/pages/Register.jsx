import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useToastContext } from '../context/ToastContext'
import { useForm } from '../hooks/useForm'

export default function Register() {
  const { register } = useAuth()
  const { showToast } = useToastContext()
  const navigate = useNavigate()

  const { values, errors, handleChange, validateForm } = useForm(
    { name: '', email: '', password: '' },
    (v) => {
      const e = {}
      if (!v.name) e.name = 'Name is required'
      if (!v.email.includes('@')) e.email = 'Valid email is required'
      if (!v.password || v.password.length < 6) e.password = 'At least 6 characters'
      return e
    }
  )

  async function handleSubmit(e) {
    e.preventDefault()
    if (!validateForm()) { showToast('Please fix the errors below', 'error'); return }
    try {
      await register(values.name, values.email, values.password)
      showToast('Account created!', 'success')
      navigate('/')
    } catch (err) {
      showToast(err.response?.data?.error || 'Registration failed', 'error')
    }
  }

  return (
    <div style={{ minHeight: 'calc(100vh - 64px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
      <div style={{ width: '100%', maxWidth: 420 }}>
        <div style={{ textAlign: 'center', marginBottom: 28 }}>
          <span className="eyebrow">Join us</span>
          <h1>Create your account</h1>
          <p className="muted" style={{ marginTop: 6 }}>Takes about 30 seconds.</p>
        </div>

        <div className="panel">
          <form onSubmit={handleSubmit}>
            <label>Full Name</label>
            <input name="name" value={values.name} onChange={handleChange} placeholder="Nikhil Patel" />
            {errors.name && <p className="error-text">{errors.name}</p>}

            <label>Email address</label>
            <input name="email" type="email" value={values.email} onChange={handleChange} placeholder="you@example.com" />
            {errors.email && <p className="error-text">{errors.email}</p>}

            <label>Password</label>
            <input type="password" name="password" value={values.password} onChange={handleChange} placeholder="At least 6 characters" />
            {errors.password && <p className="error-text">{errors.password}</p>}

            <button type="submit" style={{ width: '100%', marginTop: 20, padding: '12px' }}>Create Account</button>
          </form>
        </div>

        <p className="muted" style={{ textAlign: 'center', marginTop: 16, fontSize: 14 }}>
          Already have an account? <Link to="/login" style={{ fontWeight: 600 }}>Login</Link>
        </p>
      </div>
    </div>
  )
}
