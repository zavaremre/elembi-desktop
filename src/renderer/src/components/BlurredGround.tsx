import type { ReactNode } from 'react'

const BLUR = 'blur(calc(var(--u) * 60))'

interface BlurredGroundProps {
  /** The poster or portrait whose colours the card takes. */
  src: string | null | undefined
  /** What darkens it under the words. */
  shade: string
  /** Stands in where there is no picture. */
  children?: ReactNode
}

/**
 * A card's ground (board P04, Apple TV TvBentoFeature and TvTitleHead): the poster blurred across it, so behind the
 * words it reads as the poster's colours rather than as a picture. The card around it says its corners.
 */
export function BlurredGround({ src, shade, children }: BlurredGroundProps): React.JSX.Element {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]">
      {src ? (
        <img
          key={src}
          src={src}
          alt=""
          draggable={false}
          className="fadein absolute inset-0 h-full w-full object-cover"
          style={{ filter: BLUR, opacity: 0.75, transform: 'scale(1.2)' }}
        />
      ) : (
        children
      )}
      <div className="absolute inset-0 rounded-[inherit] shadow-[inset_0_0_0_1px_rgb(255_255_255/0.08)]" style={{ backgroundImage: shade }} />
    </div>
  )
}
