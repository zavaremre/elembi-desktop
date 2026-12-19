import { useEffect, useState, type Dispatch, type SetStateAction } from 'react'

/** The TV's slide time (home/HomeHero.kt ROTATE_MS). */
export const HERO_ROTATE_MS = 7600

interface HeroRotationOptions {
  count: number
  /** False holds the slide: the pointer or focus on the hero, the player over Home, the window out of sight. */
  running: boolean
  /** Kept above Home, so coming back to Home shows the slide it left on. */
  slide: number
  onSlide: Dispatch<SetStateAction<number>>
}

export interface HeroRotation {
  /** The slide shown, always within the list. */
  index: number
  /** The arrows: moves by one and gives the new slide its full time. */
  step: (by: number) => void
}

const wrap = (value: number, count: number): number => ((value % count) + count) % count

function prefersReducedMotion(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/**
 * The hero's turn every 7.6 s. Held while not running; once it runs again the slide on screen gets its full time
 * (Android TV HomeHero.resume()), so a viewer back from the player never sees it jump at once.
 */
export function useHeroRotation({ count, running, slide, onSlide }: HeroRotationOptions): HeroRotation {
  /* Bumped on manual navigation so the timer starts over. */
  const [epoch, setEpoch] = useState(0)

  useEffect(() => {
    if (!running || count < 2 || prefersReducedMotion()) return
    const timer = window.setInterval(() => onSlide((i) => wrap(i + 1, count)), HERO_ROTATE_MS)
    return () => window.clearInterval(timer)
  }, [count, running, epoch, onSlide])

  const step = (by: number): void => {
    if (count === 0) return
    onSlide((i) => wrap(i + by, count))
    setEpoch((value) => value + 1)
  }

  return { index: count > 0 ? wrap(slide, count) : 0, step }
}
