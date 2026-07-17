import { createContext, useContext, useEffect, useState, useRef } from 'react'
import { io } from 'socket.io-client'
import { useAuth } from './AuthContext'
import api from '../api'

const SocketContext = createContext()

export function SocketProvider({ children }) {
  const { user } = useAuth()
  const [socket, setSocket] = useState(null)
  const [notifications, setNotifications] = useState([])
  const [unreadCount, setUnreadCount] = useState(0)
  const socketRef = useRef(null)

  // ---------------- Load existing notifications on mount / login ----------------
  // This is what makes notifications survive a page refresh: the socket
  // itself has no memory of past events, so we fetch history from the
  // REST endpoint instead of relying on the live connection for it.
  useEffect(() => {
    if (!user) {
      setNotifications([])
      setUnreadCount(0)
      return
    }
    api.get('/api/notifications')
      .then(res => {
        setNotifications(res.data)
        setUnreadCount(res.data.filter(n => !n.is_read).length)
      })
      .catch(() => {})
  }, [user])

  // ---------------- Open the socket connection ----------------
  useEffect(() => {
    if (!user) {
      if (socketRef.current) {
        socketRef.current.disconnect()
        socketRef.current = null
        setSocket(null)
      }
      return
    }

    const s = io('http://localhost:5000')
    socketRef.current = s
    setSocket(s)

    s.on('connect', () => {
      s.emit('join', { user_id: user.id, role: user.role })
    })

    s.on('new_notification', (data) => {
      setNotifications(prev => [
        { ...data, id: `live_${Date.now()}`, is_read: false },
        ...prev
      ].slice(0, 10))
      setUnreadCount(c => c + 1)
    })

    return () => {
      s.disconnect()
      socketRef.current = null
    }
  }, [user])

  async function markAsRead(id) {
    setNotifications(prev =>
      prev.map(n => (n.id === id ? { ...n, is_read: true } : n))
    )
    setUnreadCount(c => Math.max(0, c - 1))

    // Only persist to the backend for real (non-live-only) notification ids
    if (typeof id === 'number') {
      try { await api.put(`/api/notifications/${id}/read`) } catch {}
    }
  }

  async function markAllAsRead() {
    setNotifications(prev => prev.map(n => ({ ...n, is_read: true })))
    setUnreadCount(0)
    try { await api.put('/api/notifications/read-all') } catch {}
  }

  return (
    <SocketContext.Provider value={{
      socket, notifications, unreadCount, markAsRead, markAllAsRead
    }}>
      {children}
    </SocketContext.Provider>
  )
}

export const useSocket = () => useContext(SocketContext)
