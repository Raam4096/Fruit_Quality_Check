import type { SafetyLabel } from '../api/types'

const styles: Record<SafetyLabel, string> = {
  safe: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  moderate_risk: 'bg-amber-100 text-amber-800 border-amber-200',
  unsafe: 'bg-red-100 text-red-800 border-red-200',
}

export default function Badge({ label }: { label: SafetyLabel }) {
  return (
    <span
      className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium border ${styles[label] ?? 'bg-stone-100 text-stone-700 border-stone-200'}`}
    >
      {label.replace('_', ' ')}
    </span>
  )
}
