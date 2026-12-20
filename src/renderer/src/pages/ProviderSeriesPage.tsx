import { useState } from 'react'
import { useT } from '@/i18n'
import { EpisodeList } from '@/components/EpisodeList'
import { FavoriteButton } from '@/components/FavoriteButton'
import { PersonCard } from '@/components/PersonCard'
import { PosterCard } from '@/components/PosterCard'
import { Row } from '@/components/Row'
import { TitleStage } from '@/components/TitleStage'
import { favoriteKey, type Favorites } from '@/hooks/useFavorites'
import { useAsync } from '@/hooks/useAsync'
import type { EpisodeSource } from '@/hooks/usePlayback'
import type { EpisodeTarget } from '@/lib/episodes'
import { useProviderSeries, type ProviderSeason } from '@/hooks/useProviderSeries'
import { score } from '@/lib/fmt'
import { backdrop, logo, poster } from '@/lib/img'
import { episodeStill, titlePoster } from '@/lib/seriesArt'
import { episodeName } from '@shared/episodes'
import { splitTitleYear } from '@shared/title'
import type { Progress, TmdbItem, VodItem } from '@shared/types'

/** Watched this far, an episode counts as seen and Play moves on to the next (core isWatched). */
const WATCHED = 0.95

interface ProviderSeriesPageProps {
  item: VodItem
  progress: Progress[]
  onPlayEpisodes: (episodes: EpisodeTarget[], index: number, source: EpisodeSource) => void
  favorites: Favorites
  onOpenTmdb: (item: TmdbItem) => void
  onPerson: (person: { id: number; name: string }) => void
  /** Only titles the provider carries are offered as related watching. */
  isPlayable: (item: TmdbItem) => boolean
}

/**
 * Where Play carries on, as core seriesPlayTarget: the episode watched last if unfinished, the one after it
 * if finished, else the first.
 */
function playTarget(seasons: ProviderSeason[], progress: Progress[]): { season: number; index: number; resumed: boolean } | null {
  const ordered = [...seasons].sort((a, b) => a.season - b.season)
  const byKey = new Map(progress.map((row) => [row.key, row]))
  let last: { season: number; index: number; row: Progress } | null = null
  ordered.forEach((season) =>
    season.episodes.forEach((episode, index) => {
      const row = byKey.get(`series:${episode.id}`)
      if (row && (!last || row.updated > last.row.updated)) last = { season: season.season, index, row }
    })
  )
  const found = last as { season: number; index: number; row: Progress } | null
  if (found) {
    const share = found.row.duration > 0 ? found.row.position / found.row.duration : 0
    if (share < WATCHED) return { season: found.season, index: found.index, resumed: true }
    const at = ordered.findIndex((season) => season.season === found.season)
    if (found.index + 1 < ordered[at].episodes.length) return { season: found.season, index: found.index + 1, resumed: true }
    const next = ordered.slice(at + 1).find((season) => season.episodes.length > 0)
    if (next) return { season: next.season, index: 0, resumed: true }
  }
  const first = ordered.find((season) => season.episodes.length > 0)
  return first ? { season: first.season, index: 0, resumed: false } : null
}

/**
 * A series' page as the TV draws it (apps/tv-android detail/SeriesScreen.kt), with the poster at the right as on a
 * film's page (Emre, 2026-12-20: "Afiş gelmiyor"): the facts line, the logo, the score and genres, the plot, Play (or where the viewer
 * left off) and the heart; then "Episodes" with the seasons as one sideways row of chips and the season's
 * episodes one under another as on the phones, then the cast and the similar and recommended titles the
 * provider has.
 */
export function ProviderSeriesPage({ item, progress, onPlayEpisodes, favorites, onOpenTmdb, onPerson, isPlayable }: ProviderSeriesPageProps): React.JSX.Element {
  const t = useT()
  const view = useProviderSeries(item)
  const seasons = view.data?.seasons ?? []
  const tmdb = view.data?.tmdb ?? null
  const target = playTarget(seasons, progress)
  const [picked, setPicked] = useState<number | null>(null)
  const current = picked ?? target?.season ?? seasons[0]?.season ?? 1
  const episodes = seasons.find((season) => season.season === current)?.episodes ?? []
  const full = useAsync(async () => (tmdb ? window.elembi.tmdb.full('tv', tmdb.id) : null), [tmdb?.id])
  /* Tagged with what it answers: useAsync keeps the last answer while the next is read, and the season before's
     names and stills must not dress this season's rows meanwhile. */
  const tmdbSeason = useAsync(
    async () => (tmdb ? { id: tmdb.id, season: current, detail: await window.elembi.tmdb.season(tmdb.id, current).catch(() => null) } : null),
    [tmdb?.id, current]
  )
  const seasonAnswer = tmdbSeason.data && tmdbSeason.data.id === tmdb?.id && tmdbSeason.data.season === current ? tmdbSeason.data : null
  const seasonPending = Boolean(tmdb) && !seasonAnswer
  const seasonFacts = seasonAnswer?.detail ?? null
  const named = new Map((seasonFacts?.episodes ?? []).map((episode) => [episode.number, episode]))
  /* TMDB's and the panel's names: either may lead a panel's episode title ("Simpsonlar S01E01"). */
  const seriesWords = `${tmdb?.title ?? ''} ${item.name}`
  const shares = new Map(progress.map((row) => [row.key, row.duration > 0 ? row.position / row.duration : 0]))
  const detail = full.data

  const queueOf = (seasonNumber: number): EpisodeTarget[] =>
    (seasons.find((season) => season.season === seasonNumber)?.episodes ?? []).map((episode) => ({
      url: episode.url,
      title: item.name,
      sub: [
        t('episode.seasonEpisode', { season: seasonNumber, episode: episode.num }),
        episodeName(episode, seasonNumber === current ? named.get(episode.num)?.name : null, seriesWords)
      ]
        .filter(Boolean)
        .join(' · '),
      image: episode.still ?? item.cover,
      episodeId: episode.id,
      season: seasonNumber,
      episode: episode.num,
      adult: item.adult
    }))

  /** Everything is already loaded, so season switching inside the player is local. */
  const sourceFor = (seasonNumber: number): EpisodeSource => ({
    seasons: seasons.map((season) => ({ number: season.season, label: t('season.label', { n: season.season }), count: season.episodes.length })),
    activeSeason: seasonNumber,
    load: (next) => Promise.resolve(queueOf(next))
  })
  const play = (seasonNumber: number, index: number): void => onPlayEpisodes(queueOf(seasonNumber), index, sourceFor(seasonNumber))

  const { title, year } = splitTitleYear(item.name)
  const episodeTotal = view.data?.episodeCount ?? 0
  const playLabel =
    target && target.resumed
      ? t('series.episode', { season: target.season, episode: seasons.find((s) => s.season === target.season)?.episodes[target.index]?.num ?? 1 })
      : t('season.playFirst')
  const related = (list: TmdbItem[]): TmdbItem[] => list.filter(isPlayable).filter((entry) => entry.id !== tmdb?.id)
  const similar = related(detail?.similar ?? [])
  const recommendations = related(detail?.recommendations ?? [])

  return (
    <main className="pb-[calc(var(--u)*96)]">
      <TitleStage
        stageSrc={view.loading ? null : (backdrop(tmdb?.backdrop, 'w1280') ?? poster(tmdb?.poster, 'w500') ?? item.cover)}
        /* As on a film's page: nothing until TMDB answers, so the provider's cover does not flash before the poster. */
        posterSrc={view.loading ? null : titlePoster(tmdb?.poster, item.cover)}
        logoSrc={view.loading ? null : logo(tmdb?.logo)}
        title={tmdb?.title || title}
        art={{ name: item.name, kind: 'series' }}
        detailsLoading={view.loading}
        kicker={[
          t('hero.kind.tv'),
          seasons.length ? `${t('season.seasons', { n: seasons.length })} · ${t('season.episodeCount', { n: episodeTotal })}` : null,
          tmdb?.year ?? (year ? String(year) : null),
          detail?.episodeRuntime ? t('time.m', { m: detail.episodeRuntime }) : null,
          item.group
        ]}
        rating={item.rating ? score(item.rating, t) : tmdb?.rating ? score(tmdb.rating, t) : null}
        genres={tmdb?.genres ?? []}
        plot={tmdb?.overview}
        actions={
          <>
            {target ? (
              <button type="button" onClick={() => play(target.season, target.index)} className="btn-primary">
                <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15l12-7.5z" /></svg>
                {playLabel}
              </button>
            ) : null}
            <FavoriteButton
              variant="bar"
              active={favorites.has(favoriteKey('series', item.id))}
              onToggle={() =>
                favorites.toggle({
                  kind: 'series',
                  id: item.id,
                  title: item.name,
                  image: poster(tmdb?.poster, 'w500') ?? item.cover
                })
              }
            />
          </>
        }
      />

      <EpisodeList
        seasons={seasons.map((season) => ({ number: season.season, label: t('season.label', { n: season.season }) }))}
        active={current}
        onSeason={setPicked}
        seriesTitle={tmdb?.title || item.name}
        loading={view.loading}
        stillsPending={seasonPending}
        error={view.error}
        empty={t('season.noList')}
        episodes={episodes.map((episode, index) => {
          const share = Math.min(shares.get(`series:${episode.id}`) ?? 0, 1)
          const facts = named.get(episode.num)
          return {
            key: String(episode.id),
            number: episode.num,
            code: [t('season.episodeShort', { n: episode.num }), facts?.runtime ? t('time.m', { m: facts.runtime }) : null].filter(Boolean).join(' · '),
            /* TMDB's name first; a panel title that only repeats the number ("Series S01E03") reads "3. Bölüm". */
            title: episodeName(episode, facts?.name, seriesWords) ?? t('season.episode', { n: episode.num }),
            /* Every episode listed here plays at the provider, so nothing is said in place of a missing plot. */
            note: facts?.overview || (share > 0 && share < WATCHED ? t('season.resumeNote') : ''),
            still: episodeStill(facts?.still, episode.still),
            share,
            watched: share >= WATCHED,
            onPlay: () => play(current, index)
          }
        })}
      />

      <div className="pt-[calc(var(--u)*40)]">
        {detail && detail.cast.length > 0 ? (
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
        {similar.length > 0 ? (
          <Row title={t('detail.similar')} meta={t('detail.inProvider', { n: similar.length })}>
            {similar.map((entry) => (
              <PosterCard key={entry.id} title={entry.title} image={poster(entry.poster)} kind={entry.kind} rating={entry.rating} meta={entry.year} onOpen={() => onOpenTmdb(entry)} />
            ))}
          </Row>
        ) : null}
        {recommendations.length > 0 ? (
          <Row title={t('detail.recommended')} meta={t('detail.inProvider', { n: recommendations.length })}>
            {recommendations.map((entry) => (
              <PosterCard key={entry.id} title={entry.title} image={poster(entry.poster)} kind={entry.kind} rating={entry.rating} meta={entry.year} onOpen={() => onOpenTmdb(entry)} />
            ))}
          </Row>
        ) : null}
      </div>
    </main>
  )
}
