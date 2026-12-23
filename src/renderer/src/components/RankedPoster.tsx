import { poster } from '@/lib/img'
import type { TmdbItem } from '@shared/types'
import { PosterCard } from './PosterCard'

interface RankedPosterProps {
  item: TmdbItem
  /** From 1. */
  rank: number
  onOpen: () => void
}

/** A place in a chart: the poster with its rank drawn in outline at its left, half behind it from ten on. */
export function RankedPoster({ item, rank, onOpen }: RankedPosterProps): React.JSX.Element {
  return (
    <div className="relative w-[var(--wide-w)] flex-none pl-[calc(var(--wide-w)-var(--poster-w))]">
      <span
        aria-hidden="true"
        className="pointer-events-none absolute bottom-[calc(var(--u)*46)] left-0 text-[calc(var(--u)*150)] leading-none font-bold tracking-[-0.06em] text-transparent"
        style={{ WebkitTextStroke: '2px rgb(255 255 255 / .35)' }}
      >
        {rank}
      </span>
      <div className="relative">
        <PosterCard title={item.title} image={poster(item.poster)} kind={item.kind} rating={item.rating} meta={item.year} onOpen={onOpen} />
      </div>
    </div>
  )
}
