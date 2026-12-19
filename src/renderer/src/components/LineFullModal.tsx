import { useEffect, useRef } from 'react'
import { useT } from '@/i18n'

interface LineFullModalProps {
  /** Connections other devices hold, ours taken off. */
  others: number
  max: number
  onTryAnyway: () => void
  onDismiss: () => void
}

/**
 * Shown instead of opening a title when the kept account answer says other devices hold every connection
 * (src/shared/lineUsage.ts). Same pattern as AdultConsentModal: focus starts on "Tamam", stays inside the
 * dialog, and Esc answers "Tamam"; keys are caught on the capture phase so the player's own Esc never sees them.
 */
export function LineFullModal({ others, max, onTryAnyway, onDismiss }: LineFullModalProps): React.JSX.Element {
  const t = useT()
  const dialog = useRef<HTMLDivElement>(null)
  const dismiss = useRef<HTMLButtonElement>(null)
  const latestDismiss = useRef(onDismiss)
  latestDismiss.current = onDismiss

  useEffect(() => {
    const before = document.activeElement instanceof HTMLElement ? document.activeElement : null
    dismiss.current?.focus()
    const handleKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopImmediatePropagation()
        latestDismiss.current()
        return
      }
      if (e.key !== 'Tab') return
      const buttons = [...(dialog.current?.querySelectorAll<HTMLButtonElement>('button') ?? [])]
      if (buttons.length === 0) return
      e.preventDefault()
      e.stopImmediatePropagation()
      const at = buttons.indexOf(document.activeElement as HTMLButtonElement)
      const step = e.shiftKey ? -1 : 1
      buttons[(at + step + buttons.length) % buttons.length].focus()
    }
    window.addEventListener('keydown', handleKey, true)
    return () => {
      window.removeEventListener('keydown', handleKey, true)
      before?.focus()
    }
  }, [])

  return (
    <div className="win-clip modal-scrim fixed inset-0 z-100 grid place-items-center p-6">
      <div
        ref={dialog}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="line-full-title"
        aria-describedby="line-full-body"
        className="w-full max-w-[460px] rounded-[20px] border border-white/12 bg-surf p-7 shadow-[0_40px_90px_-30px_rgba(0,0,0,.95)]"
      >
        <p aria-hidden="true" className="text-[13px] font-semibold tracking-[0.08em] text-live tabular-nums">
          {others}/{max}
        </p>
        <h2 id="line-full-title" className="mt-2 text-[22px] font-semibold text-tx">
          {t('lineFull.title')}
        </h2>
        <p id="line-full-body" className="mt-3 text-[15px] leading-relaxed text-tx2">
          {t('lineFull.body', { active: others, max })}
        </p>
        <div className="mt-7 flex flex-wrap justify-end gap-3">
          <button type="button" className="btn-glass" onClick={onTryAnyway}>
            {t('lineFull.tryAnyway')}
          </button>
          <button ref={dismiss} type="button" className="btn-primary" onClick={onDismiss}>
            {t('lineFull.ok')}
          </button>
        </div>
      </div>
    </div>
  )
}
