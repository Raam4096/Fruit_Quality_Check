import { useRef } from 'react'

const MAX_MB = 10
const ACCEPT = '.jpg,.jpeg,.png,.webp'

interface UploadCardProps {
  onSelect: (file: File) => void
  disabled?: boolean
  error?: string
}

export default function UploadCard({ onSelect, disabled, error }: UploadCardProps) {
  const inputRef = useRef<HTMLInputElement>(null)

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    if (file.size > MAX_MB * 1024 * 1024) return
    onSelect(file)
    e.target.value = ''
  }

  return (
    <div
      className="card p-8 sm:p-10 text-center border-2 border-dashed border-stone-200 hover:border-primary-300/60 hover:bg-primary-50/30 hover:shadow-cardHover transition-all duration-300 cursor-pointer"
      onClick={() => !disabled && inputRef.current?.click()}
      onKeyDown={(e) => e.key === 'Enter' && !disabled && inputRef.current?.click()}
      role="button"
      tabIndex={0}
    >
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPT}
        className="hidden"
        onChange={handleChange}
        disabled={disabled}
      />
      <div className="w-12 h-12 rounded-full bg-primary-100 flex items-center justify-center text-primary-600 text-xl mx-auto mb-4">
        ↑
      </div>
      <p className="text-stone-600 font-medium mb-1">Drop an image here or click to browse</p>
      <p className="text-sm text-stone-500 mb-4">JPG, PNG, WebP · max {MAX_MB}MB</p>
      <button
        type="button"
        onClick={(e) => { e.stopPropagation(); inputRef.current?.click(); }}
        disabled={disabled}
        className="btn-secondary"
      >
        Choose file
      </button>
      {error && <p className="mt-3 text-red-600 text-sm">{error}</p>}
    </div>
  )
}
