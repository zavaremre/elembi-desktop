import { useEffect, useState, type RefObject } from 'react'

/** Whether the element has been scrolled out over the top of the page. */
export function useScrolledPast(element: RefObject<HTMLElement | null>): boolean {
  const [isPast, setIsPast] = useState(false)

  useEffect(() => {
    if (!element.current) return
    const observer = new IntersectionObserver((entries) => {
      const entry = entries.at(-1)
      /* Out of view it is either above the page's middle or, on a page not scrolled that far yet, below it. */
      if (entry) setIsPast(!entry.isIntersecting && entry.boundingClientRect.top < window.innerHeight / 2)
    })
    observer.observe(element.current)
    return () => observer.disconnect()
  }, [element])

  return isPast
}
