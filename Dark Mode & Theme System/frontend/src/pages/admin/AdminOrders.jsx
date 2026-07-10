import { useEffect, useState } from 'react'
import api from '../../api'
import { useToastContext } from '../../context/ToastContext'
import Pagination from '../../components/Pagination'

const statuses = ['Pending', 'Confirmed', 'Shipped', 'Delivered', 'Cancelled']
const statusColors = {
  Pending:   '#B87D2E',
  Confirmed: '#3B6FB6',
  Shipped:   '#7A4FB0',
  Delivered: '#1D5C42',
  Cancelled: '#B33A26'
}

export default function AdminOrders() {
  const [orders, setOrders]       = useState([])
  const [currentPage, setCurrentPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [total, setTotal]         = useState(0)
  const [loading, setLoading]     = useState(true)
  const { showToast } = useToastContext()
  const limit = 10

  async function loadOrders(page = 1) {
    setLoading(true)
    try {
      const res = await api.get('/api/orders', { params: { page, limit } })
      setOrders(res.data.orders)
      setTotal(res.data.total)
      setTotalPages(res.data.total_pages)
      setCurrentPage(page)
    } catch {
      showToast('Could not load orders', 'error')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { loadOrders(1) }, [])
  useEffect(() => { window.scrollTo({ top: 0, behavior: 'smooth' }) }, [currentPage])

  async function handleStatusChange(orderId, status) {
    try {
      await api.put(`/api/orders/${orderId}/status`, { status })
      showToast('Status updated', 'success')
      loadOrders(currentPage)
    } catch {
      showToast('Could not update status', 'error')
    }
  }

  return (
    <div className="page">
      <div style={{ marginBottom: 24 }}>
        <span className="eyebrow">Admin</span>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
          <h1 style={{ margin: 0 }}>All Orders</h1>
          {!loading && (
            <p className="muted" style={{ fontSize: 13 }}>
              <strong style={{ color: 'var(--ink)' }}>{total}</strong> total — page {currentPage} of {totalPages}
            </p>
          )}
        </div>
      </div>

      <div className="panel" style={{ padding: 0, overflow: 'hidden' }}>
        {loading ? (
          <div style={{ padding: 48, textAlign: 'center' }}>
            <span className="spinner" />
            <p className="muted">Loading orders...</p>
          </div>
        ) : orders.length === 0 ? (
          <div className="empty-state"><div className="empty-icon">📦</div><h2>No orders yet</h2></div>
        ) : (
          <table>
            <thead>
              <tr>
                <th style={{ paddingLeft: 24 }}>Order</th>
                <th>Customer</th>
                <th>Date</th>
                <th>Items</th>
                <th>Total</th>
                <th style={{ paddingRight: 24 }}>Status</th>
              </tr>
            </thead>
            <tbody>
              {orders.map(o => (
                <tr key={o.id}>
                  <td style={{ paddingLeft: 24 }}>
                    <span style={{ fontWeight: 700, color: 'var(--brand-dark)' }}>#{o.id}</span>
                  </td>
                  <td style={{ fontWeight: 500 }}>{o.customer_name}</td>
                  <td>
                    <span className="muted" style={{ fontSize: 13 }}>
                      {new Date(o.ordered_at).toLocaleDateString('en-IN', {
                        day: 'numeric', month: 'short', year: 'numeric'
                      })}
                    </span>
                  </td>
                  <td>
                    <span style={{
                      background: 'var(--bg-alt)', borderRadius: 'var(--radius-sm)',
                      padding: '2px 9px', fontSize: 12, fontWeight: 600
                    }}>
                      {o.items.length} item{o.items.length !== 1 ? 's' : ''}
                    </span>
                  </td>
                  <td>
                    <span style={{ fontWeight: 700, fontFamily: 'var(--font-display)', fontSize: 15 }}>
                      ₹{Number(o.total_amount).toLocaleString('en-IN')}
                    </span>
                  </td>
                  <td style={{ paddingRight: 24 }}>
                    <select
                      value={o.status}
                      onChange={e => handleStatusChange(o.id, e.target.value)}
                      style={{
                        width: 'auto',
                        fontWeight: 700,
                        fontSize: 12,
                        color: statusColors[o.status],
                        border: `1.5px solid ${statusColors[o.status]}30`,
                        borderRadius: 'var(--radius-sm)',
                        background: `${statusColors[o.status]}12`,
                        padding: '6px 10px'
                      }}
                    >
                      {statuses.map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {!loading && (
        <Pagination
          currentPage={currentPage}
          totalPages={totalPages}
          onPageChange={loadOrders}
        />
      )}
    </div>
  )
}
