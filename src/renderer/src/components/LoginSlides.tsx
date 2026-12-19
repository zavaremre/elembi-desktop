import { useEffect, useState } from 'react'
import slide1 from '@/assets/login/login-slide-1.webp'
import slide2 from '@/assets/login/login-slide-2.webp'
import slide3 from '@/assets/login/login-slide-3.webp'
import slide4 from '@/assets/login/login-slide-4.webp'
import slide5 from '@/assets/login/login-slide-5.webp'

/** The TV's sign-in pictures (elembi-mobile assets/tv), in its order. */
export const LOGIN_SLIDES = [slide1, slide2, slide3, slide4, slide5]

/** How long each picture leads and how long the next takes to fade in, as on the TV (useLoginSlides). */
const SLIDE_MS = 8000
const CROSSFADE_MS = 1200

/** Which slide is in front; still under reduced motion. */
export function useLoginSlide(): number {
  const [current, setCurrent] = useState(0)
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const timer = window.setInterval(() => setCurrent((i) => (i + 1) % LOGIN_SLIDES.length), SLIDE_MS)
    return () => window.clearInterval(timer)
  }, [])
  return current
}

/**
 * The sign-in screen's background, as the TV's Giriş board: full-bleed pictures that cross-fade every eight
 * seconds with a slow push-in, darkened towards the left where the text sits.
 */
export function LoginSlides({ current }: { current: number }): React.JSX.Element {
  /* Slides only move forward, so the one fading out is the one before. */
  const previous = (current - 1 + LOGIN_SLIDES.length) % LOGIN_SLIDES.length
  return (
    <div aria-hidden="true" className="absolute inset-0 overflow-hidden">
      {LOGIN_SLIDES.map((src, i) => (
        <img
          key={src}
          src={src}
          alt=""
          draggable={false}
          className={`ken-burns-layer absolute inset-0 h-full w-full object-cover transition-opacity ease-in-out motion-reduce:transition-none ${
            i === current ? 'ken-burns opacity-100' : i === previous ? 'ken-burns opacity-0' : 'opacity-0'
          }`}
          style={{ transitionDuration: `${CROSSFADE_MS}ms` }}
        />
      ))}
      {/* The pictures' darkening, kept off the moving layer so it is never repainted. */}
      <div className="absolute inset-0 bg-black/25" />
      <div className="absolute inset-0 bg-[linear-gradient(90deg,var(--color-ink)_0%,rgba(8,9,11,.8)_38%,rgba(8,9,11,.3)_100%)]" />
    </div>
  )
}
