/* In parts of a hundred of the sign's diameter. The disc shows a little outside its ring: on our dark cards the ring
   would otherwise be lost. */
const SIZE = 100
const CENTRE = SIZE / 2
const RING_WIDTH = 8
const RING_INSET = 4
const RING_RADIUS = CENTRE - RING_INSET - RING_WIDTH / 2
const LETTERING = 37
/** Half of Manrope's figure height, which puts the figures' middle, not the line's, on the disc's. */
const LETTERING_DROP = LETTERING * 0.36

/**
 * The cinemas' 18+ sign, drawn here: a white disc, a thick ring and the number (Emre, 2026-12-22: "sinemadaki akıllı
 * işaretlerden"). The phones and TVs draw it to the same measures. Decorative: what stands beside it says it in words.
 */
export function AdultSign({ className }: { className?: string }): React.JSX.Element {
  return (
    <svg viewBox={`0 0 ${SIZE} ${SIZE}`} aria-hidden="true" className={className}>
      <circle cx={CENTRE} cy={CENTRE} r={CENTRE} className="fill-white" />
      <circle cx={CENTRE} cy={CENTRE} r={RING_RADIUS} strokeWidth={RING_WIDTH} className="fill-none stroke-ink" />
      <text
        x={CENTRE}
        y={CENTRE + LETTERING_DROP}
        textAnchor="middle"
        fontSize={LETTERING}
        className="fill-ink font-extrabold tracking-[-0.03em]"
      >
        18+
      </text>
    </svg>
  )
}
