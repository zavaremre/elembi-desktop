import { useLayoutEffect, useState } from 'react'

export interface WholeLines {
  /** For the box, whose height is not the words' to decide; the words are its only child. */
  ref: (node: HTMLElement | null) => void
  /** How many whole lines the box has room for; null until it is measured. */
  lines: number | null
  /** How many lines the words take with nothing cut off; null until they are measured. */
  needed: number | null
  /** Whether the words need more lines than that. */
  isCut: boolean
}

/* A height worked out from sub-pixel units can fall a fraction short of a line it holds. */
const EPSILON = 1

/** Cuts words at the last line their box shows whole, instead of through the middle of one. */
export function useWholeLines(words: string): WholeLines {
  const [box, setBox] = useState<HTMLElement | null>(null)
  const [fit, setFit] = useState<{ lines: number; needed: number } | null>(null)

  useLayoutEffect(() => {
    if (!box) {
      setFit(null)
      return
    }
    const measure = (): void => {
      const lineHeight = Number.parseFloat(getComputedStyle(box).lineHeight)
      if (!(lineHeight > 0)) return
      const lines = Math.max(1, Math.floor((box.clientHeight + EPSILON) / lineHeight))
      const needed = Math.ceil(((box.firstElementChild?.scrollHeight ?? 0) - EPSILON) / lineHeight)
      setFit((last) => (last?.lines === lines && last.needed === needed ? last : { lines, needed }))
    }
    measure()
    const size = new ResizeObserver(measure)
    size.observe(box)
    return () => size.disconnect()
  }, [box, words])

  return { ref: setBox, lines: fit?.lines ?? null, needed: fit?.needed ?? null, isCut: fit !== null && fit.needed > fit.lines }
}
