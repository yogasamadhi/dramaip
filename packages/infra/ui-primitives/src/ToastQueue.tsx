import { useEffect, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Button, IconButton } from './Button.tsx'
import { useControlLabels } from './ControlLabels.tsx'
import { IconCloseOutlineRegular } from './icons/index.tsx'
import './ToastQueue.css'

export type ToastOptions = {
  message: ReactNode
  tone?: 'neutral' | 'success' | 'warning' | 'danger'
  actionLabel?: string
  onAction?(): void | Promise<void>
  durationMs?: number
}

type ToastEntry = ToastOptions & { id: number }

const MAX_TOASTS = 3
let present: ((toast: ToastOptions) => void) | undefined
let nextId = 1

/** Show a transient status message with an optional recovery action. */
export function showToast(toast: ToastOptions): void {
  present?.(toast)
}

function Notification({ toast, dismiss }: { toast: ToastEntry; dismiss(id: number): void }) {
  const labels = useControlLabels()
  const [paused, setPaused] = useState(false)
  useEffect(() => {
    if (paused) return
    const timer = setTimeout(() => { dismiss(toast.id) }, toast.durationMs ?? 6000)
    return () => { clearTimeout(timer) }
  }, [dismiss, paused, toast.durationMs, toast.id])
  return <div
    role={toast.tone === 'danger' ? 'alert' : 'status'}
    data-tone={toast.tone ?? 'neutral'}
    className="dr-toast-queue-toast"
    onMouseEnter={() => { setPaused(true) }}
    onMouseLeave={() => { setPaused(false) }}
    onFocus={() => { setPaused(true) }}
    onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setPaused(false) }}
  >
    <span className="dr-toast-queue-message">{toast.message}</span>
    {toast.actionLabel !== undefined && toast.onAction !== undefined && <Button
      size="sm" variant="ghost"
      onClick={() => { void toast.onAction?.(); dismiss(toast.id) }}
    >{toast.actionLabel}</Button>}
    <IconButton size="sm" variant="ghost" aria-label={labels.dismiss} onClick={() => { dismiss(toast.id) }}>
      <IconCloseOutlineRegular />
    </IconButton>
  </div>
}

/** Own the notification viewport and retain the most recent three messages. */
export function ToastProvider({ children }: { children?: ReactNode }) {
  const labels = useControlLabels()
  const [toasts, setToasts] = useState<ToastEntry[]>([])
  const [dismiss] = useState(() => (id: number) => {
    setToasts(current => current.filter(toast => toast.id !== id))
  })
  useEffect(() => {
    present = toast => {
      const id = nextId++
      setToasts(current => [...current.slice(-(MAX_TOASTS - 1)), { ...toast, id }])
    }
    return () => { present = undefined }
  }, [])
  return <>
    {children}
    {createPortal(<div role="region" aria-label={labels.notifications} className="dr-toast-queue-viewport">
      {toasts.map(toast => <Notification key={toast.id} toast={toast} dismiss={dismiss} />)}
    </div>, document.body)}
  </>
}
