import { useEffect, useState } from 'react'

/** The layout's 1920-wide design unit in px, as index.css sets --u: clamp(0.6px, 100vw / 1920, 1px). */
const unitOf = (width: number): number => Math.min(1, Math.max(0.6, width / 1920))

/** --u in px, kept up to date with the window, for sizes that script has to know (a windowed list's rows). */
export function useViewportUnit(): number {
  const [unit, setUnit] = useState(() => unitOf(window.innerWidth))
  useEffect(() => {
    const update = (): void => setUnit(unitOf(window.innerWidth))
    window.addEventListener('resize', update)
    return () => window.removeEventListener('resize', update)
  }, [])
  return unit
}
