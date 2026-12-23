import { useMediaQuery } from './useMediaQuery'

/** How many posters stand beside each other on a page as wide as the window: --posters in index.css, for what CSS cannot lay out. */
export function usePosterSlots(): number {
  const isMedium = useMediaQuery('(min-width: 1240px)')
  const isLarge = useMediaQuery('(min-width: 1560px)')
  const isWidest = useMediaQuery('(min-width: 1760px)')
  if (isWidest) return 9
  if (isLarge) return 8
  return isMedium ? 7 : 6
}
