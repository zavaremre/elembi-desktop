import { useLayoutEffect, useRef } from 'react'

/** Keys that move within a menu and mean something else to the player behind it. */
const OWN_KEYS: ReadonlySet<string> = new Set([' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End'])

export interface PlayerSurface {
  ref: React.RefObject<HTMLDivElement | null>
  onKeyDown: (event: React.KeyboardEvent) => void
}

/** What the player's menus and its episode drawer share: their own keys, and the focus going back where it came from. */
export function usePlayerSurface(): PlayerSurface {
  const ref = useRef<HTMLDivElement>(null)

  // A surface is drawn right after its button. Opened from the keyboard, it hands the focus back there when it
  // closes. A mouse leaves no focus on the button, and handing it one would take Space away from the player.
  useLayoutEffect(() => {
    const surface = ref.current
    const opener = surface?.previousElementSibling
    if (!(opener instanceof HTMLElement) || document.activeElement !== opener) return
    return () => {
      if (surface?.contains(document.activeElement)) opener.focus()
    }
  }, [])

  return {
    ref,
    onKeyDown: (event) => {
      if (OWN_KEYS.has(event.key)) event.stopPropagation()
    }
  }
}
