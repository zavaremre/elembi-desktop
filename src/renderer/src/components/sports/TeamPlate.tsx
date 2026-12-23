import { useState } from 'react'
import { LettersCrest } from '../LettersCrest'

interface TeamPlateProps {
  name: string
  crest?: string | null
  /** The plate's size, and the room round the crest in it. */
  className?: string
  inset?: string
}

/**
 * A side on a card's field: its crest inside a 56 px light round plate (the plate colour of the channel logos), held
 * whole with room round it; with no crest, or one that fails to load, its letters on the same plate.
 */
export function TeamPlate({ name, crest, className = 'size-[56px]', inset = 'p-[9px]' }: TeamPlateProps): React.JSX.Element {
  const [failed, setFailed] = useState<string | null>(null)
  if (!crest || failed === crest) return <LettersCrest name={name} letters={3} className={className} />
  return (
    <span className={`grid flex-none place-items-center overflow-hidden rounded-full bg-plate ${className}`}>
      <img src={crest} alt="" loading="lazy" draggable={false} onError={() => setFailed(crest)} className={`size-full object-contain ${inset}`} />
    </span>
  )
}
