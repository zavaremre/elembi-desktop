import { useEffect } from 'react'
import { useT } from '@/i18n'
import { FavoriteButton } from '@/components/FavoriteButton'
import { favoriteKey, type Favorites } from '@/hooks/useFavorites'
import { TitleStage } from '@/components/TitleStage'
import { useProviderMovie } from '@/hooks/useProviderMovie'
import { dur, score } from '@/lib/fmt'
import { backdrop, logo, poster } from '@/lib/img'
import { splitTitleYear } from '@shared/title'
import type { Progress, TmdbItem, VodItem } from '@shared/types'

interface ProviderMoviePageProps {
  item: VodItem
  progress: Progress[]
  onPlay: () => void
  favorites: Favorites
  /** The provider's films, for another copy of this film TMDB knows by its name when it does not know this one's. */
  catalogue: VodItem[]
  /** Hands the page over to the TMDB detail as soon as the title is recognised; this entry stays the one played. */
  onResolved: (tmdb: TmdbItem, entry: VodItem) => void
}

/**
 * A film in the provider catalogue, shown only while TMDB is being asked about
 * it and afterwards only if TMDB does not know it.
 *
 * The title has to be looked up by name, so the match is not in hand at the
 * moment the card is clicked — this page does the asking. When it comes back
 * the view is handed to the TMDB detail page, which is the one worth reading;
 * it used to stop here and offer a second button to go there, which made every
 * recognised film cost two clicks. A miss leaves this page in place, since the
 * provider is what actually plays and nothing else can show the film at all.
 */
export function ProviderMoviePage({
  item,
  progress,
  onPlay,
  favorites,
  catalogue,
  onResolved
}: ProviderMoviePageProps): React.JSX.Element {
  const t = useT()
  const view = useProviderMovie(item, catalogue)
  const tmdb = view.data

  /* An effect, not a render-time call: handing over is a navigation. */
  useEffect(() => {
    if (tmdb) onResolved(tmdb, item)
  }, [tmdb, item, onResolved])
  const watched = progress.find((row) => row.key === `vod:${item.id}`)
  const ratio = watched && watched.duration > 0 ? watched.position / watched.duration : 0

  const { title, year } = splitTitleYear(item.name)
  const resuming = ratio > 0 && ratio < 0.95

  return (
    <main className="pb-[calc(var(--u)*96)]">
      <TitleStage
        stageSrc={view.loading ? null : (backdrop(tmdb?.backdrop, 'w1280') ?? poster(tmdb?.poster, 'w500') ?? item.cover)}
        /* Nothing until TMDB answers: showing the provider cover first and swapping to the poster
           afterwards reads as a flicker. */
        posterSrc={view.loading ? null : (poster(tmdb?.poster, 'w500') ?? item.cover)}
        logoSrc={view.loading ? null : logo(tmdb?.logo)}
        title={title}
        art={{ name: item.name, kind: 'vod' }}
        detailsLoading={view.loading}
        kicker={[t('hero.kind.movie'), tmdb?.year ?? (year ? String(year) : null), dur(tmdb?.runtime, t), item.group]}
        rating={item.rating ? score(item.rating, t) : null}
        genres={tmdb?.genres ?? []}
        plot={tmdb?.overview}
        actions={
          <>
            <button type="button" onClick={onPlay} className="btn-primary">
              <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15l12-7.5z" /></svg>
              {resuming ? t('common.resume') : t('common.play')}
            </button>
            <FavoriteButton
              variant="bar"
              active={favorites.has(favoriteKey('vod', item.id))}
              onToggle={() =>
                favorites.toggle({
                  kind: 'vod',
                  id: item.id,
                  title: item.name,
                  image: poster(tmdb?.poster, 'w500') ?? item.cover
                })
              }
            />
            {resuming ? (
              <span className="block h-[max(3px,calc(var(--u)*4))] w-[calc(var(--u)*120)] overflow-hidden rounded-full bg-white/15">
                <i className="block h-full bg-live" style={{ width: `${Math.round(ratio * 100)}%` }} />
              </span>
            ) : null}
          </>
        }
        footer={!view.loading && !view.error && !tmdb ? <p className="text-[max(13px,calc(var(--u)*17))] font-medium text-white/55">{t('provider.unknownTitle')}</p> : null}
      />
    </main>
  )
}
