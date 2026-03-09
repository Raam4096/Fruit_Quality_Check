import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import UploadCard from '../components/UploadCard'
import WebcamCapture from '../components/WebcamCapture'
import Spinner from '../components/Spinner'
import { useToast } from '../components/Toast'
import { predict, getDemoImages, getDemoImageUrl } from '../api/client'
import type { PredictResponse, FruitType } from '../api/types'

const MAX_MB = 10
type Tab = 'upload' | 'camera' | 'demo'

export default function Scan() {
  const [tab, setTab] = useState<Tab>('upload')
  const [file, setFile] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [fruitType, setFruitType] = useState<FruitType>('auto')
  const [demoPaths, setDemoPaths] = useState<string[]>([])
  const toast = useToast()
  const navigate = useNavigate()

  useEffect(() => {
    if (tab === 'demo' && demoPaths.length === 0)
      getDemoImages().then((r) => setDemoPaths(r.paths)).catch(() => {})
  }, [tab])

  function handleFileSelect(f: File) {
    if (file) URL.revokeObjectURL(previewUrl || '')
    setFile(f)
    setPreviewUrl(URL.createObjectURL(f))
  }

  function handleCapture(blob: Blob) {
    handleFileSelect(new File([blob], 'capture.jpg', { type: 'image/jpeg' }))
  }

  function handleDemoSelect(filename: string) {
    fetch(getDemoImageUrl(filename))
      .then((r) => r.blob())
      .then((blob) => handleFileSelect(new File([blob], filename, { type: blob.type })))
  }

  async function submit() {
    if (!file) {
      toast('Please select or capture an image first', 'error')
      return
    }
    if (file.size > MAX_MB * 1024 * 1024) {
      toast(`File must be under ${MAX_MB}MB`, 'error')
      return
    }
    setLoading(true)
    try {
      const result = await predict(file, fruitType)
      navigate('/results', { state: { result, previewUrl } })
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Prediction failed', 'error')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="animate-fade-in space-y-8">
      <div className="animate-slide-up">
        <h1 className="page-heading">Scan fruit</h1>
        <p className="page-subheading">Upload an image, use your camera, or pick a demo image to analyze. Supported: Apple, Banana, Strawberry. Formats: JPG, PNG, WebP (max 10 MB).</p>
      </div>

      <div className="card-theme p-4 bg-primary-50/60 animate-slide-up-delay-1">
        <p className="text-sm text-stone-700">
          <strong>Tip:</strong> For best results, use a single fruit per image with good lighting and a clear, in-focus shot. The app will show quality, ripeness, safety, and a recommendation with reasons.
        </p>
      </div>

      <div className="flex gap-1 p-1.5 bg-stone-100 rounded-button w-fit animate-slide-up-delay-2">
        {(['upload', 'camera', 'demo'] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`px-4 py-2.5 rounded-input text-sm font-medium capitalize transition-all duration-300 ease-out ${
              tab === t ? 'bg-white text-stone-900 shadow-sm scale-[1.02]' : 'text-stone-600 hover:text-stone-800'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {tab === 'upload' && <div className="animate-fade-in"><UploadCard onSelect={handleFileSelect} disabled={loading} /></div>}
      {tab === 'camera' && <div className="animate-fade-in"><WebcamCapture onCapture={handleCapture} disabled={loading} /></div>}
      {tab === 'demo' && (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 animate-fade-in">
          {demoPaths.map((name, i) => (
            <button
              key={name}
              type="button"
              onClick={() => handleDemoSelect(name)}
              className="card-hover overflow-hidden rounded-card aspect-square animate-slide-up"
              style={{ animationDelay: `${i * 0.04}s` }}
            >
              <img src={getDemoImageUrl(name)} alt={name} className="w-full h-full object-cover" />
              <p className="text-xs p-2 truncate text-stone-600 bg-white border-t border-stone-100">{name}</p>
            </button>
          ))}
        </div>
      )}

      {previewUrl && (
        <div className="card-theme p-4 animate-scale-in">
          <p className="section-title text-base mb-2">Preview</p>
          <img src={previewUrl} alt="Preview" className="max-h-52 rounded-button object-contain mx-auto" />
        </div>
      )}

      <div className="flex flex-wrap items-center gap-4 animate-slide-up">
        <label className="flex items-center gap-2">
          <span className="text-sm font-medium text-stone-600">Fruit type</span>
          <select
            value={fruitType}
            onChange={(e) => setFruitType(e.target.value as FruitType)}
            className="rounded-input border border-stone-300 bg-white px-3 py-2 text-sm text-stone-800 focus:ring-2 focus:ring-primary-500 focus:border-primary-500 outline-none transition-shadow"
          >
            <option value="auto">Auto (detect from image)</option>
            <option value="apple">Apple</option>
            <option value="banana">Banana</option>
            <option value="strawberry">Strawberry</option>
          </select>
        </label>
        <button
          type="button"
          onClick={submit}
          disabled={loading || !file}
          className="btn-primary min-w-[140px]"
        >
          {loading ? <Spinner /> : null}
          {loading ? 'Analyzing…' : 'Analyze'}
        </button>
      </div>
    </div>
  )
}
