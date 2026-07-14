import axios from 'axios'

const BASE_URL = 'http://localhost:5000'

const api = axios.create({
  baseURL: BASE_URL
  // no withCredentials/cookies anymore — JWT travels in the Authorization header
})

// ---------------- Request interceptor: attach access token ----------------
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('access_token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

// ---------------- Response interceptor: auto-refresh on 401 ----------------
// If a request comes back 401 (expired access token), silently use the
// refresh token to get a new access token and retry the original request
// exactly once. If the refresh itself fails, the session is truly over.
let isRefreshing = false
let pendingQueue = []

function resolveQueue(error, token = null) {
  pendingQueue.forEach(({ resolve, reject }) => {
    if (error) reject(error)
    else resolve(token)
  })
  pendingQueue = []
}

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config
    const status = error.response?.status

    // Don't try to "refresh" the refresh call itself, and don't loop forever
    const isAuthRoute =
      original?.url?.includes('/api/login') ||
      original?.url?.includes('/api/register') ||
      original?.url?.includes('/api/refresh')

    if (status === 401 && !original._retry && !isAuthRoute) {
      if (isRefreshing) {
        // Another request already triggered a refresh — wait for it
        return new Promise((resolve, reject) => {
          pendingQueue.push({ resolve, reject })
        }).then((newToken) => {
          original.headers.Authorization = `Bearer ${newToken}`
          return api(original)
        })
      }

      original._retry = true
      isRefreshing = true

      try {
        const refreshToken = localStorage.getItem('refresh_token')
        if (!refreshToken) throw new Error('No refresh token available')

        const res = await axios.post(
          `${BASE_URL}/api/refresh`,
          {},
          { headers: { Authorization: `Bearer ${refreshToken}` } }
        )

        const newAccessToken = res.data.access_token
        localStorage.setItem('access_token', newAccessToken)

        resolveQueue(null, newAccessToken)
        original.headers.Authorization = `Bearer ${newAccessToken}`
        return api(original)
      } catch (refreshError) {
        resolveQueue(refreshError, null)
        localStorage.removeItem('access_token')
        localStorage.removeItem('refresh_token')
        window.location.href = '/login'
        return Promise.reject(refreshError)
      } finally {
        isRefreshing = false
      }
    }

    return Promise.reject(error)
  }
)

export default api
