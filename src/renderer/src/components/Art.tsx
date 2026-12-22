import { useState } from 'react'
import type { ReactNode } from 'react'

type Shape = 'poster' | 'still' | 'fill' | 'box'

interface ArtProps {
  src: string | null | undefined
  /** Larger copies of the same picture, so a wide stage on a 2x screen gets enough pixels (`sizes` says how wide it is drawn). */
  srcSet?: string
  sizes?: string
  /** On screen at once and the largest picture on the page (the home hero): asked for first, not lazily. */
  priority?: boolean
  alt: string
  shape?: Shape
  contain?: boolean
  /**
   * Which edge of the image to keep when `cover` has to crop it. Backdrops are
   * wider than the stage they fill, so the default centre crop eats the top of
   * the frame — where the subject usually is. 'upper' keeps the part a fifth
   * of the way down, for a card nearly as tall as the picture.
   */
  anchor?: 'top' | 'upper'
  /** Drops the darkening scrim; for tiles that carry no text. */
  flat?: boolean
  className?: string
  /** Drawn where there is no picture, or the picture would not load (a typographic poster, a title's tone). */
  fallback?: ReactNode
  /** The picture would not load: a dead link at the provider. */
  onError?: () => void
  children?: ReactNode
}

/**
 * 'box' adds no positioning so the element keeps .art's own `position: relative`.
 * Forcing it static would let .art::before and the overlay children resolve
 * against an outer ancestor and cover the whole card.
 */
const SHAPE: Record<Shape, string> = { poster: 'poster', still: 'still', fill: 'absolute inset-0', box: '' }

/** Key art with a colour-matched loading skeleton and the pointer-driven specular sheen. */
export function Art({ src, srcSet, sizes, priority, alt, shape = 'poster', contain, anchor, flat, className = '', fallback, onError, children }: ArtProps): React.JSX.Element {
  const [ready, setReady] = useState(false)
  /* Kept by its address, so a card handed a new picture tries it rather than staying on the fallback. */
  const [failedSrc, setFailedSrc] = useState<string | null>(null)
  const missing = !src || failedSrc === src

  return (
    <div
      className={`art ${SHAPE[shape]} ${flat ? 'flat' : ''} ${className}`}
    >
      {src && !missing ? (
        <img
          src={src}
          srcSet={srcSet}
          sizes={srcSet ? sizes : undefined}
          alt={alt}
          loading={priority ? 'eager' : 'lazy'}
          fetchPriority={priority ? 'high' : undefined}
          decoding="async"
          draggable={false}
          className={`${ready ? 'ready' : ''} ${contain ? 'contain' : ''} ${anchor ? `anchor-${anchor}` : ''}`}
          onLoad={() => setReady(true)}
          onError={() => {
            setReady(false)
            setFailedSrc(src)
            onError?.()
          }}
        />
      ) : null}
      {missing ? fallback : null}
      {children}
    </div>
  )
}
