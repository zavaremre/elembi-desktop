import { useState } from 'react'
import { teamInitials } from '@/lib/sportBoard'

/**
 * A side on a card's field: its crest inside a 56 px light round plate (the plate colour of the channel logos), held
 * whole with room round it; with no crest, or one that fails to load, its letters on the same plate.
 */
export function TeamPlate({ name, crest }: { name: string; crest?: string | null }): React.JSX.Element {
  const [failed, setFailed] = useState<string | null>(null)
  const shown = crest && failed !== crest ? crest : null
  return (
    <span className="grid size-[calc(var(--sk)*56)] flex-none place-items-center overflow-hidden rounded-full bg-plate text-[calc(var(--sk)*13)] leading-none font-extrabold tracking-[0.02em] text-ink">
      {shown ? (
        <img src={shown} alt="" loading="lazy" draggable={false} onError={() => setFailed(shown)} className="size-full object-contain p-[calc(var(--sk)*9)]" />
      ) : (
        <span aria-hidden="true">{teamInitials(name)}</span>
      )}
    </span>
  )
}
