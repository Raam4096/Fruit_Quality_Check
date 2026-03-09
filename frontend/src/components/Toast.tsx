import { createContext, useContext, useState, useCallback, ReactNode } from 'react'

type ToastType = 'success' | 'error' | 'info'
interface ToastItem {
  id: number
  message: string
  type: ToastType
}

const ToastCtx = createContext<((msg: string, type?: ToastType) => void) | null>(null)
let id = 0

export function ToastProvider({ children }: { children: ReactNode }) {
  const [list, setList] = useState<ToastItem[]>([])
  const add = useCallback((message: string, type: ToastType = 'info') => {
    const currentId = ++id
    setList((prev) => [...prev, { id: currentId, message, type }])
    setTimeout(() => setList((prev) => prev.filter((t) => t.id !== currentId)), 4000)
  }, [])
  return (
    <ToastCtx.Provider value={add}>
      {children}
      <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm">
        {list.map((t) => (
          <div
            key={t.id}
            className={`px-4 py-3 rounded-button shadow-cardHover text-white text-sm font-medium animate-slide-up ${
              t.type === 'error' ? 'bg-red-500' : t.type === 'success' ? 'bg-primary-600' : 'bg-stone-700'
            }`}
          >
            {t.message}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  )
}

export function useToast() {
  const ctx = useContext(ToastCtx)
  return ctx || (() => {})
}
