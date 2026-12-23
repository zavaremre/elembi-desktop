import { useState } from 'react'
import { useT } from '@/i18n'
import { RelatedRow } from '../RelatedRow'
import { RelatedRowsPending } from '../RelatedRowsPending'
import { WatchOptionsPanel } from '../WatchOptionsPanel'
import { BackdropCard } from './BackdropCard'
import { ContinueButton } from './ContinueButton'
import { EpisodePanel } from './EpisodePanel'
import { SeriesAbout } from './SeriesAbout'
import { SeriesActions } from './SeriesActions'
import { SeriesLayout } from './SeriesLayout'
import type { Favorites } from '@/hooks/useFavorites'
import { useAdultGate } from '@/hooks/useAdultGate'
import { useFinished } from '@/hooks/useFinished'
import { useRelatedRows, type RelatedCatalogue } from '@/hooks/useRelatedRows'
import { useTmdbSeason } from '@/hooks/useTmdbSeason'
import { score } from '@/lib/fmt'
import { backdrop, poster } from '@/lib/img'
import type { ProviderMatchState } from '@/lib/match'
import { matchText } from '@/lib/matchText'
import { shareText } from '@/lib/shareText'
import { genreText, seriesCredits, yearsText } from '@/lib/titleFacts'
import { episodeName } from '@shared/episodes'
import type { Progress, TmdbDetail, TmdbItem, VodItem } from '@shared/types'

interface SeriesElsewhereProps {
  detail: TmdbDetail
  /** `found` here is an over-18 entry the viewer has not said yes to yet. */
  match: ProviderMatchState
  progress: Progress[]
  favorites: Favorites
  isPlayable: (item: TmdbItem) => boolean
  catalogue: RelatedCatalogue
  onOpenItem: (item: TmdbItem) => void
  onOpenVod: (item: VodItem) => void
  onPerson: (person: { id: number; name: string }) => void
  onManualSearch: (title: string) => void
  onBack: (() => void) | null
}

/**
 * A series there is nothing to play of: not at the provider, not out yet, still looked for, or waiting for the over-18
 * answer. The page is the series' own; its episodes are TMDB's, only read, and the foot of the panel says why.
 */
export function SeriesElsewhere({
  detail,
  match,
  progress,
  favorites,
  isPlayable,
  catalogue,
  onOpenItem,
  onOpenVod,
  onPerson,
  onManualSearch,
  onBack
}: SeriesElsewhereProps): React.JSX.Element {
  const t = useT()
  const adultGate = useAdultGate()
  const found = match.kind === 'found' ? match.item : null
  const related = useRelatedRows(detail, found, catalogue, progress, isPlayable, useFinished(progress))

  const [picked, setPicked] = useState<number | null>(null)
  const seasons = (detail.seasonsList ?? [])
    .filter((season) => season.episodes > 0)
    .map((season) => ({ number: season.number, label: t('season.label', { n: season.number }), count: season.episodes }))
  const active = picked ?? (seasons.find((season) => season.number > 0) ?? seasons[0])?.number ?? null
  const isSearching = match.kind === 'searching'
  const season = useTmdbSeason(seasons.length && !isSearching ? detail.id : null, active)

  const heart = { kind: 'tmdb-tv', id: detail.id, entry: found } as const
  const art = poster(detail.poster, 'w500')

  return (
    <SeriesLayout
      stage={
        <BackdropCard
          layout="series"
          onBack={onBack}
          head={{
            title: detail.title,
            logo: detail.logo,
            backdrop: detail.backdrop,
            poster: art,
            toneName: detail.title,
            rating: detail.rating > 0 ? score(detail.rating, t) : null,
            facts: [yearsText(detail, t), detail.seasons ? t('season.seasons', { n: detail.seasons }) : null, genreText(detail.genres)]
          }}
          actions={
            <SeriesActions
              title={detail.title}
              trailerKey={detail.trailerKey}
              heart={{ isSaved: favorites.has(heart), onToggle: () => favorites.toggle({ ...heart, title: detail.title, image: art }) }}
              share={shareText(detail.title, detail.year, detail.overview)}
            />
          }
        />
      }
      panel={
        <EpisodePanel
          seasons={isSearching ? [] : seasons}
          active={active ?? 0}
          onSeason={setPicked}
          episodes={(season.detail?.episodes ?? []).map((episode) => ({
            key: `tmdb:${episode.number}`,
            number: episode.number,
            name: episodeName({ title: '' }, episode.name, detail.title),
            plot: episode.overview,
            still: backdrop(episode.still, 'w300'),
            length: episode.runtime ? t('time.m', { m: episode.runtime }) : null,
            share: 0,
            timeLeft: null,
            isWatched: false,
            onPlay: null
          }))}
          isLoading={isSearching || season.isLoading}
          error={season.error}
          onRetry={season.retry}
          empty={t('season.none')}
          footer={
            found ? (
              /* The answer alone changes the page: once the viewer has said yes it is the provider's episodes. */
              <ContinueButton label={t('title.play')} onPlay={() => adultGate.request(() => undefined)} />
            ) : (
              <p role="status" className={`title-continue ${match.kind === 'unreleased' ? 'text-gold' : 'text-tx2'}`}>
                {matchText(match, t)}
              </p>
            )
          }
        />
      }
      notice={
        match.kind === 'missing' || match.kind === 'unreleased' ? (
          <WatchOptionsPanel watch={detail.watch} onManualSearch={() => onManualSearch(detail.title)} />
        ) : null
      }
      about={
        <SeriesAbout
          plot={detail.overview}
          cast={detail.fullCast ?? detail.cast ?? []}
          credits={seriesCredits(detail, { seasons: 0, episodes: 0 }, t)}
          onPerson={onPerson}
        />
      }
    >
      {related.isLoading ? <RelatedRowsPending kind="tv" /> : null}
      {related.rows.map((row) => (
        <RelatedRow key={row.kind} row={row} facts={catalogue.facts} favorites={favorites} onOpenTmdb={onOpenItem} onOpenVod={onOpenVod} />
      ))}
    </SeriesLayout>
  )
}
