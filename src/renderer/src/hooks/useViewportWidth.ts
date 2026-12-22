import { useEffect, useState } from 'react'

/** The window's width in px, kept up to date, for what script has to lay out itself (a windowed list's columns). */
export function useViewportWidth(): number {
  const [width, setWidth] = useState(window.innerWidth)
  useEffect(() => {
    const update = (): void => setWidth(window.innerWidth)
    window.addEventListener('resize', update)
    return () => window.removeEventListener('resize', update)
  }, [])
  return width
}
