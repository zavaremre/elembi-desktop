import { useState } from 'react'

interface ChannelLogoProps {
  name: string
  logo: string | null
  /** The fallback initials' size in px, for when there is no logo to draw. */
  size: number
}

/**
 * A channel's logo drawn inside the plate its parent gives it, at one size
 * whatever the provider sends. Without a logo, or with one that fails to load,
 * the channel's initials stand in rather than an empty plate.
 */
export function ChannelLogo({ name, logo, size }: ChannelLogoProps): React.JSX.Element {
  const [failed, setFailed] = useState(false)

  if (!logo || failed) {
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
      /* max-* rather than h-full: the plates are flex boxes of a fixed size,
         and inside a grid h-full resolved to the image's own height, so a
         300 px logo was drawn at that and cropped by the plate. */
      className="max-h-full max-w-full object-contain"
    />
  )
}
