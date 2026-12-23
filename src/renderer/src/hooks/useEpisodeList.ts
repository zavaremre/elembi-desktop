import { useLayoutEffect, useRef, type KeyboardEvent, type RefObject } from 'react'
import { keepInView } from '@/lib/keepInView'

export interface EpisodeListHandles {
  listRef: RefObject<HTMLUListElement | null>
  handleKeyDown: (event: KeyboardEvent) => void
}

/**
 * The episodes scroll inside their panel: a season opens at the episode the viewer is on, else at its start, and the
 * arrow keys walk the rows, so sixty of them need not be tabbed through.
 */
export function useEpisodeList(
  season: number,
  /** The current episode's row, when it is in this season. */
  currentKey: string | null,
  /** The rows stand. */
  isReady: boolean,
  /** The rows carry pictures, which makes them higher: the place in the list is found again when that changes. */
  hasStills: boolean
): EpisodeListHandles {
  const listRef = useRef<HTMLUListElement>(null)

  useLayoutEffect(() => {
    const list = listRef.current
    if (!list || !isReady) return
    const row = currentKey === null ? null : list.querySelector<HTMLElement>('[aria-current]')
    if (row) keepInView(list, row, 'centre')
    else list.scrollTop = 0
  }, [season, currentKey, isReady, hasStills])

  const handleKeyDown = (event: KeyboardEvent): void => {
    const rows = [...(listRef.current?.querySelectorAll<HTMLButtonElement>('button') ?? [])]
    const at = rows.findIndex((row) => row === document.activeElement)
    if (at < 0) return
    const moves: Readonly<Record<string, number>> = {
      ArrowDown: Math.min(at + 1, rows.length - 1),
      ArrowUp: Math.max(at - 1, 0),
      Home: 0,
      End: rows.length - 1
    }
    if (!(event.key in moves)) return
    event.preventDefault()
    const next = rows[moves[event.key]]
    next.focus({ preventScroll: true })
    if (listRef.current) keepInView(listRef.current, next, 'nearest')
  }

  return { listRef, handleKeyDown }
}
