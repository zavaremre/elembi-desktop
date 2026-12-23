import { RelatedCardView } from '../RelatedCardView'
import { SeeAllLink } from '../SeeAllLink'
import { TitleCard } from './TitleCard'
import type { Favorites } from '@/hooks/useFavorites'
import type { RelatedRowView } from '@/hooks/useRelatedRows'
import type { TitleFacts, TmdbItem, VodItem } from '@shared/types'

interface DirectorFilmsProps {
  row: RelatedRowView
  span: number
  facts: ReadonlyMap<string, TitleFacts>
  favorites: Favorites
  onOpenTmdb: (item: TmdbItem) => void
  onOpenVod: (item: VodItem) => void
  /** Opens the director's page; null when TMDB gives no one to open. */
  onSeeAll: (() => void) | null
  className?: string
}

/** Posters beside each other: as many as stand about as wide as they do in the rails under the cards. */
const columnsOf = (span: number): number => (span <= 7 ? 4 : 5)

/** "<Yönetmen> filmleri", as a card beside the cast. */
export function DirectorFilms({ row, span, facts, favorites, onOpenTmdb, onOpenVod, onSeeAll, className }: DirectorFilmsProps): React.JSX.Element {
  const columns = columnsOf(span)
  return (
    <TitleCard title={row.title} className={className} action={onSeeAll ? <SeeAllLink title={row.title} onClick={onSeeAll} /> : undefined}>
      <div className="mt-[calc(var(--u)*24)] grid gap-[var(--rail-gap)]" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
        {row.cards.slice(0, columns).map((card) => (
          <RelatedCardView
            key={`${card.source}-${card.item.kind}-${card.item.id}`}
            card={card}
            facts={facts}
            favorites={favorites}
            layout="grid"
            onOpenTmdb={onOpenTmdb}
            onOpenVod={onOpenVod}
          />
        ))}
      </div>
    </TitleCard>
  )
}
