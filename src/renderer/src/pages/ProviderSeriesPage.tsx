import { useState } from 'react'
import { useT } from '@/i18n'
import { RelatedRow } from '@/components/RelatedRow'
import { RelatedRowsPending } from '@/components/RelatedRowsPending'
import { ActionPulses } from '@/components/title/ActionPulses'
import { BackdropCard } from '@/components/title/BackdropCard'
import { ContinueButton } from '@/components/title/ContinueButton'
import { ContinuePending } from '@/components/title/ContinuePending'
import { EpisodePanel } from '@/components/title/EpisodePanel'
import { SeriesAbout } from '@/components/title/SeriesAbout'
import { SeriesAboutPending } from '@/components/title/SeriesAboutPending'
import { SeriesActions } from '@/components/title/SeriesActions'
import { SeriesLayout } from '@/components/title/SeriesLayout'
import { TITLE_LIST_RETRY, useAsync } from '@/hooks/useAsync'
import type { Favorites } from '@/hooks/useFavorites'
import { useFinished } from '@/hooks/useFinished'
import type { EpisodeSource } from '@/hooks/usePlayback'
import { useProviderSeries } from '@/hooks/useProviderSeries'
import { useRelatedRows, type RelatedCatalogue } from '@/hooks/useRelatedRows'
import { useSeriesEpisodes } from '@/hooks/useSeriesEpisodes'
import { useTitleGroups } from '@/hooks/useTitleGroups'
import type { EpisodeTarget } from '@/lib/episodes'
import { score } from '@/lib/fmt'
import { poster } from '@/lib/img'
import { titlePoster } from '@/lib/seriesArt'
import { shareText } from '@/lib/shareText'
import { genreText, seriesCredits, yearsText } from '@/lib/titleFacts'
import { versionRows, versionWords } from '@/lib/versions'
import { splitTitleYear } from '@shared/title'
import type { Progress, TmdbDetail, TmdbItem, VodItem } from '@shared/types'

interface ProviderSeriesPageProps {
  item: VodItem
  /** TMDB's record, when the page was opened from one; else the series is looked up. */
  known?: TmdbDetail | null
  progress: Progress[]
  onPlayEpisodes: (episodes: EpisodeTarget[], index: number, source: EpisodeSource) => void
  favorites: Favorites
  onOpenTmdb: (item: TmdbItem) => void
  /** A provider entry in a related row (catalogue fill): opens the provider's page. */
  onOpenVod: (item: VodItem) => void
  onPerson: (person: { id: number; name: string }) => void
  /** Only titles the provider carries are offered as related watching. */
  isPlayable: (item: TmdbItem) => boolean
  /** The catalogue the related rows are matched against and filled from. */
  catalogue: RelatedCatalogue
  onBack: (() => void) | null
}

/**
 * A series the provider has (board "Dizi 3 · Vitrin"): its picture, and beside it the seasons and episodes that can be
 * played; then the plot, the cast and the "Künye", and the related rows. TMDB dresses the page; the episodes are the
 * provider's. A series filed several times (4K, dubbed) has them as copies: the picked one's episodes are read.
 */
export function ProviderSeriesPage({
  item,
  known = null,
  progress,
  onPlayEpisodes,
  favorites,
  onOpenTmdb,
  onOpenVod,
  onPerson,
  isPlayable,
  catalogue,
  onBack
}: ProviderSeriesPageProps): React.JSX.Element {
  const t = useT()
  const versions = useTitleGroups().copies(item)
  const [pickedCopy, setPickedCopy] = useState(item.id)
  const copy = versions.find((version) => version.id === pickedCopy) ?? item
  const { seasons, isLoading, error, retry, tmdb, isMatching } = useProviderSeries(item, copy, known)
  const full = useAsync(async () => (tmdb && !known ? window.elembi.tmdb.full('tv', tmdb.id) : null), [tmdb?.id, known?.id], TITLE_LIST_RETRY)
  const detail = known ?? full.data
  /* Nothing until TMDB has answered: the provider's cover would flash before the backdrop, and the name before its logo. */
  const isPending = isMatching || (tmdb !== null && !detail && full.loading)

  const episodes = useSeriesEpisodes({ copy, seasons, tmdb, isMatching, imdbId: detail?.imdbId, progress, onPlayEpisodes })
  const related = useRelatedRows(detail, item, catalogue, progress, isPlayable, useFinished(progress))

  const named = splitTitleYear(item.name)
  const title = tmdb?.title || named.title
  const year = tmdb?.year ?? (named.year ? String(named.year) : null)
  const plot = detail?.overview || tmdb?.overview || ''
  const rating = item.rating || tmdb?.rating
  const seasonCount = seasons.length || (detail?.seasons ?? 0)
  const heart = known ? ({ kind: 'tmdb-tv', id: known.id, entry: item } as const) : ({ kind: 'series', id: item.id } as const)

  return (
    <SeriesLayout
      stage={
        <BackdropCard
          layout="series"
          onBack={onBack}
          head={
            isPending
              ? null
              : {
                  title,
                  logo: detail?.logo ?? tmdb?.logo,
                  backdrop: detail?.backdrop ?? tmdb?.backdrop,
                  poster: titlePoster(tmdb?.poster, item.cover),
                  toneName: item.name,
                  rating: rating ? score(rating, t) : null,
                  facts: [
                    (detail && yearsText(detail, t)) || year,
                    seasonCount ? t('season.seasons', { n: seasonCount }) : null,
                    genreText(detail?.genres ?? tmdb?.genres ?? [])
                  ]
                }
          }
          actions={
            isPending ? (
              <ActionPulses count={4} />
            ) : (
              <SeriesActions
                title={title}
                trailerKey={detail?.trailerKey}
                heart={{
                  isSaved: favorites.has(heart),
                  onToggle: () =>
                    favorites.toggle({ ...heart, title: known ? known.title : item.name, image: poster(tmdb?.poster, 'w500') ?? item.cover })
                }}
                reminder={{ item, title, image: poster(tmdb?.poster, 'w500') ?? item.cover }}
                share={shareText(title, year, plot)}
              />
            )
          }
        />
      }
      panel={
        <EpisodePanel
          seasons={seasons.map((season) => ({ number: season.season, label: t('season.label', { n: season.season }), count: season.episodes.length }))}
          active={episodes.season}
          onSeason={episodes.pickSeason}
          copies={versions.length > 1 ? { rows: versionRows(versions, versionWords(t)), picked: copy.id, onPick: setPickedCopy } : null}
          episodes={episodes.lines}
          currentKey={episodes.currentKey}
          isLoading={isLoading}
          error={error}
          onRetry={retry}
          empty={t('season.noList')}
          footer={
            isLoading ? <ContinuePending /> : episodes.next ? <ContinueButton label={episodes.next.label} onPlay={episodes.next.play} /> : null
          }
        />
      }
      about={
        isPending ? (
          <SeriesAboutPending />
        ) : (
          <SeriesAbout
            plot={plot}
            cast={detail?.fullCast ?? detail?.cast ?? []}
            credits={seriesCredits(
              detail,
              { seasons: seasons.length, episodes: seasons.reduce((count, season) => count + season.episodes.length, 0) },
              t
            )}
            onPerson={onPerson}
          />
        )
      }
    >
      {related.isLoading || (tmdb !== null && isPending) ? <RelatedRowsPending kind="tv" /> : null}
      {related.rows.map((row) => (
        <RelatedRow key={row.kind} row={row} facts={catalogue.facts} favorites={favorites} onOpenTmdb={onOpenTmdb} onOpenVod={onOpenVod} />
      ))}
    </SeriesLayout>
  )
}
