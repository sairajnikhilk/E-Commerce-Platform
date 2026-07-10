import { useEffect, useState, useCallback } from 'react'
import { useSearchParams } from 'react-router-dom'
import api from '../api'
import ProductCard from '../components/ProductCard'
import Pagination from '../components/Pagination'
import { useDebounce } from '../hooks/useDebounce'

function SkeletonCard() {
  return (
    <div className="skeleton-card">
      <div className="skel skel-img" />
      <div className="skel-body">
        <div className="skel skel-pill" />
        <div className="skel skel-title" />
        <div className="skel skel-title-2" />
        <div className="skel skel-price" />
        <div className="skel skel-btn" />
      </div>
    </div>
  )
}

export default function Home() {
  const [searchParams, setSearchParams] = useSearchParams()

  const [search, setSearch]     = useState(searchParams.get('search') || '')
  const [category, setCategory] = useState(searchParams.get('category') || '')
  const [sort, setSort]         = useState(searchParams.get('sort') || '')
  const [limit, setLimit]       = useState(Number(searchParams.get('limit')) || 8)
  const [currentPage, setCurrentPage] = useState(Number(searchParams.get('page')) || 1)

  const [products, setProducts]   = useState([])
  const [categories, setCategories] = useState([])
  const [total, setTotal]         = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [loading, setLoading]     = useState(true)
  const [isTyping, setIsTyping]   = useState(false)

  const debouncedSearch = useDebounce(search, 300)

  // show the mini spinner while the user is typing but debounce hasn't fired yet
  useEffect(() => {
    if (search !== debouncedSearch) setIsTyping(true)
    else setIsTyping(false)
  }, [search, debouncedSearch])

  // reset to page 1 whenever filters change
  useEffect(() => { setCurrentPage(1) }, [debouncedSearch, category, sort, limit])

  // sync state → URL (bookmarkable pages)
  useEffect(() => {
    const p = {}
    if (currentPage > 1)   p.page     = currentPage
    if (debouncedSearch)   p.search   = debouncedSearch
    if (category)          p.category = category
    if (sort)              p.sort     = sort
    if (limit !== 8)       p.limit    = limit
    setSearchParams(p, { replace: true })
  }, [currentPage, debouncedSearch, category, sort, limit])

  useEffect(() => {
    api.get('/api/categories').then(r => setCategories(r.data))
  }, [])

  const fetchProducts = useCallback(async () => {
    setLoading(true)
    try {
      const res = await api.get('/api/products', {
        params: { page: currentPage, limit, search: debouncedSearch, category, sort }
      })
      setProducts(res.data.products)
      setTotal(res.data.total)
      setTotalPages(res.data.total_pages)
    } catch (e) {
      console.error(e)
    } finally {
      setLoading(false)
    }
  }, [currentPage, limit, debouncedSearch, category, sort])

  useEffect(() => { fetchProducts() }, [fetchProducts])

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [currentPage])

  function clearAll() { setSearch(''); setCategory(''); setSort('') }

  const hasFilters = search || category || sort
  const categoryName = categories.find(c => String(c.id) === String(category))?.name

  return (
    <div className="page">

      {/* ── Page heading ── */}
      <div style={{ marginBottom: 28 }}>
        <span className="eyebrow">Our catalog</span>
        <h1>Shop everything</h1>
      </div>

      {/* ── Filters bar ── */}
      <div className="filters-bar">
        {/* Search */}
        <div className="search-wrap">
          <svg className="search-icon" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
            <circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/>
          </svg>
          <input
            className="search-input"
            placeholder="Search products..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
          {isTyping && (
            <span className="search-searching">
              <span className="search-spinner" />
            </span>
          )}
          {search && !isTyping && (
            <button className="search-clear" onClick={() => setSearch('')}>✕</button>
          )}
        </div>

        {/* Category */}
        <select value={category} onChange={e => setCategory(e.target.value)}>
          <option value="">All Categories</option>
          {categories.map(c => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>

        {/* Sort */}
        <select value={sort} onChange={e => setSort(e.target.value)}>
          <option value="">Sort by</option>
          <option value="price_asc">Price: Low → High</option>
          <option value="price_desc">Price: High → Low</option>
          <option value="newest">Newest first</option>
        </select>
      </div>

      {/* ── Active filter pills ── */}
      {hasFilters && (
        <div className="filter-pills">
          {search && (
            <span className="filter-pill">
              Search: "{search}"
              <button onClick={() => setSearch('')}>✕</button>
            </span>
          )}
          {categoryName && (
            <span className="filter-pill">
              {categoryName}
              <button onClick={() => setCategory('')}>✕</button>
            </span>
          )}
          {sort && (
            <span className="filter-pill">
              {sort === 'price_asc' ? 'Price ↑' : sort === 'price_desc' ? 'Price ↓' : 'Newest'}
              <button onClick={() => setSort('')}>✕</button>
            </span>
          )}
          <span className="filter-pill" style={{ background: 'var(--danger-tint)', color: 'var(--danger)', border: '1px solid var(--danger-tint)', cursor: 'pointer' }} onClick={clearAll}>
            Clear all
          </span>
        </div>
      )}

      {/* ── Result meta row ── */}
      <div className="result-meta">
        <p className="result-count">
          {loading ? (
            <span className="skel skel-count" />
          ) : total === 0 ? (
            'No products found'
          ) : (
            <>
              Showing <strong>{products.length}</strong> of{' '}
              <strong>{total}</strong> products
              {debouncedSearch && <> for <em>"{debouncedSearch}"</em></>}
            </>
          )}
        </p>

        <div className="per-page-wrap">
          <span>Per page</span>
          <select value={limit} onChange={e => setLimit(Number(e.target.value))}>
            <option value={8}>8</option>
            <option value={16}>16</option>
            <option value={24}>24</option>
          </select>
        </div>
      </div>

      {/* ── Grid ── */}
      {loading ? (
        <div className="product-grid">
          {Array.from({ length: limit }).map((_, i) => <SkeletonCard key={i} />)}
        </div>
      ) : products.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">🔍</div>
          <h2>No results found</h2>
          <p>Try different keywords or remove a filter.</p>
          <button style={{ marginTop: 16 }} onClick={clearAll}>Clear all filters</button>
        </div>
      ) : (
        <div className="product-grid">
          {products.map(p => <ProductCard key={p.id} product={p} />)}
        </div>
      )}

      {/* ── Pagination ── */}
      {!loading && products.length > 0 && (
        <Pagination
          currentPage={currentPage}
          totalPages={totalPages}
          onPageChange={setCurrentPage}
        />
      )}
    </div>
  )
}
