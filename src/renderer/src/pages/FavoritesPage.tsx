import { ChannelCard } from '@/components/ChannelCard'
import { PosterCard } from '@/components/PosterCard'
import { Row } from '@/components/Row'
import { useT } from '@/i18n'
import { useRecentGuide } from '@/hooks/useRecentGuide'
import { favoriteKey, type Favorites } from '@/hooks/useFavorites'
import { favoriteArtKind } from '@/lib/titleArt'
import type { Channel, Favorite } from '@shared/types'

interface FavoritesPageProps {
  favorites: Favorites
  channels: Channel[]
  onOpen: (row: Favorite) => void
  onPlayChannel: (channel: Channel) => void
  /** Whether the saved subscription carries it: a title it does not have cannot be watched here. */
  isAvailable: (row: Favorite) => boolean
}

/**
 * Favourites as on the TV (apps/tv-android favorites/FavoritesPage.kt): the page's title and count, then a
 * row each of the starred channels, the films and the series.
 */
export function FavoritesPage({ favorites, channels, onOpen, onPlayChannel, isAvailable }: FavoritesPageProps): React.JSX.Element {
  const t = useT()
  const rows = favorites.rows.filter(isAvailable)
  const byId = new Map(channels.map((channel) => [channel.id, channel]))
  const starred = rows.flatMap((row) => (row.kind === 'live' ? (byId.get(row.id) ?? []) : []))
  const films = rows.filter((row) => row.kind === 'vod' || row.kind === 'tmdb-movie')
  const series = rows.filter((row) => row.kind === 'series' || row.kind === 'tmdb-tv')
  const guide = useRecentGuide(starred.map((channel) => channel.id))
  const count = starred.length + films.length + series.length

  const posters = (list: Favorite[]): React.JSX.Element[] =>
    list.map((row) => (
      <PosterCard
        key={row.key}
        title={row.title}
        image={row.image}
        kind={favoriteArtKind(row.kind)}
        favorite={favorites.has(favoriteKey(row.kind, row.id))}
        onToggleFavorite={() => favorites.toggle(row)}
        onOpen={() => onOpen(row)}
      />
    ))

  return (
    <main className="shell pb-[calc(var(--u)*96)]">
      <div className="px-[var(--pad)] pt-[calc(var(--u)*16)] pb-[calc(var(--u)*20)]">
        <div className="flex items-end gap-[calc(var(--u)*16)]">
          <h1 className="page-title">{t('fav.title')}</h1>
          <span className="mb-[calc(var(--u)*6)] text-[max(13px,calc(var(--u)*18))] font-medium text-white/55 tabular-nums">
            {t('common.count.items', { n: count })}
          </span>
        </div>
        {count === 0 ? (
          <p className="mt-[calc(var(--u)*24)] max-w-[calc(var(--u)*900)] text-[max(14px,calc(var(--u)*20))] font-medium text-white/70">{t('fav.empty')}</p>
        ) : null}
      </div>

      {starred.length > 0 ? (
        <Row title={t('row.liveTv')}>
          {starred.map((channel) => (
            <ChannelCard key={channel.id} channel={channel} guide={guide.get(channel.id) ?? null} onPlay={() => onPlayChannel(channel)} />
          ))}
        </Row>
      ) : null}
      {films.length > 0 ? <Row title={t('nav.movies')}>{posters(films)}</Row> : null}
      {series.length > 0 ? <Row title={t('nav.series')}>{posters(series)}</Row> : null}
    </main>
  )
}
