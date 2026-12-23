import type { CSSProperties } from 'react'
import { RelatedRow } from './RelatedRow'
import type { Favorites } from '@/hooks/useFavorites'
import { usePosterSlots } from '@/hooks/usePosterSlots'
import type { RelatedRowView } from '@/hooks/useRelatedRows'
import { railLines } from '@/lib/railLines'
import type { TitleFacts, TmdbItem, VodItem } from '@shared/types'

interface RelatedRailsProps {
  rows: readonly RelatedRowView[]
  facts: ReadonlyMap<string, TitleFacts>
  favorites: Favorites
  onOpenTmdb: (item: TmdbItem) => void
  onOpenVod: (item: VodItem) => void
}

/*
 * A rail's place in its line. The line has the page's margins, so the rail inside it has none (--pad); --poster-w is
 * worked out at the root and stays the page's.
 */
const placeStyle = (slots: number): CSSProperties & { '--pad': string } => ({
  '--pad': '0px',
  flex: 'none',
  width: `calc(${slots} * var(--poster-w) + ${slots - 1} * var(--rail-gap))`
})

/** The rails of a title's page, short ones beside each other (lib/railLines.ts). */
export function RelatedRails({ rows, ...cards }: RelatedRailsProps): React.JSX.Element {
  const slots = usePosterSlots()
  const lines = railLines(
    rows.map((row) => row.cards.length),
    slots
  )
  return (
    <>
      {lines.map((line) => (
        <div key={line.map(({ at }) => rows[at].kind).join('-')} className="flex gap-[var(--rail-gap)] px-[var(--pad)]">
          {line.map((place) => (
            <div key={rows[place.at].kind} className="min-w-0" style={placeStyle(place.slots)}>
              <RelatedRow row={rows[place.at]} {...cards} />
            </div>
          ))}
        </div>
      ))}
    </>
  )
}
