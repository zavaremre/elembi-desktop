import { useEffect, useRef, type RefObject } from 'react'

/**
 * What every dialog over the app does with the keyboard: focus starts on `first`, stays among the dialog's buttons
 * and goes back where it was when the dialog closes; Esc gives the dialog's safe answer. The keys are caught on the
 * window's capture phase, so the player's and the search shortcut's own Esc and Tab handlers never see them.
 */
export function useModalFocus(
  dialog: RefObject<HTMLElement | null>,
  first: RefObject<HTMLButtonElement | null>,
  onEscape: () => void
): void {
  const latestEscape = useRef(onEscape)
  latestEscape.current = onEscape

  useEffect(() => {
    const before = document.activeElement instanceof HTMLElement ? document.activeElement : null
    first.current?.focus()
    const handleKey = (e: KeyboardEvent): void => {
      /* A list open inside the dialog closes itself on both keys (usePickerMenu). */
      if (e.target instanceof Element && dialog.current?.contains(e.target) && e.target.closest('[role="listbox"]')) return
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopImmediatePropagation()
        latestEscape.current()
        return
      }
      if (e.key !== 'Tab') return
      const buttons = [...(dialog.current?.querySelectorAll<HTMLButtonElement>('button:not([tabindex="-1"])') ?? [])]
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
  }, [dialog, first])
}
