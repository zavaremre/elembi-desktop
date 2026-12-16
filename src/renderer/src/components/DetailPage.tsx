import { useState } from 'react'
import { useT } from '@/i18n'
import { favoriteKey, type Favorites } from '@/hooks/useFavorites'
import { FavoriteButton } from './FavoriteButton'
import { Art } from './Art'
import { Backdrop } from './Backdrop'
import { NoticeCard } from './NoticeCard'
import { PersonCard } from './PersonCard'
import { PosterCard } from './PosterCard'
import { SeasonEpisodes } from './SeasonEpisodes'
import { Row } from './Row'
import { TrailerModal } from './TrailerModal'
import { WatchOptionsPanel } from './WatchOptionsPanel'
import { dur, score } from '@/lib/fmt'
import { logo, poster } from '@/lib/img'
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
  return (
    <div>
      <div className="text-[12.5px] font-semibold text-tx3">{label}</div>
      <div className="mt-1 text-[14.5px] font-medium">{value}</div>
    </div>
  )
}

/**
 * A title's page as the TV draws it (boards "07 · Film detay" and "08 · Dizi detay"): the backdrop fading
 * into the page behind a column with the kind line, the title, score and genre chips, the overview, the
 * director, and İzle, Fragman and the heart; the poster on the right. TMDB supplies every field; the
 * facts, keywords, cast, seasons and related titles follow.
 */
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
      <main className="shell px-[var(--pad)] py-10">
        {error ? (
          <div className="max-w-[560px]">
            <NoticeCard icon="alert" title={t('detail.errorTitle')} message={error} />
          </div>
        ) : (
          <p className="text-[14px] font-medium text-tx3">{t('search.loading')}</p>
        )}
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

  const kindLine = [
    detail.kind === 'tv' ? t('hero.kind.tv') : t('hero.kind.movie'),
    detail.kind === 'tv' && detail.seasons ? t('season.seasons', { n: detail.seasons }) : null,
    detail.year,
    runtime,
    detail.certification
  ]
    .filter(Boolean)
    .join(' · ')

  return (
    <main className="pb-24">
      <section className="relative -mt-[var(--header)] overflow-hidden">
        <div className="absolute inset-y-0 right-0 w-[80%]">
          <Backdrop path={detail.backdrop} alt="" />
        </div>
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[linear-gradient(90deg,var(--color-ink)_24%,rgba(8,9,11,.7)_46%,rgba(8,9,11,.2)_72%),linear-gradient(0deg,var(--color-ink)_0%,rgba(8,9,11,.6)_26%,rgba(8,9,11,0)_55%),linear-gradient(180deg,rgba(8,9,11,.6)_0%,rgba(8,9,11,0)_20%)]"
        />

        <div className="shell relative flex items-start justify-between gap-10 px-[var(--pad)] pt-[clamp(120px,15vh,170px)] pb-10">
          <div className="flex max-w-[min(760px,100%)] min-w-0 flex-1 flex-col gap-4">
            <span className="text-[14px] font-semibold text-white/65">{kindLine}</span>

            {logo(detail.logo) ? (
              <img src={logo(detail.logo) ?? ''} alt={detail.title} className="max-h-[clamp(80px,11vh,130px)] max-w-[min(440px,80%)] self-start object-contain object-left" />
            ) : (
              <h1 className="text-[clamp(34px,3.2vw,60px)] leading-[1.04] font-bold tracking-[-0.03em]">{detail.title}</h1>
            )}

            <div className="flex flex-wrap items-center gap-2">
              {detail.rating > 0 ? (
                <span className="flex h-8 items-center gap-1.5 rounded-full bg-white/14 px-3 text-[13.5px] font-semibold" title={t('detail.votes', { n: detail.voteCount })}>
                  ★ {score(detail.rating, t)} <span className="font-medium text-white/60">TMDB</span>
                </span>
              ) : null}
              {detail.genres.map((g) => (
                <span key={g} className="flex h-8 items-center rounded-full bg-white/8 px-3 text-[13.5px] font-medium">
                  {g}
                </span>
              ))}
            </div>

            {detail.tagline ? <p className="text-[15px] font-medium text-white/70 italic">“{detail.tagline}”</p> : null}
            {detail.overview ? (
              <p className="max-w-[68ch] text-[clamp(15px,0.95vw,18px)] leading-[1.55] text-white/82">{detail.overview}</p>
            ) : null}
            {detail.directors.length ? (
              <span className="text-[14.5px] font-medium text-white/60">
                {detail.directors[0].job === 'Director' ? t('detail.director') : t('detail.producer')}{' '}
                <span className="text-white/90">{detail.directors.map((d) => d.name).join(', ')}</span>
              </span>
            ) : null}

            <div className="mt-2 flex flex-wrap items-center gap-3">
              {match.kind === 'searching' ? (
                <span className="flex h-11 items-center text-[14px] font-medium text-tx3">{t('detail.searching')}</span>
              ) : match.kind === 'found' ? (
                <button type="button" onClick={() => onPlay(match.item)} className="btn-primary pr-6 pl-5">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15l12-7.5z" /></svg>
                  {t('match.watch')}
                </button>
              ) : match.kind === 'unreleased' ? (
                <span className="flex h-11 items-center rounded-full bg-gold/14 px-4 text-[13.5px] font-semibold text-gold">
                  {t('detail.notAired')}{match.status ? ` · ${match.status}` : ''}
                </span>
              ) : (
                <span className="flex h-11 items-center rounded-full bg-white/8 px-4 text-[13.5px] font-medium text-tx2">{t('detail.noMatch')}</span>
              )}

              {detail.trailerKey ? (
                <button type="button" onClick={() => setTrailerOpen(true)} className="btn-glass">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                    <rect x="3" y="5" width="18" height="14" rx="3" />
                    <path d="m10 9.5 4.5 2.5-4.5 2.5z" fill="currentColor" />
                  </svg>
                  {t('detail.trailer')}
                </button>
              ) : null}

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
            </div>
            {match.kind === 'found' ? (
              <span className="text-[13px] font-medium text-tx3">{t('detail.providerRecord', { name: match.item.name })}</span>
            ) : null}

            {match.kind === 'missing' || match.kind === 'unreleased' ? (
              <WatchOptionsPanel watch={detail.watch} title={detail.title} onManualSearch={() => onManualSearch(detail.title)} />
            ) : null}
          </div>

          <div className="hidden w-[clamp(200px,17vw,320px)] flex-none lg:block">
            <Art src={poster(detail.poster, 'w500')} alt={detail.title} shape="poster" className="rounded-[20px] shadow-[0_40px_80px_rgba(0,0,0,.6)]" />
          </div>
        </div>
      </section>

      <div className="shell px-[var(--pad)]">
        {facts.length > 0 ? (
          <div className="grid grid-cols-[repeat(auto-fit,minmax(150px,1fr))] gap-5 rounded-[var(--radius-card)] bg-surf p-6">
            {facts.map((fact) => (
              <Fact key={fact.label} label={fact.label} value={fact.value} />
            ))}
          </div>
        ) : null}

        {detail.keywords.length > 0 ? (
          <div className="mt-6">
            <div className="text-[13px] font-semibold text-tx3">{t('detail.keywords')}</div>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {detail.keywords.map((keyword) => (
                <button key={keyword.id} type="button" onClick={() => onKeyword(keyword)} className="chip h-8 text-[13px]">
                  {keyword.name}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] font-medium text-tx3">
          {detail.originalTitle && detail.originalTitle !== detail.title ? (
            <span>
              {t('detail.originalName')} <b className="font-medium text-tx2">{detail.originalTitle}</b>
            </span>
          ) : null}
          {detail.originalLanguage ? <span className="uppercase">{detail.originalLanguage}</span> : null}
          {detail.imdbId ? (
            <a href={`https://www.imdb.com/title/${detail.imdbId}`} target="_blank" rel="noreferrer" className="text-tx underline-offset-4 hover:underline">
              IMDb
            </a>
          ) : null}
          {detail.alternativeTitles.length > 0 ? (
            <span>
              {t('detail.otherNames')} <span className="text-tx2">{detail.alternativeTitles.slice(0, 5).join(' · ')}</span>
            </span>
          ) : null}
        </div>
      </div>

      <div className="shell mt-12">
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
