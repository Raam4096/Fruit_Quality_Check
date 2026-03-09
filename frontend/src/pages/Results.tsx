import { Link, useLocation, useNavigate } from 'react-router-dom'
import ResultCard from '../components/ResultCard'
import HeatmapViewer from '../components/HeatmapViewer'
import type { PredictResponse } from '../api/types'

export default function Results() {
  const location = useLocation()
  const navigate = useNavigate()
  const state = location.state as { result?: PredictResponse; previewUrl?: string } | null
  const result = state?.result
  const previewUrl = state?.previewUrl || ''

  if (!result) {
    return (
      <div className="animate-fade-in card p-8 text-center max-w-md mx-auto">
        <p className="text-stone-600 mb-4">No result to show. Start a scan first.</p>
        <button type="button" onClick={() => navigate('/scan')} className="btn-primary">
          Go to Scan
        </button>
      </div>
    )
  }

  return (
    <div className="animate-fade-in space-y-8">
      <div>
        <h1 className="page-heading">Scan results</h1>
        <p className="page-subheading">Quality, ripeness, and safety assessment for your fruit image. This scan is saved to your history and will appear in Insights.</p>
      </div>

      <ResultCard result={result} />

      <section className="card p-5 sm:p-6">
        <h2 className="section-title mb-1">Explainability (Grad-CAM)</h2>
        <p className="text-sm text-stone-500 mb-4">
          The heatmap shows which areas of the image the model used most for the quality prediction. Warmer (red/orange) regions had more influence. Use the slider to blend between the original image and the overlay. For more on how the app works, see <Link to="/about" className="text-primary-600 hover:underline font-medium">About</Link>.
        </p>
        <HeatmapViewer
          originalUrl={previewUrl}
          overlayBase64={result.explainability?.gradcam_overlay_base64 || null}
        />
      </section>

      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={() => navigate('/scan')} className="btn-primary min-w-[160px]">
          Scan another image
        </button>
        <button type="button" onClick={() => navigate('/history')} className="btn-secondary">
          View history
        </button>
        <button type="button" onClick={() => navigate('/')} className="btn-ghost">
          Home
        </button>
      </div>
    </div>
  )
}
