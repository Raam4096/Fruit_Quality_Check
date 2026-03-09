import { useRef, useState, useEffect } from 'react'

interface WebcamCaptureProps {
  onCapture: (blob: Blob) => void
  disabled?: boolean
}

export default function WebcamCapture({ onCapture, disabled }: WebcamCaptureProps) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    if (disabled) return
    let cancelled = false
    navigator.mediaDevices
      .getUserMedia({ video: { width: 640, height: 480 } })
      .then((stream) => {
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop())
          return
        }
        streamRef.current = stream
        if (videoRef.current) {
          videoRef.current.srcObject = stream
          setReady(true)
        }
        setError(null)
      })
      .catch((err) => setError('Camera access denied or unavailable'))
    return () => {
      cancelled = true
      streamRef.current?.getTracks().forEach((t) => t.stop())
      streamRef.current = null
    }
  }, [disabled])

  function capture() {
    if (!videoRef.current || !streamRef.current) return
    const canvas = document.createElement('canvas')
    canvas.width = videoRef.current.videoWidth
    canvas.height = videoRef.current.videoHeight
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.drawImage(videoRef.current, 0, 0)
    canvas.toBlob(
      (blob) => {
        if (blob) onCapture(blob)
      },
      'image/jpeg',
      0.9
    )
  }

  return (
    <div className="border border-slate-300 rounded-xl overflow-hidden bg-slate-900">
      {error ? (
        <div className="p-6 text-center text-amber-600">{error}</div>
      ) : (
        <>
          <video ref={videoRef} autoPlay muted playsInline className="w-full max-h-80 object-cover" />
          <div className="p-3 flex justify-center">
            <button
              type="button"
              onClick={capture}
              disabled={disabled || !ready}
              className="px-4 py-2 bg-slate-700 text-white rounded-lg hover:bg-slate-600 disabled:opacity-50"
            >
              Capture
            </button>
          </div>
        </>
      )}
    </div>
  )
}
