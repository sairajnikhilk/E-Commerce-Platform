import { createContext, useContext, useState, useEffect } from 'react'
import api from '../api'

const AuthContext = createContext()

function storeTokens({ access_token, refresh_token }) {
  localStorage.setItem('access_token', access_token)
  localStorage.setItem('refresh_token', refresh_token)
}

function clearTokens() {
  localStorage.removeItem('access_token')
  localStorage.removeItem('refresh_token')
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  // On app load: if a token exists, ask the API who we are instead of
  // trusting anything stored client-side. This also means a page refresh
  // no longer kicks the user back to /login.
  useEffect(() => {
    const token = localStorage.getItem('access_token')
    if (!token) {
      setLoading(false)
      return
    }
    api.get('/api/me')
      .then(res => setUser(res.data))
      .catch(() => {
        clearTokens()
        setUser(null)
      })
      .finally(() => setLoading(false))
  }, [])

  async function login(email, password) {
    const res = await api.post('/api/login', { email, password })
    storeTokens(res.data)
    setUser(res.data.user)
    return res.data.user
  }

  async function register(name, email, password) {
    const res = await api.post('/api/register', { name, email, password })
    storeTokens(res.data)
    setUser(res.data.user)
    return res.data.user
  }

  async function logout() {
    try {
      await api.get('/api/logout') // revokes the current token server-side
    } catch {
      // even if the network call fails, still clear the client session
    }
    clearTokens()
    setUser(null)
  }

  // Merges partial updates (new name, new avatar_url, etc.) into the
  // current user object. Any component that changes profile data calls
  // this so the Navbar (and anywhere else reading `user`) updates
  // instantly — no page refresh, no refetch needed.
  function updateUser(updates) {
    setUser(prev => (prev ? { ...prev, ...updates } : prev))
  }

  const isAdmin = user?.role === 'admin'

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, updateUser, isAdmin }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)
