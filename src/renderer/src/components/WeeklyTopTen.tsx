import { useFirstAnswer } from '@/hooks/useFirstAnswer'
import { useT } from '@/i18n'
import type { TmdbItem } from '@shared/types'
import { RankedPoster } from './RankedPoster'
import { Row } from './Row'

interface WeeklyTopTenProps {
  /** bentoLists weeklyTop: the week's first titles of the kind that the provider carries, or none. */
  items: readonly TmdbItem[]
  /** The catalogue or TMDB's trending list has not answered yet. */
  loading: boolean
  onOpen: (item: TmdbItem) => void
}

/**
 * "Bu hafta ilk 10" on the Films and Series pages, as on the phones (browse/TopTenRail.tsx). TMDB has no viewing
 * chart of a country, so the note says whose list it is. The tile over it ("Çok konuşulanlar") opens the whole
 * list, so the row has no "See all" of its own. Still posters hold its place until the first answer.
 */
export function WeeklyTopTen({ items, loading, onOpen }: WeeklyTopTenProps): React.JSX.Element | null {
  const t = useT()
  const isWaiting = useFirstAnswer(loading)
  if (items.length === 0 && !isWaiting) return null

  return (
    <div className="mt-[calc(var(--u)*40)] mb-[calc(var(--u)*-24)]">
      <Row title={t('browse.topTen')} note={t('browse.topTenNote')} loading={items.length === 0}>
        {items.map((item, i) => (
          <RankedPoster key={item.id} item={item} rank={i + 1} onOpen={() => onOpen(item)} />
        ))}
      </Row>
    </div>
  )
}
