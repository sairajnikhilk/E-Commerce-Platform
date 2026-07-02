export default function Pagination({ currentPage, totalPages, onPageChange }) {
  if (totalPages <= 1) return null

  function getPages() {
    const pages = []
    const delta = 2
    for (let i = 1; i <= totalPages; i++) {
      if (
        i === 1 ||
        i === totalPages ||
        (i >= currentPage - delta && i <= currentPage + delta)
      ) pages.push(i)
    }
    const result = []
    let prev = null
    for (const p of pages) {
      if (prev !== null && p - prev > 1) result.push('...')
      result.push(p)
      prev = p
    }
    return result
  }

  return (
    <div className="pagination-wrap">
      <div className="pagination">
        <button
          className="pg-btn"
          onClick={() => onPageChange(currentPage - 1)}
          disabled={currentPage === 1}
        >
          ← Prev
        </button>

        <div className="pg-sep" />

        {getPages().map((p, i) =>
          p === '...' ? (
            <span key={`e${i}`} className="pg-ellipsis">…</span>
          ) : (
            <button
              key={p}
              className={`pg-btn${p === currentPage ? ' pg-active' : ''}`}
              onClick={() => onPageChange(p)}
            >
              {p}
            </button>
          )
        )}

        <div className="pg-sep" />

        <button
          className="pg-btn"
          onClick={() => onPageChange(currentPage + 1)}
          disabled={currentPage === totalPages}
        >
          Next →
        </button>
      </div>

      <span className="pg-label">Page {currentPage} of {totalPages}</span>
    </div>
  )
}
