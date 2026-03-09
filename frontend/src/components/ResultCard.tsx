import type { PredictResponse } from '../api/types'
import Badge from './Badge'

const QUALITY_LABELS = ['Fresh', 'Damaged', 'Rotten']
const RIPENESS_LABELS = ['Unripe', 'Ripe', 'Overripe']

const recLabels: Record<string, { label: string; tip: string }> = {
  eat_now: { label: 'Eat now', tip: 'Best consumed as is.' },
  process_soon: { label: 'Process soon', tip: 'Use in cooking or consume within a day or two.' },
  discard: { label: 'Discard', tip: 'Do not consume; dispose of safely.' },
  retake_photo: { label: 'Retake photo', tip: 'Capture a clearer image of the fruit.' },
}

function ScoreBar({ label, value, isActive, colorClass }: { label: string; value: number; isActive: boolean; colorClass: string }) {
  const pct = Math.round(value * 100)
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-sm">
        <span className={isActive ? 'font-semibold text-stone-800' : 'text-stone-500'}>{label}</span>
        <span className={isActive ? 'font-semibold text-stone-800' : 'text-stone-500'}>{pct}%</span>
      </div>
      <div className="w-full bg-stone-100 rounded-full h-2.5 overflow-hidden">
        <div className={`h-full rounded-full transition-all duration-500 ease-out ${colorClass}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}

export default function ResultCard({ result }: { result: PredictResponse }) {
  const qScores = result.quality_scores ?? [result.quality.confidence, 0, 0]
  const rScores = result.ripeness_scores ?? [0, result.ripeness.confidence, 0]
  const qIdx = ['fresh', 'damaged', 'rotten'].indexOf(result.quality.label)
  const rIdx = ['unripe', 'ripe', 'overripe'].indexOf(result.ripeness.label)
  const rec = recLabels[result.recommendation] ?? { label: result.recommendation, tip: '' }

  return (
    <div className="card overflow-hidden animate-slide-up hover:shadow-cardHover transition-shadow duration-300">
      <div className="px-5 sm:px-6 py-4 border-b border-stone-100 bg-stone-50/60">
        <div className="flex items-center justify-between gap-4">
          <h2 className="section-title">Scan result</h2>
          <Badge label={result.safety.label} />
        </div>
        <p className="text-xs text-stone-500 mt-1 capitalize">Fruit type: {result.fruit_type}</p>
      </div>

      {result.description && (
        <div className="px-5 sm:px-6 py-4 bg-primary-50/70 border-b border-primary-100/80">
          <h3 className="text-sm font-semibold text-stone-800 mb-2">Summary</h3>
          <p className="text-sm text-stone-700 leading-relaxed">{result.description}</p>
        </div>
      )}

      <div className="px-5 sm:px-6 py-5 space-y-6">
        <div>
          <h3 className="section-title text-base mb-1">Freshness</h3>
          <p className="text-xs text-stone-500 mb-3">Surface condition and spoilage indicators.</p>
          <div className="space-y-3">
            {QUALITY_LABELS.map((label, i) => (
              <ScoreBar
                key={label}
                label={label}
                value={qScores[i] ?? 0}
                isActive={i === qIdx}
                colorClass={i === 0 ? 'bg-primary-500' : i === 1 ? 'bg-amber-500' : 'bg-red-500'}
              />
            ))}
          </div>
          <p className="text-xs text-stone-500 mt-2">
            Predicted: <strong className="capitalize">{result.quality.label}</strong> ({Math.round((result.quality.confidence ?? 0) * 100)}% confidence)
          </p>
        </div>

        <div>
          <h3 className="section-title text-base mb-1">Ripeness</h3>
          <p className="text-xs text-stone-500 mb-3">Stage of ripeness.</p>
          <div className="space-y-3">
            {RIPENESS_LABELS.map((label, i) => (
              <ScoreBar
                key={label}
                label={label}
                value={rScores[i] ?? 0}
                isActive={i === rIdx}
                colorClass={i === 0 ? 'bg-lime-500' : i === 1 ? 'bg-primary-500' : 'bg-amber-600'}
              />
            ))}
          </div>
          <p className="text-xs text-stone-500 mt-2">
            Predicted: <strong className="capitalize">{result.ripeness.label}</strong> ({Math.round((result.ripeness.confidence ?? 0) * 100)}% confidence)
          </p>
        </div>

        <div className="p-4 rounded-button bg-stone-50 border border-stone-100">
          <h3 className="text-sm font-semibold text-stone-800 mb-1">Recommendation</h3>
          <p className="font-medium text-stone-800">{rec.label}</p>
          {rec.tip && <p className="text-sm text-stone-600 mt-0.5">{rec.tip}</p>}
        </div>

        {result.reasons.length > 0 && (
          <div>
            <h3 className="text-sm font-semibold text-stone-800 mb-2">Why this result?</h3>
            <ul className="list-disc list-inside text-sm text-stone-700 space-y-1">
              {result.reasons.map((r, i) => (
                <li key={i}>{r}</li>
              ))}
            </ul>
          </div>
        )}

        {result.warnings.length > 0 && (
          <div className="p-3 rounded-button bg-amber-50 border border-amber-200">
            <p className="text-sm font-medium text-amber-800 mb-1">Image notes</p>
            {result.warnings.map((w, i) => (
              <p key={i} className="text-sm text-amber-800">⚠ {w}</p>
            ))}
          </div>
        )}

        {result.timings_ms?.total != null && (
          <p className="text-xs text-stone-400">Analysis time: {result.timings_ms.total} ms</p>
        )}
      </div>
    </div>
  )
}
