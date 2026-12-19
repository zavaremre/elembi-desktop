import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

export interface CardMenuItem {
  key: string
  label: string
  danger?: boolean
  run: () => void
}

interface CardMenuProps {
  /** What the menu is about, read first by a screen reader. */
  label: string
  items: CardMenuItem[]
  /** Where it opens: the pointer for a right click, the card's corner from the keyboard. */
  at: { x: number; y: number }
  onClose: () => void
}

const EDGE = 8

/**
 * A card's own menu, the desktop's answer to the phones' long press (elembi-mobile useCardActions.ts): opened
 * by a right click, Shift+F10 or the context-menu key, moved through with the arrow keys, Home and End, and
 * closed by Esc, Tab, a click elsewhere or choosing an item. Focus goes back to the card it came from.
 */
export function CardMenu({ label, items, at, onClose }: CardMenuProps): React.JSX.Element {
  const ref = useRef<HTMLDivElement>(null)
  const [position, setPosition] = useState(at)
  const [active, setActive] = useState(0)

  /* Kept inside the window: a click near the right or bottom edge opens it leftwards or upwards. */
  useLayoutEffect(() => {
    const box = ref.current?.getBoundingClientRect()
    if (!box) return
    setPosition({
      x: Math.max(EDGE, Math.min(at.x, window.innerWidth - box.width - EDGE)),
      y: Math.max(EDGE, Math.min(at.y, window.innerHeight - box.height - EDGE))
    })
  }, [at])

  useEffect(() => {
    ref.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')[active]?.focus()
  }, [active])

  useEffect(() => {
    const handlePointer = (event: PointerEvent): void => {
      if (!ref.current?.contains(event.target as Node)) onClose()
    }
    const handleScroll = (): void => onClose()
    window.addEventListener('pointerdown', handlePointer, true)
    window.addEventListener('blur', handleScroll)
    window.addEventListener('resize', handleScroll)
    document.getElementById('page')?.addEventListener('scroll', handleScroll, { passive: true })
    return () => {
      window.removeEventListener('pointerdown', handlePointer, true)
      window.removeEventListener('blur', handleScroll)
      window.removeEventListener('resize', handleScroll)
      document.getElementById('page')?.removeEventListener('scroll', handleScroll)
    }
  }, [onClose])

  const handleKeyDown = (event: React.KeyboardEvent): void => {
    const last = items.length - 1
    const moves: Record<string, number> = {
      ArrowDown: active === last ? 0 : active + 1,
      ArrowUp: active === 0 ? last : active - 1,
      Home: 0,
      End: last
    }
    if (event.key in moves) {
      event.preventDefault()
      setActive(moves[event.key])
      return
    }
    if (event.key === 'Escape' || event.key === 'Tab') {
      event.preventDefault()
      event.stopPropagation()
      onClose()
    }
  }

  return createPortal(
    <div
      ref={ref}
      role="menu"
      aria-label={label}
      onKeyDown={handleKeyDown}
      onContextMenu={(event) => event.preventDefault()}
      style={{ left: position.x, top: position.y }}
      className="fadein fixed z-95 min-w-[max(200px,calc(var(--u)*260))] overflow-hidden rounded-[calc(var(--u)*16)] border border-white/14 bg-ink2/95 py-[calc(var(--u)*6)] shadow-[0_26px_60px_-20px_rgba(0,0,0,.9)] backdrop-blur-[20px]"
    >
      {items.map((item, index) => (
        <button
          key={item.key}
          type="button"
          role="menuitem"
          tabIndex={index === active ? 0 : -1}
          onMouseEnter={() => setActive(index)}
          onClick={() => {
            onClose()
            item.run()
          }}
          className={`flex min-h-[44px] w-full items-center px-[calc(var(--u)*18)] text-left text-[max(13.5px,calc(var(--u)*17))] font-semibold outline-none focus-visible:bg-white focus-visible:text-ink hover:bg-white hover:text-ink ${
            item.danger ? 'text-live' : 'text-tx'
          }`}
        >
          {item.label}
        </button>
      ))}
    </div>,
    document.body
  )
}

/** The keys that open a card's menu from the keyboard, as on every desktop. */
export function isMenuKey(event: React.KeyboardEvent): boolean {
  return event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')
}

/** A card's right click and menu keys, opening at the pointer or, from the keyboard, at the card's corner. */
export function menuHandlers(onMenu?: (at: { x: number; y: number }, origin: HTMLElement) => void): {
  onContextMenu?: (event: React.MouseEvent<HTMLElement>) => void
  onKeyDown?: (event: React.KeyboardEvent<HTMLElement>) => void
} {
  if (!onMenu) return {}
  return {
    onContextMenu: (event) => {
      event.preventDefault()
      onMenu({ x: event.clientX, y: event.clientY }, event.currentTarget)
    },
    onKeyDown: (event) => {
      if (!isMenuKey(event)) return
      event.preventDefault()
      const box = event.currentTarget.getBoundingClientRect()
      onMenu({ x: box.left + box.width / 2, y: box.top + box.height / 2 }, event.currentTarget)
    }
  }
}
