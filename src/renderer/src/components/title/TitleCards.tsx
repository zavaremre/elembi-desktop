import { useState, type ReactNode } from 'react'
import { RelatedRails } from '../RelatedRails'
import { RelatedRowsPending } from '../RelatedRowsPending'
import { CardRows } from './CardRows'
import { CastGrid } from './CastGrid'
import { CastSheet } from './CastSheet'
import { CreditsCard } from './CreditsCard'
import { CreditsSheet } from './CreditsSheet'
import { PicksCard } from './PicksCard'
import { PlotCard } from './PlotCard'
import { PlotSheet } from './PlotSheet'
import type { Favorites } from '@/hooks/useFavorites'
import type { RelatedRows } from '@/hooks/useRelatedRows'
import { useWholeLines } from '@/hooks/useWholeLines'
import { GRID_COLUMNS, cardRows, type GridCell, type RowCard } from '@/lib/cardGrid'
import { creditsBeside, fullCredits, hasMoreCredits, type CreditRow } from '@/lib/titleFacts'
import { titlePicks } from '@/lib/titlePicks'
import { useT } from '@/i18n'
import type { MediaKind, NamedRef, TitleFacts, TmdbDetail, TmdbItem, VodItem } from '@shared/types'

interface TitleCardsProps {
  kind: MediaKind
  plot: string
  /** The rows of the "Künye" card (lib/titleFacts.ts). */
  credits: readonly CreditRow[]
  /** TMDB's record; null for a series it does not know. */
  detail: TmdbDetail | null
  /** Whose other titles stand beside the cast: a film's director, a series' creator. */
  maker: NamedRef | null
  related: RelatedRows
  facts: ReadonlyMap<string, TitleFacts>
  favorites: Favorites
  onOpenTmdb: (item: TmdbItem) => void
  onOpenVod: (item: VodItem) => void
  onPerson: (person: { id: number; name: string }) => void
}

type Sheet = 'plot' | 'credits' | 'cast'

/**
 * Under the first row of a film's and of a series' page alike: the plot beside the credits, the cast beside four other
 * titles, then the rails. One component, so that the two pages cannot drift apart again.
 */
export function TitleCards({ kind, plot, credits, detail, maker, related, facts, favorites, onOpenTmdb, onOpenVod, onPerson }: TitleCardsProps): React.JSX.Element {
  const t = useT()
  const [sheet, setSheet] = useState<Sheet | null>(null)
  const closeSheet = (): void => setSheet(null)
  /* Measured here, not in the plot's card: the credits beside it are as many as its lines. */
  const plotFit = useWholeLines(plot)

  /* An answer from a main process older than this window (npm run dev) has the ten of the cast only. */
  const cast = detail?.fullCast ?? detail?.cast ?? []
  const allCredits = fullCredits(detail, credits, t)
  const shownCredits = creditsBeside(credits, plotFit.needed)
  /* The series' only other film is in the card beside the backdrop: a row of that one poster would say it twice. */
  const rows = related.rows.filter((row) => row.kind !== 'collection' || related.seriesFilm === null || row.cards.length > 1)
  const { picks, rails } = titlePicks(rows, cast.length > 0)

  const has: Record<RowCard, boolean> = {
    plot: Boolean(plot),
    credits: credits.length > 0,
    cast: cast.length > 0,
    picks: related.isLoading || picks !== null
  }
  const grid = cardRows(new Set((['plot', 'credits', 'cast', 'picks'] as const).filter((card) => has[card])))

  const drawCard = ({ card, span }: GridCell): ReactNode => {
    switch (card) {
      case 'plot':
        return <PlotCard plot={plot} isBeside={span < GRID_COLUMNS} fit={plotFit} onReadMore={() => setSheet('plot')} />
      case 'credits':
        return <CreditsCard rows={shownCredits} onSeeAll={hasMoreCredits(shownCredits, allCredits) ? () => setSheet('credits') : null} />
      case 'cast':
        return <CastGrid cast={cast} span={span} onPerson={onPerson} onSeeAll={() => setSheet('cast')} />
      case 'picks':
        return picks ? (
          <PicksCard
            picks={picks}
            facts={facts}
            favorites={favorites}
            onOpenTmdb={onOpenTmdb}
            onOpenVod={onOpenVod}
            onPerson={maker ? () => onPerson({ id: maker.id, name: maker.name }) : null}
          />
        ) : null
    }
  }

  return (
    <>
      {grid.length ? (
        <div className="flex flex-col gap-[var(--rail-gap)] px-[var(--pad)] pt-[var(--rail-gap)]">
          <CardRows rows={grid} drawCard={drawCard} />
        </div>
      ) : null}
      <div className="pt-[var(--section-gap)]">
        {related.isLoading ? (
          <RelatedRowsPending kind={kind} />
        ) : (
          <RelatedRails rows={rails} facts={facts} favorites={favorites} onOpenTmdb={onOpenTmdb} onOpenVod={onOpenVod} />
        )}
      </div>

      <PlotSheet open={sheet === 'plot'} plot={plot} onClose={closeSheet} />
      <CreditsSheet open={sheet === 'credits'} rows={allCredits} onClose={closeSheet} />
      <CastSheet open={sheet === 'cast'} cast={cast} onClose={closeSheet} onPerson={onPerson} />
    </>
  )
}
