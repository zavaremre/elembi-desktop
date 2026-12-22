import { Art } from './Art'
import { RailArrows } from './RailArrows'
import { SeeAllCard } from './SeeAllCard'
import { SeeAllLink } from './SeeAllLink'
import { useRailScroll } from '@/hooks/useRailScroll'
import type { ReactNode } from 'react'

interface RowProps {
  title: string
  /** A few grey words beside the title: a count, or where the list comes from. */
  note?: string
  /** Opens the whole list. Without it the heading has no "See all": there is nowhere to go. */
  onSeeAll?: () => void
  /** The rail also ends in a "See all" card, for a row that is only the start of something long (a genre). */
  endCard?: boolean
  loading?: boolean
  empty?: string
  skeleton?: 'poster' | 'still'
  children: ReactNode
}

const SKELETON_COUNT = 9

/**
 * A section as on the home board "02 · Vitrin": the title with a small grey note beside it, and at the right
 * "See all" and two round arrows that move the rail under them. The arrows stand in the heading rather than
 * floating over the posters on hover, so they are there before the pointer is and never cover a card; they
 * dim at either end, and a row that fits the window has none. The rail itself runs off the window's right
 * edge.
 */
export function Row({ title, note, onSeeAll, endCard = false, loading, empty, skeleton = 'poster', children }: RowProps): React.JSX.Element {
  const rail = useRailScroll()
  const scrolls = rail.canLeft || rail.canRight

  return (
    <section className="relative pb-[calc(var(--section-gap)-var(--u)*16)]">
      <div className="flex min-h-[max(32px,calc(var(--u)*42.67))] items-center gap-[calc(var(--u)*24)] px-[var(--pad)] pb-[calc(var(--u)*10.67)]">
        <div className="flex min-w-0 flex-1 items-baseline gap-[calc(var(--u)*16)]">
          <h2 className="section-title min-w-0 truncate">{title}</h2>
          {note ? <span className="section-meta truncate">{note}</span> : null}
        </div>
        <div className="flex min-h-[max(32px,calc(var(--u)*42.67))] flex-none items-center gap-[calc(var(--u)*24)]">
          {onSeeAll && !loading && !empty ? <SeeAllLink title={title} onClick={onSeeAll} /> : null}
          {scrolls ? <RailArrows title={title} canLeft={rail.canLeft} canRight={rail.canRight} onScroll={rail.scroll} /> : null}
        </div>
      </div>

      {/* A failed row is not drawn at all: its page says the reason once (pageProblem.ts rowsProblem). */}
      {loading ? (
        <div className="scroller" aria-busy="true">
          {Array.from({ length: SKELETON_COUNT }, (_, i) => (
            <div key={`skeleton-${i}`} className={skeleton === 'poster' ? 'w-[var(--poster-w)]' : 'w-[var(--wide-w)]'}>
              <Art src={null} alt="" shape={skeleton} className="opacity-60" />
            </div>
          ))}
        </div>
      ) : empty ? (
        <p className="px-[var(--pad)] py-[calc(var(--u)*16)] text-[max(13px,calc(var(--u)*18))] font-medium text-tx3">{empty}</p>
      ) : (
        <div ref={rail.ref} className="scroller">
          {children}
          {endCard && onSeeAll ? <SeeAllCard title={title} onClick={onSeeAll} /> : null}
        </div>
      )}
    </section>
  )
}
