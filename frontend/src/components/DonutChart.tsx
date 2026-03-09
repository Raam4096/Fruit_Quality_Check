type Segment = { label: string; value: number; color: string }

export default function DonutChart({
  segments,
  size = 140,
  strokeWidth = 18,
  centerLabel,
  className = '',
}: {
  segments: Segment[]
  size?: number
  strokeWidth?: number
  centerLabel?: string
  className?: string
}) {
  const total = segments.reduce((a, s) => a + s.value, 0)
  if (total === 0) {
    return (
      <div className={`flex items-center justify-center ${className}`} style={{ width: size, height: size }}>
        <p className="text-sm text-stone-500">No data</p>
      </div>
    )
  }
  const radius = (size - strokeWidth) / 2
  const circumference = 2 * Math.PI * radius
  let offset = 0
  const parts = segments
    .filter((s) => s.value > 0)
    .map((s) => {
      const pct = s.value / total
      const length = pct * circumference
      const result = { ...s, pct, length, offset }
      offset += length
      return result
    })

  return (
    <div className={`relative inline-flex items-center justify-center ${className}`} style={{ width: size, height: size }}>
      <svg width={size} height={size} className="animate-scale-in -rotate-90">
        {parts.map((seg, i) => (
          <circle
            key={seg.label}
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={seg.color}
            strokeWidth={strokeWidth}
            strokeDasharray={`${seg.length} ${circumference}`}
            strokeDashoffset={-seg.offset}
            strokeLinecap="round"
            className="transition-all duration-700 ease-out"
          />
        ))}
      </svg>
      {centerLabel !== undefined && (
        <span className="absolute text-sm font-semibold text-stone-700">{centerLabel}</span>
      )}
    </div>
  )
}
