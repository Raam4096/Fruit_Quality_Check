import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { getHistory, clearHistory } from '../api/client'
import Badge from '../components/Badge'
import type { HistoryItem } from '../api/types'

export default function History() {
  const [items, setItems] = useState<HistoryItem[]>([])
  const [loading, setLoading] = useState(true)
  const navigate = useNavigate()

  useEffect(() => {
    getHistory()
      .then((r) => setItems(r.items))
      .catch(() => setItems([]))
      .finally(() => setLoading(false))
  }, [])

  function handleClear() {
    clearHistory().then(() => setItems([])).catch(() => {})
  }

  if (loading) {
    return (
      <div className="animate-fade-in flex items-center justify-center py-16">
        <p className="text-stone-500 font-medium">Loading history…</p>
      </div>
    )
  }

  return (
    <div className="animate-fade-in space-y-6">
      <div className="flex justify-between items-center animate-slide-up">
        <div>
          <h1 className="page-heading">Scan history</h1>
          <p className="page-subheading">Past scans and their results. Click any row to view the full result. History is used to build your <Link to="/insights" className="text-primary-600 hover:underline font-medium">Insights</Link> analytics (quality, ripeness, safety, and fruit type breakdowns).</p>
        </div>
        {items.length > 0 && (
          <button
            type="button"
            onClick={handleClear}
            className="btn-ghost text-theme-danger hover:text-red-700 hover:bg-red-50"
          >
            Clear history
          </button>
        )}
      </div>

      {items.length === 0 ? (
        <div className="card-theme p-10 text-center animate-slide-up-delay-1">
          <p className="text-stone-600 mb-2">No scans yet.</p>
          <p className="text-sm text-stone-500 mb-4">Go to <Link to="/scan" className="text-primary-600 hover:underline font-medium">Scan</Link> to analyze an image. Each scan you run will appear here and in <Link to="/insights" className="text-primary-600 hover:underline font-medium">Insights</Link>.</p>
        </div>
      ) : (
        <ul className="space-y-3">
          {items.map((item, i) => (
            <li
              key={item.id}
              className="card-hover flex gap-4 p-4 cursor-pointer animate-slide-up border-primary-100/50 hover:border-primary-200/60"
              style={{ animationDelay: `${i * 0.03}s` }}
              onClick={() => navigate('/results', { state: { result: item.result } })}
            >
              <div className="w-16 h-16 rounded-button bg-stone-100 flex-shrink-0 overflow-hidden">
                {item.thumbnail_base64 ? (
                  <img
                    src={`data:image/png;base64,${item.thumbnail_base64}`}
                    alt=""
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-stone-400 text-xs">—</div>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm text-stone-500">
                  {new Date(item.timestamp).toLocaleString()} · <span className="capitalize">{item.result.fruit_type}</span>
                </p>
                <div className="mt-1 flex items-center gap-2 flex-wrap">
                  <Badge label={item.result.safety.label} />
                  <span className="text-sm text-stone-600">
                    {item.result.quality.label} / {item.result.ripeness.label} → {item.result.recommendation.replace('_', ' ')}
                  </span>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
