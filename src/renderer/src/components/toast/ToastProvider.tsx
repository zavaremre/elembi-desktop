import { useCallback, useMemo, useState, type ReactNode } from 'react'
import { ToastContext, ToastStateContext, type ShownToast, type ToastOptions } from './ToastContext'

/** Holds the one toast on screen; ToastStack draws it. A new toast replaces any still showing. */
export function ToastProvider({ children }: { children: ReactNode }): React.JSX.Element {
  const [toast, setToast] = useState<ShownToast | null>(null)

  const show = useCallback((message: string, options: ToastOptions = {}) => {
    setToast({ ...options, message, id: Date.now() })
  }, [])
  const dismiss = useCallback(() => setToast(null), [])
  const state = useMemo(() => ({ toast, dismiss }), [toast, dismiss])

  return (
    <ToastContext.Provider value={show}>
      <ToastStateContext.Provider value={state}>{children}</ToastStateContext.Provider>
    </ToastContext.Provider>
  )
}
