import { useViewportWidth } from './useViewportWidth'

/** The layout's 1920-wide design unit in px, as index.css sets --u: clamp(0.6px, 100vw / 1920, 0.75px). */
const unitOf = (width: number): number => Math.min(0.75, Math.max(0.6, width / 1920))

/** --u in px, kept up to date with the window, for sizes that script has to know (a windowed list's rows). */
export function useViewportUnit(): number {
  return unitOf(useViewportWidth())
}
