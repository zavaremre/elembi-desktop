import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type RefObject } from 'react'
import { keepInView } from '@/lib/keepInView'

interface PickerMenuOptions {
  count: number
  /** Place of the picked option, or -1. */
  picked: number
  onPick: (index: number) => void
}

export interface PickerMenu {
  isOpen: boolean
  /** The option the arrow keys stand on. */
  active: number
  rootRef: RefObject<HTMLDivElement | null>
  buttonRef: RefObject<HTMLButtonElement | null>
  listRef: RefObject<HTMLUListElement | null>
  toggle: () => void
  hover: (index: number) => void
  choose: (index: number) => void
  handleButtonKey: (event: KeyboardEvent) => void
  handleListKey: (event: KeyboardEvent) => void
}

/**
 * A button that opens a list to choose one thing from, with the keys a listbox promises: the arrows, Home and End move,
 * Enter and Space choose, Esc and Tab close. A press anywhere else closes it too.
 */
export function usePickerMenu({ count, picked, onPick }: PickerMenuOptions): PickerMenu {
  const [isOpen, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const rootRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const listRef = useRef<HTMLUListElement>(null)

  const open = (): void => {
    setActive(Math.max(picked, 0))
    setOpen(true)
  }
  const close = (): void => {
    setOpen(false)
    buttonRef.current?.focus({ preventScroll: true })
  }
  const choose = (index: number): void => {
    close()
    onPick(index)
  }

  useLayoutEffect(() => {
    if (isOpen) listRef.current?.focus({ preventScroll: true })
  }, [isOpen])

  useLayoutEffect(() => {
    const list = listRef.current
    const row = list?.children[active]
    if (isOpen && list && row instanceof HTMLElement) keepInView(list, row, 'nearest')
  }, [isOpen, active])

  useEffect(() => {
    if (!isOpen) return
    /* The focus is left where the press put it. */
    const handlePointer = (event: PointerEvent): void => {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target)) setOpen(false)
    }
    const handleBlur = (): void => setOpen(false)
    document.addEventListener('pointerdown', handlePointer, true)
    window.addEventListener('blur', handleBlur)
    return () => {
      document.removeEventListener('pointerdown', handlePointer, true)
      window.removeEventListener('blur', handleBlur)
    }
  }, [isOpen])

  const handleButtonKey = (event: KeyboardEvent): void => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
    event.preventDefault()
    open()
  }

  const handleListKey = (event: KeyboardEvent): void => {
    const moves: Readonly<Record<string, number>> = {
      ArrowDown: Math.min(active + 1, count - 1),
      ArrowUp: Math.max(active - 1, 0),
      Home: 0,
      End: count - 1
    }
    if (event.key in moves) {
      event.preventDefault()
      setActive(moves[event.key])
      return
    }
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      choose(active)
      return
    }
    if (event.key === 'Escape' || event.key === 'Tab') {
      event.preventDefault()
      /* The window listens for Esc too, to close what stands over the page. */
      event.stopPropagation()
      close()
    }
  }

  return {
    isOpen,
    active,
    rootRef,
    buttonRef,
    listRef,
    toggle: () => (isOpen ? close() : open()),
    hover: setActive,
    choose,
    handleButtonKey,
    handleListKey
  }
}
