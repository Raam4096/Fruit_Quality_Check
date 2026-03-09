import { useState } from 'react'

interface HeatmapViewerProps {
  originalUrl: string
  overlayBase64: string | null
}

export default function HeatmapViewer({ originalUrl, overlayBase64 }: HeatmapViewerProps) {
  const [blend, setBlend] = useState(0.5)
  const overlayUrl = overlayBase64 ? `data:image/png;base64,${overlayBase64}` : null

  if (!overlayUrl) {
    return (
      <div className="rounded-button border border-stone-200 overflow-hidden bg-stone-100 flex items-center justify-center h-56">
        <p className="text-stone-500 text-sm">No heatmap available</p>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <div className="flex justify-between text-sm font-medium text-stone-600">
        <span>Original</span>
        <span>Overlay</span>
      </div>
      <div className="relative rounded-button border border-stone-200 overflow-hidden bg-stone-900">
        <div className="relative w-full" style={{ aspectRatio: '1' }}>
          <img src={originalUrl} alt="Original" className="absolute inset-0 w-full h-full object-contain" />
          <img
            src={overlayUrl}
            alt="Grad-CAM"
            className="absolute inset-0 w-full h-full object-contain pointer-events-none transition-opacity duration-200"
            style={{ opacity: blend }}
          />
        </div>
      </div>
      <input
        type="range"
        min={0}
        max={1}
        step={0.05}
        value={blend}
        onChange={(e) => setBlend(Number(e.target.value))}
        className="w-full h-2 rounded-full appearance-none bg-stone-200 accent-primary-600"
      />
    </div>
  )
}
