import { useT } from '@/i18n'
import { NoticeCard } from './NoticeCard'
import { FilmDetail } from './title/FilmDetail'
import { FilmSkeleton } from './title/FilmSkeleton'
import { SeriesElsewhere } from './title/SeriesElsewhere'
import { SeriesSkeleton } from './title/SeriesSkeleton'
import { useAdultGate } from '@/hooks/useAdultGate'
import type { Favorites } from '@/hooks/useFavorites'
import type { EpisodeSource } from '@/hooks/usePlayback'
import type { RelatedCatalogue } from '@/hooks/useRelatedRows'
import type { DetailRef, TmdbDetailState } from '@/hooks/useTmdbDetail'
import type { EpisodeTarget } from '@/lib/episodes'
import type { ProviderMatchState } from '@/lib/match'
import { ProviderSeriesPage } from '@/pages/ProviderSeriesPage'
import type { Progress, TmdbItem, VodItem } from '@shared/types'

interface DetailPageProps {
  /** The title the page is opened for; TMDB's answer may still be the one before it. */
  title: DetailRef
  detail: TmdbDetailState
  match: ProviderMatchState
  /** The provider's copies of the title (4K, dubbed, subtitled), as the TV's "Versions". */
  versions: VodItem[]
  progress: Progress[]
  favorites: Favorites
  /** Only titles the provider carries are offered as related watching. */
  isPlayable: (item: TmdbItem) => boolean
  /** The catalogue the related rows are matched against and filled from. */
  catalogue: RelatedCatalogue
  onPlay: (film: VodItem) => void
  onPlayEpisodes: (episodes: EpisodeTarget[], index: number, source: EpisodeSource) => void
  onOpenItem: (item: TmdbItem) => void
  /** A provider entry in a related row (catalogue fill): opens the provider's page. */
  onOpenVod: (item: VodItem) => void
  onPerson: (person: { id: number; name: string }) => void
  onManualSearch: (title: string) => void
  /** A film was marked watched or unmarked. */
  onHistoryChange: () => void
  onBack: (() => void) | null
}

/** The page of a title TMDB knows: a film's, or a series' with the provider's episodes when it has them. */
export function DetailPage({
  title,
  detail: answer,
  match,
  versions,
  progress,
  favorites,
  isPlayable,
  catalogue,
  onPlay,
  onPlayEpisodes,
  onOpenItem,
  onOpenVod,
  onPerson,
  onManualSearch,
  onHistoryChange,
  onBack
}: DetailPageProps): React.JSX.Element {
  const t = useT()
  const { confirmed } = useAdultGate()
  /* While the next title loads the last one's record is still here (useAsync), and it is not this page's. */
  const detail = !answer.loading && answer.data?.kind === title.kind && answer.data.id === title.id ? answer.data : null

  if (answer.error && !detail) {
    return (
      <main className="shell px-[var(--pad)] py-[calc(10vh+var(--u)*40)]">
        <NoticeCard
          layout="stacked"
          icon="alert"
          title={t('detail.errorTitle')}
          message={answer.error}
          actions={[{ label: t('common.retry'), onClick: answer.retry }, ...(onBack ? [{ label: t('shell.back'), onClick: onBack }] : [])]}
        />
      </main>
    )
  }

  if (!detail) {
    return title.kind === 'tv' ? (
      <SeriesSkeleton onBack={onBack} />
    ) : (
      <FilmSkeleton entry={title.entry ?? null} progress={progress} onPlay={onPlay} onBack={onBack} />
    )
  }

  const shared = { progress, favorites, isPlayable, catalogue, onOpenVod, onPerson, onBack }
  if (detail.kind === 'movie') {
    return (
      <FilmDetail
        key={detail.id}
        {...shared}
        detail={detail}
        match={match}
        versions={versions}
        onPlay={onPlay}
        onOpenItem={onOpenItem}
        onManualSearch={onManualSearch}
        onHistoryChange={onHistoryChange}
      />
    )
  }
  /* An over-18 series' episodes are not asked for before the viewer has said yes. */
  if (match.kind === 'found' && (confirmed || !match.item.adult)) {
    return (
      <ProviderSeriesPage
        key={detail.id}
        {...shared}
        item={match.item}
        known={detail}
        onPlayEpisodes={onPlayEpisodes}
        onOpenTmdb={onOpenItem}
      />
    )
  }
  return <SeriesElsewhere key={detail.id} {...shared} detail={detail} match={match} onOpenItem={onOpenItem} onManualSearch={onManualSearch} />
}
