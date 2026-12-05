import { useState } from 'react'
import { useT } from '@/i18n'
import { favoriteKey, type Favorites } from '@/hooks/useFavorites'
import { FavoriteButton } from './FavoriteButton'
import { Art } from './Art'
import { NoiseOverlay } from './fx/NoiseOverlay'
import { PersonCard } from './PersonCard'
import { PosterCard } from './PosterCard'
import { SeasonEpisodes } from './SeasonEpisodes'
import { Row } from './Row'
import { ShinyText } from './fx/ShinyText'
import { TrailerModal } from './TrailerModal'
import { WatchOptionsPanel } from './WatchOptionsPanel'
import { dur, score } from '@/lib/fmt'
import { backdrop, logo, poster } from '@/lib/img'
import type { EpisodeSource } from '@/hooks/usePlayback'
import type { EpisodeTarget } from '@/lib/episodes'
import type { ProviderMatchState } from '@/lib/match'
import type { Keyword, Progress, TmdbDetail, TmdbItem, VodItem } from '@shared/types'
import { useCollection } from '@/hooks/useCollection'

interface DetailPageProps {
  detail: TmdbDetail | null
  loading: boolean
  error: string | null
  match: ProviderMatchState
  favorites: Favorites
  onPlay: (match: VodItem) => void
  onOpenItem: (item: TmdbItem) => void
  onKeyword: (keyword: Keyword) => void
  onPerson: (person: { id: number; name: string }) => void
  onPlayEpisodes: (episodes: EpisodeTarget[], index: number, source: EpisodeSource) => void
  progress: Progress[]
  /** Only titles the provider carries are offered as related watching. */
  isPlayable: (item: TmdbItem) => boolean
  onManualSearch: (title: string) => void
}

function Fact({ label, value }: { label: string; value: string }): React.JSX.Element {
  const t = useT()
  return (
    <div>
      <div className="mono text-[10px] tracking-[0.12em] text-tx3 uppercase">{label}</div>
      <div className="mt-1 text-[13.5px] font-semibold">{value}</div>
    </div>
  )
}

/** Full detail page: TMDB supplies every field here, including the keywords. */
export function DetailPage({
  detail,
  loading,
  error,
  match,
  favorites,
  onPlay,
  onOpenItem,
  onKeyword,
  onPerson,
  onPlayEpisodes,
  progress,
  isPlayable,
  onManualSearch
}: DetailPageProps): React.JSX.Element {
  const t = useT()
  const [trailerOpen, setTrailerOpen] = useState(false)
  /*
   * The series this film belongs to, kept to what the provider actually has —
   * listing a sequel that cannot be opened is worse than not mentioning it.
   *
   * Called before the loading branch below, not after: a hook that runs on only
   * some renders changes the hook count between them, which React treats as a
   * fatal error — and the page simply did not open.
   */
  const collection = useCollection(detail?.collection?.id ?? null)

  if (loading || !detail) {
    return (
      <main className="px-[var(--pad)] py-10">
        {error ? <p className="text-[14px] text-live">{error}</p> : <p className="mono text-[12px] tracking-[0.12em] text-acc uppercase">{t('search.loading')}</p>}
      </main>
    )
  }

  const series = (collection.data ?? []).filter((item) => item.id !== detail.id).filter(isPlayable)

  const similar = detail.similar.filter(isPlayable)
  const recommendations = detail.recommendations.filter(isPlayable)
  const runtime = detail.kind === 'tv' ? dur(detail.episodeRuntime, t) : dur(detail.runtime, t)
  const facts = [
    detail.year ? { label: t('detail.year'), value: detail.year } : null,
    runtime ? { label: detail.kind === 'tv' ? t('detail.episodeRuntime') : t('detail.runtime'), value: runtime } : null,
    detail.kind === 'tv' && detail.seasons ? { label: t('detail.seasonsLabel'), value: `${detail.seasons}` } : null,
    detail.certification ? { label: t('detail.age'), value: detail.certification } : null,
    detail.countries.length ? { label: t('detail.country'), value: detail.countries.join(', ') } : null,
    detail.networks.length ? { label: detail.kind === 'tv' ? t('detail.channel') : t('detail.production'), value: detail.networks.join(', ') } : null,
    detail.directors.length ? { label: detail.directors[0].job === 'Director' ? t('detail.director') : t('detail.producer'), value: detail.directors.map((d) => d.name).join(', ') } : null,
    detail.status ? { label: t('detail.status'), value: detail.status } : null
  ].filter(Boolean) as { label: string; value: string }[]

  return (
    <main className="pb-24">
      <section className="relative h-[clamp(583px,85vh,839px)] -mt-[66px] overflow-hidden">
        <Art src={backdrop(detail.backdrop, 'original')} alt={detail.title} shape="fill" anchor="top" flat />
        <div className="absolute inset-0 bg-[linear-gradient(0deg,var(--color-ink)_2%,rgba(8,8,12,.5)_46%,rgba(8,8,12,.75)_100%)]" />
        <NoiseOverlay />
      </section>

      <div className="shell relative z-5 -mt-[150px] flex flex-col gap-7 px-[var(--pad)] lg:flex-row">
        <div className="w-[190px] shrink-0">
          <Art
            src={poster(detail.poster, 'w500')}
            alt={detail.title}
            shape="poster"
            className="shadow-[0_24px_54px_-20px_rgba(0,0,0,.95)]"
          />
        </div>

        <div className="min-w-0 flex-1">
          {logo(detail.logo) ? (
            <img src={logo(detail.logo) ?? ''} alt={detail.title} className="mb-3 max-h-[92px] max-w-[60%] object-contain object-left" />
          ) : (
            <h1 className="text-[clamp(30px,4.4vw,56px)] leading-[0.94] font-black tracking-[-0.035em]" style={{ fontVariationSettings: "'wdth' 104" }}>
              {detail.title}
            </h1>
          )}

          <div className="mono mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-tx3">
            {detail.originalTitle && detail.originalTitle !== detail.title ? (
              <span>
                {t('detail.originalName')} <b className="font-medium text-tx2">{detail.originalTitle}</b>
              </span>
            ) : null}
            {detail.originalLanguage ? <span className="uppercase">{detail.originalLanguage}</span> : null}
            {detail.imdbId ? (
              <a
                href={`https://www.imdb.com/title/${detail.imdbId}`}
                target="_blank"
                rel="noreferrer"
                className="text-acc hover:underline"
              >
                IMDb
              </a>
            ) : null}
          </div>

          {detail.tagline ? <p className="mt-3 text-[15px] text-tx2 italic">“{detail.tagline}”</p> : null}

          <div className="mt-4 flex flex-wrap items-center gap-2.5 text-[13.5px] text-tx2">
            {detail.rating > 0 ? (
              <span className="flex items-center gap-1.5 font-bold text-gold">
                ★ {score(detail.rating, t)}
                <span className="mono text-[11px] font-normal text-tx3">{t('detail.votes', { n: detail.voteCount })}</span>
              </span>
            ) : null}
            {detail.genres.map((g) => (
              <span key={g} className="rounded-[7px] border border-line bg-white/6 px-2 py-0.5 text-[12px]">
                {g}
              </span>
            ))}
            <ShinyText className="mono rounded-[5px] border border-acc/40 bg-acc/10 px-1.5 py-0.5 text-[10.5px] tracking-[0.09em] text-acc uppercase">
              TMDB
            </ShinyText>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-2.5">
            {match.kind === 'searching' ? (
              <span className="mono text-[12px] tracking-[0.1em] text-acc uppercase">{t('detail.searching')}</span>
            ) : match.kind === 'found' ? (
              <button
                type="button"
                onClick={() => onPlay(match.item)}
                className="spec flex h-[46px] items-center gap-2.5 rounded-[12px] bg-tx px-6 text-[15px] font-bold text-ink"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>
                {t('common.play')}
              </button>
            ) : match.kind === 'unreleased' ? (
              <span className="rounded-[10px] border border-gold/40 bg-gold/10 px-3.5 py-2.5 text-[12.5px] text-gold">
                {t('detail.notAired')}{match.status ? ` · ${match.status}` : ''}
              </span>
            ) : (
              <span className="rounded-[10px] border border-line bg-surf px-3.5 py-2.5 text-[12.5px] text-tx2">
                {t('detail.noMatch')}
              </span>
            )}

            <FavoriteButton
              variant="bar"
              active={favorites.has(favoriteKey(detail.kind === 'tv' ? 'tmdb-tv' : 'tmdb-movie', detail.id))}
              onToggle={() =>
                favorites.toggle({
                  kind: detail.kind === 'tv' ? 'tmdb-tv' : 'tmdb-movie',
                  id: detail.id,
                  title: detail.title,
                  image: poster(detail.poster, 'w500')
                })
              }
            />

            {detail.trailerKey ? (
              <button
                type="button"
                onClick={() => setTrailerOpen(true)}
                className="flex h-[46px] items-center gap-2 rounded-[12px] border border-line bg-white/10 px-5 text-[14px] font-bold hover:bg-white/17"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>
                {t('detail.trailer')}
              </button>
            ) : null}

            {match.kind === 'found' ? (
              <span className="mono text-[11.5px] text-tx3">{t('detail.providerRecord', { name: match.item.name })}</span>
            ) : null}
          </div>

          {match.kind === 'missing' || match.kind === 'unreleased' ? (
            <WatchOptionsPanel watch={detail.watch} title={detail.title} onManualSearch={() => onManualSearch(detail.title)} />
          ) : null}

          {detail.overview ? <p className="mt-6 max-w-[72ch] text-[15px] leading-[1.65] text-tx2">{detail.overview}</p> : null}

          {facts.length > 0 ? (
            <div className="mt-6 grid grid-cols-[repeat(auto-fit,minmax(130px,1fr))] gap-4 border-t border-line pt-5">
              {facts.map((fact) => (
                <Fact key={fact.label} label={fact.label} value={fact.value} />
              ))}
            </div>
          ) : null}

          {detail.keywords.length > 0 ? (
            <div className="mt-6 border-t border-line pt-5">
              <div className="mono text-[10px] tracking-[0.12em] text-tx3 uppercase">{t('detail.keywords')}</div>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {detail.keywords.map((keyword) => (
                  <button
                    key={keyword.id}
                    type="button"
                    onClick={() => onKeyword(keyword)}
                    className="rounded-full border border-line bg-white/6 px-3 py-1 text-[12.5px] text-tx2 hover:border-acc/45 hover:text-acc"
                  >
                    {keyword.name}
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          {detail.alternativeTitles.length > 0 ? (
            <div className="mono mt-5 text-[11.5px] text-tx3">
              {t('detail.otherNames')} <span className="text-tx2">{detail.alternativeTitles.slice(0, 5).join(' · ')}</span>
            </div>
          ) : null}
        </div>
      </div>

      <div className="shell mt-10">
        {detail.cast.length > 0 ? (
          <Row title={t('detail.castTitle')} meta={t('detail.cast', { n: detail.cast.length })}>
            {detail.cast.map((person) => (
                <PersonCard
                  key={person.id}
                  id={person.id}
                  name={person.name}
                  profile={person.profile}
                  note={person.character}
                  onOpen={() => onPerson({ id: person.id, name: person.name })}
                />
              ))}
          </Row>
        ) : null}

        {detail.kind === 'tv' && detail.seasonsList.length > 0 ? (
          <div className="mb-7 lg:mb-10">
            <SeasonEpisodes
              tvId={detail.id}
              showTitle={detail.title}
              seasons={detail.seasonsList}
              providerSeriesId={match.kind === 'found' && match.item.kind === 'series' ? match.item.id : null}
              imdbId={detail.imdbId}
              progress={progress}
              onPlayEpisodes={onPlayEpisodes}
            />
          </div>
        ) : null}

        {similar.length > 0 ? (
          <Row title={t('detail.similar')} meta={t('detail.inProvider', { n: similar.length })}>
            {similar.map((item) => (
              <PosterCard
                key={item.id}
                title={item.title}
                image={poster(item.poster)}
                rating={item.rating}
                meta={item.year}
                onOpen={() => onOpenItem(item)}
              />
            ))}
          </Row>
        ) : null}

        {recommendations.length > 0 ? (
          <Row title={t('detail.recommended')} meta={t('detail.inProvider', { n: recommendations.length })}>
            {recommendations.map((item) => (
              <PosterCard
                key={item.id}
                title={item.title}
                image={poster(item.poster)}
                rating={item.rating}
                meta={item.year}
                onOpen={() => onOpenItem(item)}
              />
            ))}
          </Row>
        ) : null}
      </div>

      {trailerOpen && detail.trailerKey ? (
        <TrailerModal youtubeKey={detail.trailerKey} title={detail.title} onClose={() => setTrailerOpen(false)} />
      ) : null}
    </main>
  )
}
