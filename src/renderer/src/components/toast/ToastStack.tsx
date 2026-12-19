import { useContext, useEffect, useState, type ReactNode } from 'react'
import { NoticeCard } from '../NoticeCard'
import { ToastStateContext } from './ToastContext'

/** How long a toast stays, as on the phones. */
const SHOW_MS = 5000

/**
 * The phones' toast on the desktop: one column in the bottom-right corner, about 400 px wide, holding the app's
 * standing notices (connection, update, reminder) and under them the toast just shown. At the top centre it sat
 * under the menu, over the page's own header; the corner is clear of the window's controls and the menu, and while
 * something plays (`raised`) the column sits above the player's controls. A toast goes after
 * five seconds (held while the pointer or the keyboard is on it), on a click on it outside its button, or
 * on Esc. The column is a polite live region, so a screen reader hears it without losing its place.
 */
export function ToastStack({ children, raised = false }: { children?: ReactNode; raised?: boolean }): React.JSX.Element {
  const { toast, dismiss } = useContext(ToastStateContext)
  const [held, setHeld] = useState(false)

  useEffect(() => {
    if (!toast || held) return
    const timer = window.setTimeout(dismiss, SHOW_MS)
    return () => window.clearTimeout(timer)
  }, [toast, held, dismiss])

  useEffect(() => {
    if (!toast) {
      setHeld(false)
      return
    }
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') dismiss()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [toast, dismiss])

  return (
    <div
      aria-live="polite"
      role="status"
      className={`pointer-events-none fixed right-6 z-[96] flex w-[min(400px,calc(100%-3rem))] flex-col items-stretch gap-2 ${
        raised ? 'bottom-[168px]' : 'bottom-6'
      }`}
    >
      {children}
      {toast ? (
        <div
          key={toast.id}
          className="fadeup pointer-events-auto w-full cursor-pointer"
          onClick={(event) => {
            /* A click on the card sends it away; its own button does its job first. */
            if ((event.target as HTMLElement).closest('button')) return
            dismiss()
          }}
          onMouseEnter={() => setHeld(true)}
          onMouseLeave={() => setHeld(false)}
          onFocus={() => setHeld(true)}
          onBlur={() => setHeld(false)}
        >
          <NoticeCard
            icon={toast.icon ?? 'done'}
            picture={toast.picture}
            caption={toast.caption}
            title={toast.message}
            message={toast.detail}
            actions={
              toast.action
                ? [
                    {
                      label: toast.action.label,
                      onClick: () => {
                        toast.action?.onClick()
                        dismiss()
                      }
                    }
                  ]
                : []
            }
          />
        </div>
      ) : null}
    </div>
  )
}
