import { useState } from 'react'
import { LettersCrest } from '../LettersCrest'

const PLATE = 'size-[calc(var(--sk)*56)]'

/**
 * A side on a card's field: its crest inside a 56 px light round plate (the plate colour of the channel logos), held
 * whole with room round it; with no crest, or one that fails to load, its letters on the same plate.
 */
export function TeamPlate({ name, crest }: { name: string; crest?: string | null }): React.JSX.Element {
  const [failed, setFailed] = useState<string | null>(null)
  if (!crest || failed === crest) return <LettersCrest name={name} letters={3} className={PLATE} />
  return (
    <span className={`grid flex-none place-items-center overflow-hidden rounded-full bg-plate ${PLATE}`}>
      <img src={crest} alt="" loading="lazy" draggable={false} onError={() => setFailed(crest)} className="size-full object-contain p-[calc(var(--sk)*9)]" />
    </span>
  )
}
