import { useEffect, useRef } from 'react'
import { useT } from '@/i18n'

interface AdultConsentModalProps {
  onConfirm: () => void
  onDecline: () => void
}

/**
 * "18 yaşından büyük müsünüz?" before adult content (decision 2026-12-19; the phones' AdultConsentModal and the
 * TVs' card). Focus starts on "Hayır", stays inside the dialog, and Esc answers "Hayır". The keys are caught on
 * the window's capture phase so the player's and the search shortcut's own Esc and Tab handlers never see them.
 */
export function AdultConsentModal({ onConfirm, onDecline }: AdultConsentModalProps): React.JSX.Element {
  const t = useT()
  const dialog = useRef<HTMLDivElement>(null)
  const decline = useRef<HTMLButtonElement>(null)
  const latestDecline = useRef(onDecline)
  latestDecline.current = onDecline

  useEffect(() => {
    const before = document.activeElement instanceof HTMLElement ? document.activeElement : null
    decline.current?.focus()
    const handleKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopImmediatePropagation()
        latestDecline.current()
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
    <div className="win-clip fixed inset-0 z-100 grid place-items-center bg-ink/80 p-6 backdrop-blur-[6px]">
      <div
        ref={dialog}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="adult-consent-title"
        aria-describedby="adult-consent-body"
        className="w-full max-w-[460px] rounded-[20px] border border-white/12 bg-surf p-7 shadow-[0_40px_90px_-30px_rgba(0,0,0,.95)]"
      >
        <p aria-hidden="true" className="text-[13px] font-semibold tracking-[0.08em] text-live">
          18+
        </p>
        <h2 id="adult-consent-title" className="mt-2 text-[22px] font-semibold text-tx">
          {t('adult.title')}
        </h2>
        <p id="adult-consent-body" className="mt-3 text-[15px] leading-relaxed text-tx2">
          {t('adult.body')}
        </p>
        <div className="mt-7 flex flex-wrap justify-end gap-3">
          <button ref={decline} type="button" className="btn-glass" onClick={onDecline}>
            {t('adult.decline')}
          </button>
          <button type="button" className="btn-primary" onClick={onConfirm}>
            {t('adult.confirm')}
          </button>
        </div>
      </div>
    </div>
  )
}
