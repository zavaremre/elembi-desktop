import { useId, useRef } from 'react'
import { createPortal } from 'react-dom'
import { useT } from '@/i18n'
import { useModalFocus } from '@/hooks/useModalFocus'

interface ConfirmModalProps {
  title: string
  body: string
  /** The word on the button that goes ahead: what it does, not "OK". */
  confirmLabel: string
  /** The button in the warning colour, for what deletes everything. */
  isDestructive?: boolean
  onConfirm: () => void
  onCancel: () => void
}

/** The question before something that cannot be undone. Focus starts on "Vazgeç", and Esc answers it. */
export function ConfirmModal({ title, body, confirmLabel, isDestructive = false, onConfirm, onCancel }: ConfirmModalProps): React.JSX.Element {
  const t = useT()
  const id = useId()
  const dialog = useRef<HTMLDivElement>(null)
  const cancel = useRef<HTMLButtonElement>(null)
  useModalFocus(dialog, cancel, onCancel)

  /* On the body: asked from inside a page, it still has to stand over the player and the toasts. */
  return createPortal(
    <div className="win-clip modal-scrim fixed inset-0 z-100 grid place-items-center p-6">
      <div
        ref={dialog}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={`${id}-title`}
        aria-describedby={`${id}-body`}
        className="w-full max-w-[460px] rounded-[20px] border border-white/12 bg-surf p-7 shadow-[0_40px_90px_-30px_rgba(0,0,0,.95)]"
      >
        <h2 id={`${id}-title`} className="text-18 font-semibold text-tx">
          {title}
        </h2>
        <p id={`${id}-body`} className="mt-3 text-16 leading-relaxed text-tx2">
          {body}
        </p>
        <div className="mt-7 flex flex-wrap justify-end gap-3">
          <button ref={cancel} type="button" className="btn-glass" onClick={onCancel}>
            {t('common.cancel')}
          </button>
          <button type="button" className={`btn-primary ${isDestructive ? 'is-destructive' : ''}`} onClick={onConfirm}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body
  )
}
