import { useEffect, useRef, type ReactNode } from 'react'
import { useT } from '@/i18n'

interface SideSheetProps {
  open: boolean
  title: string
  /** Beside the title: how many results the choices leave. */
  note?: string
  /** Pinned to the foot: the sheet's buttons. */
  footer?: ReactNode
  onClose: () => void
  children: ReactNode
}

/**
 * The TV's side sheet (board "04b · Filtre") for a mouse: a glass panel from the right edge over a dimmed
 * page. Esc or a click on the page closes it; focus goes into it on opening and back to the control that
 * opened it on closing.
 */
export function SideSheet({ open, title, note, footer, onClose, children }: SideSheetProps): React.JSX.Element | null {
  const t = useT()
  const panel = useRef<HTMLElement>(null)
  const close = useRef(onClose)
  close.current = onClose

  useEffect(() => {
    if (!open) return
    const opener = document.activeElement as HTMLElement | null
    panel.current?.focus()
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') close.current()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      opener?.focus()
    }
  }, [open])

  if (!open) return null
  return (
    <div className="fixed inset-0 z-80">
      <button type="button" aria-label={t('win.close')} tabIndex={-1} onClick={onClose} className="absolute inset-0 cursor-default bg-black/45" />
      <aside
        ref={panel}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="glass absolute top-3 right-3 bottom-3 flex w-[min(420px,calc(100vw-24px))] flex-col rounded-[var(--radius-panel)] outline-none"
      >
        <div className="flex items-baseline justify-between gap-3 px-7 pt-7 pb-5">
          <h2 className="text-[22px] font-bold tracking-[-0.02em]">{title}</h2>
          {note ? <span className="text-[13.5px] font-medium text-tx3 tabular-nums">{note}</span> : null}
        </div>
        <div className="scroll-list flex min-h-0 flex-1 flex-col gap-6 px-7 pb-6">{children}</div>
        {footer ? <div className="flex gap-2.5 border-t border-white/8 px-7 py-5">{footer}</div> : null}
      </aside>
    </div>
  )
}
