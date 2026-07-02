import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api from '../../api'
import { useToastContext } from '../../context/ToastContext'

const IMAGE_BASE = 'http://localhost:5000'

export default function AdminProducts() {
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(true)
  const { showToast } = useToastContext()

  async function loadProducts() {
    setLoading(true)
    const res = await api.get('/api/products', { params: { limit: 100 } })
    setProducts(res.data.products)
    setLoading(false)
  }

  useEffect(() => { loadProducts() }, [])

  async function handleDelete(id) {
    try {
      await api.delete(`/api/products/${id}`)
      showToast('Product deleted', 'success')
      loadProducts()
    } catch {
      showToast('Could not delete product', 'error')
    }
  }

  return (
    <div className="page">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 24 }}>
        <div>
          <span className="eyebrow">Admin</span>
          <h1 style={{ margin: 0 }}>Manage Products</h1>
        </div>
        <Link to="/admin/products/add">
          <button>+ Add New Product</button>
        </Link>
      </div>

      <div className="panel" style={{ padding: 0, overflow: 'hidden' }}>
        {loading ? (
          <div style={{ padding: 48, textAlign: 'center' }}>
            <span className="spinner" />
            <p className="muted">Loading products...</p>
          </div>
        ) : (
          <table>
            <thead>
              <tr>
                <th style={{ paddingLeft: 24 }}>Product</th>
                <th>Category</th>
                <th>Price</th>
                <th>Stock</th>
                <th style={{ paddingRight: 24 }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {products.map(p => (
                <tr key={p.id}>
                  <td style={{ paddingLeft: 24 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      {p.image_url ? (
                        <img src={`${IMAGE_BASE}${p.image_url}`} alt={p.name}
                          style={{ width: 44, height: 44, borderRadius: 8, objectFit: 'cover', border: '1px solid var(--line)' }} />
                      ) : (
                        <div style={{
                          width: 44, height: 44, borderRadius: 8,
                          background: 'var(--brand-tint)', display: 'flex',
                          alignItems: 'center', justifyContent: 'center', fontSize: 18
                        }}>🛍️</div>
                      )}
                      <span style={{ fontWeight: 600 }}>{p.name}</span>
                    </div>
                  </td>
                  <td>
                    <span className="category-pill">{p.category_name}</span>
                  </td>
                  <td>
                    <span style={{ fontFamily: 'var(--font-display)', fontWeight: 600 }}>
                      ₹{Number(p.price).toLocaleString('en-IN')}
                    </span>
                  </td>
                  <td>
                    <span style={{
                      fontWeight: 700,
                      color: p.stock < 5 ? 'var(--danger)' : p.stock < 20 ? 'var(--gold)' : 'var(--brand-dark)'
                    }}>
                      {p.stock}
                      {p.stock < 5 && <span style={{ fontSize: 11, marginLeft: 4 }}>⚠ Low</span>}
                    </span>
                  </td>
                  <td style={{ paddingRight: 24 }}>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <Link to={`/admin/products/edit/${p.id}`}>
                        <button className="secondary" style={{ padding: '6px 14px', fontSize: 13 }}>Edit</button>
                      </Link>
                      <button className="danger" style={{ padding: '6px 14px', fontSize: 13 }}
                        onClick={() => handleDelete(p.id)}>Delete</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
