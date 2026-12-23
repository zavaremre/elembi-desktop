import { useState } from 'react'
import type { ReactNode } from 'react'

interface ChannelLogoProps {
  name: string
  logo: string | null
  /** The fallback initials' size in px, for when there is no logo to draw. */
  size: number
  /** The parent is already the logo's own safe area inside a larger plate, so the picture fills it. */
  isFramed?: boolean
  /** Drawn in place of the initials, where the plate stands alone and has to say which channel it is. */
  fallback?: ReactNode
}

/**
 * A channel's logo drawn inside the plate its parent gives it, at one size
 * whatever the provider sends. Without a logo, or with one that fails to load,
 * the channel's initials stand in rather than an empty plate.
 *
 * The picture is fitted by its own aspect ratio into the same safe area of
 * every plate (contain, never cover): panels send logos square, wide, padded
 * or cut to the letters, and an edge-to-edge one used to fill the plate and
 * read oversized while a padded one read tiny. The plate must be positioned
 * (.plate is).
 */
export function ChannelLogo({ name, logo, size, isFramed = false, fallback }: ChannelLogoProps): React.JSX.Element {
  const [failed, setFailed] = useState(false)

  if (!logo || failed) {
    if (fallback) return <>{fallback}</>
    const initials = name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((word) => word[0])
      .join('')
      .toLocaleUpperCase('tr-TR')
    return (
      <span aria-hidden="true" className="font-disp font-black text-ink/70" style={{ fontSize: size }}>
        {initials}
      </span>
    )
  }
  return (
    <img
      src={logo}
      alt=""
      loading="lazy"
      decoding="async"
      draggable={false}
      onError={() => setFailed(true)}
      /* Placed against the plate rather than sized in its flow: inside a grid
         a percentage height resolved to the picture's own, so a 300 px logo
         was drawn at that and cropped. 14% / 12% keeps every logo clear of
         the plate's rounded corners. */
      className={isFramed ? 'absolute inset-0 h-full w-full object-contain' : 'absolute inset-x-[12%] inset-y-[14%] h-[72%] w-[76%] object-contain'}
    />
  )
}
