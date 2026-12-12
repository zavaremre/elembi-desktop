import {
  FILM_STRIP_ASPECT,
  FILM_STRIP_BOX,
  FILM_STRIP_CENTRE,
  FILM_STRIP_DOT,
  FILM_STRIP_LOWER_EDGE,
  FILM_STRIP_UPPER_EDGE
} from './filmStripPaths'

const VIEW_BOX = `${FILM_STRIP_BOX.left} ${FILM_STRIP_BOX.top} ${FILM_STRIP_BOX.width} ${FILM_STRIP_BOX.height}`

/* The accent dot in the drawing's own units. */
const DOT_X = FILM_STRIP_DOT.x * FILM_STRIP_BOX.width
const DOT_Y = FILM_STRIP_BOX.top + FILM_STRIP_DOT.y * FILM_STRIP_BOX.height
const DOT_R = FILM_STRIP_DOT.radius * FILM_STRIP_BOX.height
/* A ring grows to five times the dot, as on the phone. */
const RING_R = DOT_R * 5

/**
 * The splash's film strip, as the phone draws it (elembi-mobile components/splash/FilmStrip.tsx): it unspools
 * left to right, then keeps rolling, and the logo's red dot pops onto it and sends out rings. Timings and
 * curves are the phone's; the motion itself is the `film-*` classes in index.css, which rest under reduced
 * motion with the strip shown whole and the dot in place.
 */
export function FilmStrip({ className = '' }: { className?: string }): React.JSX.Element {
  return (
    <svg
      viewBox={VIEW_BOX}
      className={`block w-full overflow-visible ${className}`}
      style={{ aspectRatio: FILM_STRIP_ASPECT }}
      aria-hidden="true"
    >
      <g className="film-unspool">
        <path d={FILM_STRIP_CENTRE} fill="none" stroke="var(--color-tx)" strokeOpacity={0.1} strokeWidth={120} />
        <path
          d={FILM_STRIP_CENTRE}
          className="film-roll"
          fill="none"
          stroke="var(--color-ink)"
          strokeWidth={66}
          strokeDasharray="84 23"
        />
        <path
          d={FILM_STRIP_LOWER_EDGE}
          className="film-roll"
          fill="none"
          stroke="var(--color-ink)"
          strokeWidth={12}
          strokeDasharray="12 14.75"
        />
        <path
          d={FILM_STRIP_UPPER_EDGE}
          className="film-roll"
          fill="none"
          stroke="var(--color-ink)"
          strokeWidth={12}
          strokeDasharray="12 14.75"
        />
      </g>
      <circle className="film-ring" cx={DOT_X} cy={DOT_Y} r={RING_R} fill="none" stroke="var(--color-dot)" strokeWidth={12} />
      <circle
        className="film-ring film-ring-late"
        cx={DOT_X}
        cy={DOT_Y}
        r={RING_R}
        fill="none"
        stroke="var(--color-dot)"
        strokeWidth={12}
      />
      <circle className="film-dot" cx={DOT_X} cy={DOT_Y} r={DOT_R} fill="var(--color-dot)" />
    </svg>
  )
}
