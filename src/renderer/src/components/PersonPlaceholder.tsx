import { useId } from 'react'

interface PersonPlaceholderProps {
  /** The part of the drawing shown; the whole portrait unless a round photo needs the head closer. */
  viewBox?: string
}

/**
 * Someone without a photo: a head and shoulders on Gece Siyahı, cropped by the card as a portrait is. The
 * card's name says who it is, so screen readers skip it. The phones and TVs draw the same picture
 * (elembi-mobile apps/native/src/components/discover/PersonPlaceholder.tsx). Fills its parent.
 */
export function PersonPlaceholder({ viewBox = '0 0 96 144' }: PersonPlaceholderProps): React.JSX.Element {
  const id = useId()
  const ground = `${id}ground`
  const figure = `${id}figure`

  return (
    <svg viewBox={viewBox} preserveAspectRatio="xMidYMid slice" aria-hidden="true" className="absolute inset-0 z-1 size-full">
      <defs>
        <linearGradient id={ground} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="144">
          <stop offset="0" stopColor="var(--color-portrait-from)" />
          <stop offset="1" stopColor="var(--color-portrait-to)" />
        </linearGradient>
        {/* One light over the whole figure, so the shoulders carry on from the head. */}
        <linearGradient id={figure} gradientUnits="userSpaceOnUse" x1="0" y1="34" x2="0" y2="146">
          <stop offset="0" stopColor="var(--color-figure-from)" />
          <stop offset="1" stopColor="var(--color-figure-to)" />
        </linearGradient>
      </defs>
      <rect width="96" height="144" fill={`url(#${ground})`} />
      <path
        d="M48 36C59 36 67 45 67 57.5C67 71 58.6 81.5 48 81.5C37.4 81.5 29 71 29 57.5C29 45 37 36 48 36ZM48 91C74 91 96 108 99 146L-3 146C0 108 22 91 48 91Z"
        fill={`url(#${figure})`}
      />
    </svg>
  )
}
