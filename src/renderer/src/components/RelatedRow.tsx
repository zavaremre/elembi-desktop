import { RelatedCardView } from './RelatedCardView'
import { Row } from './Row'
import { PictureCard } from './title/PictureCard'
import type { Favorites } from '@/hooks/useFavorites'
import type { RelatedRowView } from '@/hooks/useRelatedRows'
import type { TitleFacts, TmdbItem, VodItem } from '@shared/types'

interface RelatedRowProps {
  row: RelatedRowView
  facts: ReadonlyMap<string, TitleFacts>
  favorites: Favorites
  onOpenTmdb: (item: TmdbItem) => void
  onOpenVod: (item: VodItem) => void
}

/** One related row of a title page (useRelatedRows) as a rail; a single title is a picture as wide as the rail. */
export function RelatedRow({ row, facts, favorites, onOpenTmdb, onOpenVod }: RelatedRowProps): React.JSX.Element {
  const [first] = row.cards
  if (row.cards.length === 1 && first.source === 'tmdb') {
    return (
      <Row title={row.title}>
        <div className="h-[calc(var(--poster-w)*1.5)] w-full">
          <PictureCard item={first.item} isWide onOpen={onOpenTmdb} />
        </div>
      </Row>
    )
  }
  return (
    <Row title={row.title}>
      {row.cards.map((card) => (
        <RelatedCardView
          key={`${card.source}-${card.item.kind}-${card.item.id}`}
          card={card}
          facts={facts}
          favorites={favorites}
          onOpenTmdb={onOpenTmdb}
          onOpenVod={onOpenVod}
        />
      ))}
    </Row>
  )
}
