import { useT } from '@/i18n'
import { RelatedCardView } from '../RelatedCardView'
import { SeeAllLink } from '../SeeAllLink'
import { TitleCard } from './TitleCard'
import type { Favorites } from '@/hooks/useFavorites'
import type { RelatedRowView } from '@/hooks/useRelatedRows'
import { PICKS, type TitlePicks } from '@/lib/titlePicks'
import type { TitleFacts, TmdbItem, VodItem } from '@shared/types'

interface PicksCardProps {
  picks: TitlePicks<RelatedRowView>
  facts: ReadonlyMap<string, TitleFacts>
  favorites: Favorites
  onOpenTmdb: (item: TmdbItem) => void
  onOpenVod: (item: VodItem) => void
  /** Opens the person's page; null when TMDB gives no one to open. */
  onPerson: (() => void) | null
}

/** Beside the cast, four titles: "<Yönetmen> filmleri", or "Bunları da beğenebilirsin" when they are not all one person's. */
export function PicksCard({ picks: { row, cards }, facts, favorites, onOpenTmdb, onOpenVod, onPerson }: PicksCardProps): React.JSX.Element {
  const t = useT()
  const title = row?.title ?? t('title.picks')
  const hasMore = row?.kind === 'person' && row.cards.length > cards.length
  return (
    <TitleCard title={title} action={onPerson && hasMore ? <SeeAllLink title={title} onClick={onPerson} /> : undefined}>
      <div className="mt-[calc(var(--u)*24)] grid gap-[var(--rail-gap)]" style={{ gridTemplateColumns: `repeat(${PICKS}, minmax(0, 1fr))` }}>
        {cards.map((card) => (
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
