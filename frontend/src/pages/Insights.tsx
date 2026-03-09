import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { getInsights, getHistory } from '../api/client'
import Badge from '../components/Badge'
import DonutChart from '../components/DonutChart'
import type { InsightsResponse } from '../api/types'
import type { HistoryItem } from '../api/types'

function BarChart({ data, colors, animate = true }: { data: Record<string, number>; colors: Record<string, string>; animate?: boolean }) {
  const total = Object.values(data).reduce((a, b) => a + b, 0)
  if (total === 0) return <p className="text-sm text-stone-500">No data yet</p>
  const entries = Object.entries(data).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1])
  return (
    <div className="space-y-2.5">
      {entries.map(([label, count], i) => {
        const pct = total ? Math.round((count / total) * 100) : 0
        return (
          <div key={label} className="flex items-center gap-3">
            <span className="w-28 text-sm font-medium text-stone-700 capitalize shrink-0">{label.replace(/_/g, ' ')}</span>
            <div className="flex-1 bg-stone-100 rounded-full h-3 overflow-hidden min-w-0">
              <div
                className={`h-full rounded-full ${colors[label] ?? 'bg-stone-400'} ${animate ? 'animate-bar-fill w-0' : ''}`}
                style={
                  animate
                    ? { '--bar-width': `${pct}%`, animationDelay: `${i * 0.06}s` } as React.CSSProperties
                    : { width: `${pct}%` }
                }
              />
            </div>
            <span className="text-sm font-semibold text-stone-800 w-10 text-right">{count}</span>
            <span className="text-xs text-stone-500 w-8 text-right">{pct}%</span>
          </div>
        )
      })}
    </div>
  )
}

const QUALITY_COLORS: Record<string, string> = {
  fresh: 'bg-primary-500',
  damaged: 'bg-amber-500',
  rotten: 'bg-red-500',
}
const QUALITY_HEX: Record<string, string> = {
  fresh: '#0d9488',
  damaged: '#f59e0b',
  rotten: '#ef4444',
}
const RIPENESS_COLORS: Record<string, string> = {
  unripe: 'bg-lime-500',
  ripe: 'bg-primary-500',
  overripe: 'bg-amber-600',
}
const SAFETY_COLORS: Record<string, string> = {
  safe: 'bg-emerald-500',
  moderate_risk: 'bg-amber-500',
  unsafe: 'bg-red-500',
}
const SAFETY_HEX: Record<string, string> = {
  safe: '#10b981',
  moderate_risk: '#f59e0b',
  unsafe: '#ef4444',
}
const REC_COLORS: Record<string, string> = {
  eat_now: 'bg-primary-500',
  process_soon: 'bg-amber-500',
  discard: 'bg-red-500',
  retake_photo: 'bg-stone-400',
}

const RECENT_LIMIT = 8

export default function Insights() {
  const [data, setData] = useState<InsightsResponse | null>(null)
  const [recent, setRecent] = useState<HistoryItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [tipsOpen, setTipsOpen] = useState(false)
  const navigate = useNavigate()

  useEffect(() => {
    Promise.all([getInsights(), getHistory()])
      .then(([insights, history]) => {
        setData(insights)
        setRecent(history.items.slice(0, RECENT_LIMIT))
      })
      .catch((e) => setError(e instanceof Error ? e.message : 'Failed to load'))
      .finally(() => setLoading(false))
  }, [])

  if (loading) {
    return (
      <div className="animate-fade-in flex items-center justify-center py-16">
        <p className="text-stone-500 font-medium">Loading analytics…</p>
      </div>
    )
  }
  if (error) {
    return (
      <div className="card p-8 text-center">
        <p className="text-red-600 font-medium">{error}</p>
      </div>
    )
  }
  if (!data) return null

  const { total_scans, by_quality, by_ripeness, by_safety, by_recommendation, by_fruit_type } = data
  const total = total_scans
  const freshPct = total ? Math.round(((by_quality.fresh ?? 0) / total) * 100) : 0
  const safePct = total ? Math.round(((by_safety.safe ?? 0) / total) * 100) : 0
  const damagedCount = (by_quality.damaged ?? 0) + 0
  const rottenCount = by_quality.rotten ?? 0
  const discardCount = by_recommendation.discard ?? 0
  const damagedPct = total ? Math.round((damagedCount / total) * 100) : 0
  const rottenPct = total ? Math.round((rottenCount / total) * 100) : 0
  const discardPct = total ? Math.round((discardCount / total) * 100) : 0
  const topFruit = Object.entries(by_fruit_type).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1])[0]

  const qualitySegments = [
    { label: 'Fresh', value: by_quality.fresh ?? 0, color: QUALITY_HEX.fresh },
    { label: 'Damaged', value: by_quality.damaged ?? 0, color: QUALITY_HEX.damaged },
    { label: 'Rotten', value: by_quality.rotten ?? 0, color: QUALITY_HEX.rotten },
  ].filter((s) => s.value > 0)
  const safetySegments = [
    { label: 'Safe', value: by_safety.safe ?? 0, color: SAFETY_HEX.safe },
    { label: 'Moderate risk', value: by_safety.moderate_risk ?? 0, color: SAFETY_HEX.moderate_risk },
    { label: 'Unsafe', value: by_safety.unsafe ?? 0, color: SAFETY_HEX.unsafe },
  ].filter((s) => s.value > 0)

  return (
    <div className="animate-fade-in space-y-8">
      <div>
        <h1 className="page-heading">Insights</h1>
        <p className="page-subheading">Analytics from your scan history. See how many scans were fresh vs damaged vs rotten, safety breakdown, recommendations, and fruit types. Run more scans for richer charts and recent activity.</p>
      </div>

      {/* Overview + summary stats */}
      <div className="grid gap-4 grid-cols-2 sm:grid-cols-3 lg:grid-cols-6">
        <div className="card card-hover p-5 animate-slide-up">
          <p className="text-sm font-medium text-stone-500">Total scans</p>
          <p className="text-2xl font-bold text-stone-900 mt-0.5">{total_scans}</p>
        </div>
        {total > 0 && (
          <>
            <div className="card card-hover p-5 animate-slide-up-delay-1">
              <p className="text-sm font-medium text-stone-500">Fresh</p>
              <p className="text-2xl font-bold text-primary-600 mt-0.5">{freshPct}%</p>
              <p className="text-xs text-stone-500 mt-0.5">{by_quality.fresh ?? 0} scans</p>
            </div>
            <div className="card card-hover p-5 animate-slide-up-delay-1">
              <p className="text-sm font-medium text-stone-500">Safe</p>
              <p className="text-2xl font-bold text-theme-success mt-0.5">{safePct}%</p>
              <p className="text-xs text-stone-500 mt-0.5">{by_safety.safe ?? 0} scans</p>
            </div>
            <div className="card card-hover p-5 animate-slide-up-delay-2">
              <p className="text-sm font-medium text-stone-500">Damaged</p>
              <p className="text-2xl font-bold text-theme-warning mt-0.5">{damagedPct}%</p>
              <p className="text-xs text-stone-500 mt-0.5">{damagedCount} scans</p>
            </div>
            <div className="card card-hover p-5 animate-slide-up-delay-2">
              <p className="text-sm font-medium text-stone-500">Rotten / Discard</p>
              <p className="text-2xl font-bold text-theme-danger mt-0.5">{rottenPct}% / {discardPct}%</p>
              <p className="text-xs text-stone-500 mt-0.5">{rottenCount} / {discardCount} scans</p>
            </div>
            <div className="card card-hover p-5 animate-slide-up-delay-3">
              <p className="text-sm font-medium text-stone-500">Most scanned</p>
              <p className="text-xl font-bold text-stone-900 mt-0.5 capitalize">{topFruit?.[0] ?? '—'}</p>
              <p className="text-xs text-stone-500 mt-0.5">{topFruit?.[1] ?? 0} scans</p>
            </div>
          </>
        )}
      </div>

      {total_scans === 0 && (
        <div className="card p-6 text-center bg-stone-50/80">
          <p className="font-medium text-stone-600">No scan data yet</p>
          <p className="text-sm text-stone-500 mt-1">
            Go to <Link to="/scan" className="text-primary-600 font-medium hover:underline">Scan</Link>, upload or capture a fruit image. Each scan is saved for insights.
          </p>
        </div>
      )}

      {/* Health snapshot / portfolio */}
      {total > 0 && (qualitySegments.length > 0 || safetySegments.length > 0) && (
        <div className="card-theme p-6 animate-slide-up">
          <h2 className="section-title mb-4">Health snapshot</h2>
          <p className="text-sm text-stone-600 mb-6">Quality and safety at a glance.</p>
          <div className="flex flex-wrap items-center justify-center gap-10 sm:gap-14">
            {qualitySegments.length > 0 && (
              <div className="flex flex-col items-center gap-3">
                <DonutChart segments={qualitySegments} size={140} centerLabel="Quality" />
                <div className="flex flex-wrap justify-center gap-3">
                  {qualitySegments.map((s) => (
                    <span key={s.label} className="flex items-center gap-1.5 text-xs">
                      <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: s.color }} />
                      {s.label} ({s.value})
                    </span>
                  ))}
                </div>
              </div>
            )}
            {safetySegments.length > 0 && (
              <div className="flex flex-col items-center gap-3">
                <DonutChart segments={safetySegments} size={140} centerLabel="Safety" />
                <div className="flex flex-wrap justify-center gap-3">
                  {safetySegments.map((s) => (
                    <span key={s.label} className="flex items-center gap-1.5 text-xs">
                      <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: s.color }} />
                      {s.label} ({s.value})
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Charts grid */}
      <div className="grid gap-6 sm:grid-cols-2">
        {[
          { title: 'By freshness (quality)', data: by_quality, colors: QUALITY_COLORS },
          { title: 'By ripeness', data: by_ripeness, colors: RIPENESS_COLORS },
          { title: 'By safety', data: by_safety, colors: SAFETY_COLORS },
          { title: 'By recommendation', data: by_recommendation, colors: REC_COLORS },
        ].map(({ title, data: chartData, colors }) => (
          <div key={title} className="card card-hover p-6">
            <h2 className="section-title mb-4">{title}</h2>
            <BarChart data={chartData} colors={colors} />
          </div>
        ))}
      </div>

      <div className="card card-hover p-6">
        <h2 className="section-title mb-4">By fruit type</h2>
        <BarChart
          data={by_fruit_type}
          colors={{ apple: 'bg-rose-400', banana: 'bg-amber-400', strawberry: 'bg-red-400', auto: 'bg-stone-400' }}
        />
      </div>

      {/* Recent activity */}
      {recent.length > 0 && (
        <div className="card p-6">
          <h2 className="section-title mb-4">Recent activity</h2>
          <p className="text-sm text-stone-500 mb-4">Your latest scans. Click to view full result.</p>
          <ul className="space-y-2">
            {recent.map((item) => (
              <li
                key={item.id}
                className="flex items-center gap-3 p-3 rounded-button border border-stone-100 hover:bg-stone-50 cursor-pointer transition-colors"
                onClick={() => navigate('/results', { state: { result: item.result } })}
              >
                <div className="w-10 h-10 rounded-input bg-stone-100 overflow-hidden flex-shrink-0">
                  {item.thumbnail_base64 ? (
                    <img src={`data:image/png;base64,${item.thumbnail_base64}`} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-stone-400 text-xs">—</div>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-stone-800 capitalize">{item.result.fruit_type}</p>
                  <p className="text-xs text-stone-500">
                    {new Date(item.timestamp).toLocaleString()} · {item.result.quality.label} / {item.result.ripeness.label}
                  </p>
                </div>
                <Badge label={item.result.safety.label} />
              </li>
            ))}
          </ul>
          <Link to="/history" className="inline-block mt-3 text-sm font-medium text-primary-600 hover:underline">
            View full history →
          </Link>
        </div>
      )}

      {/* Understanding your insights */}
      <div className="card p-6 bg-stone-50/80">
        <button
          type="button"
          onClick={() => setTipsOpen(!tipsOpen)}
          className="w-full flex items-center justify-between text-left"
        >
          <h2 className="section-title">Understanding your insights</h2>
          <span className="text-stone-500 text-xl">{tipsOpen ? '−' : '+'}</span>
        </button>
        {tipsOpen && (
          <div className="mt-4 pt-4 border-t border-stone-200 space-y-4 text-sm text-stone-600 leading-relaxed animate-fade-in">
            <p>
              <strong className="text-stone-800">Freshness (quality)</strong> — How many scans were classified as fresh, damaged, or rotten. More fresh scans suggest your fruits are generally in good condition when you check them.
            </p>
            <p>
              <strong className="text-stone-800">Ripeness</strong> — Distribution of unripe, ripe, and overripe. Use this to see if you tend to scan fruit at a particular stage.
            </p>
            <p>
              <strong className="text-stone-800">Safety</strong> — Derived from quality and ripeness. Safe = low risk; moderate_risk = inspect or process soon; unsafe = discard.
            </p>
            <p>
              <strong className="text-stone-800">Recommendation</strong> — What the app suggested (eat now, process soon, discard, or retake photo). Tracking this helps you see how often you get each outcome.
            </p>
            <p>
              <strong className="text-stone-800">Fruit type</strong> — Which fruits you’ve scanned most. Useful if you want to balance scans across apple, banana, and strawberry.
            </p>
          </div>
        )}
      </div>
    </div>
  )
}
