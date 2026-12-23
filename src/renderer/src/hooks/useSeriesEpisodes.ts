import { useState } from 'react'
import { useSeriesProgress } from './useSeriesProgress'
import { useTmdbSeason } from './useTmdbSeason'
import { useT } from '@/i18n'
import type { EpisodeSource } from './usePlayback'
import type { ProviderSeason } from './useProviderSeries'
import type { EpisodeLineView } from '@/lib/episodeLine'
import type { EpisodeTarget } from '@/lib/episodes'
import { backdrop } from '@/lib/img'
import { EPISODE_WATCHED, playTarget, watchedShares } from '@/lib/playTarget'
import { leftText } from '@/lib/titleFacts'
import { episodeName } from '@shared/episodes'
import type { Progress, VodItem } from '@shared/types'

interface SeriesEpisodesOptions {
  /** The copy whose episodes these are. */
  copy: VodItem
  seasons: readonly ProviderSeason[]
  /** TMDB's entry for the series: the names, lengths and pictures of its episodes. */
  tmdb: { id: number; title: string } | null
  /** TMDB is still being asked which series this is. */
  isMatching: boolean
  imdbId: string | null | undefined
  progress: readonly Progress[]
  onPlayEpisodes: (episodes: EpisodeTarget[], index: number, source: EpisodeSource) => void
}

export interface SeriesEpisodes {
  /** The season shown: the picked one, else where the viewer is. */
  season: number
  pickSeason: (season: number) => void
  lines: EpisodeLineView[]
  /** The row of the episode Play carries on with, when it stands in the season shown. */
  currentKey: string | null
  /** The white button: what it says and does; null with nothing to play. */
  next: { label: string; play: () => void } | null
}

/** A series' panel: its rows, where the viewer is among them, and what the player is handed. */
export function useSeriesEpisodes({ copy, seasons, tmdb, isMatching, imdbId, progress, onPlayEpisodes }: SeriesEpisodesOptions): SeriesEpisodes {
  const t = useT()
  const [picked, setPicked] = useState<number | null>(null)
  const watched = useSeriesProgress(progress)
  const target = playTarget(seasons, watched)
  /* Another copy need not have the season that was picked in the first. */
  const isPickedThere = seasons.some((season) => season.season === picked)
  const current = (isPickedThere ? picked : target?.season) ?? seasons[0]?.season ?? 1
  const facts = useTmdbSeason(tmdb && seasons.length ? tmdb.id : null, current)
  const known = new Map((facts.detail?.episodes ?? []).map((episode) => [episode.number, episode]))
  /* Nothing until TMDB has answered: the provider's picture would flash before TMDB's. */
  const isLookingUp = isMatching || facts.isLoading

  const episodesOf = (season: number): ProviderSeason['episodes'] => seasons.find((one) => one.season === season)?.episodes ?? []
  /* TMDB's and the panel's names: either may lead a panel's episode title ("Simpsonlar S01E01"). */
  const seriesWords = `${tmdb?.title ?? ''} ${copy.name}`

  const queueOf = (season: number): EpisodeTarget[] =>
    episodesOf(season).map((episode) => {
      const fact = season === current ? known.get(episode.num) : undefined
      const name = episodeName(episode, fact?.name, seriesWords)
      return {
        url: episode.url,
        title: copy.name,
        sub: [t('episode.seasonEpisode', { season, episode: episode.num }), name].filter(Boolean).join(' · '),
        image: episode.still ?? copy.cover,
        name,
        still: backdrop(fact?.still, 'w300') ?? episode.still,
        length: fact?.runtime ? t('time.m', { m: fact.runtime }) : null,
        episodeId: episode.id,
        season,
        episode: episode.num,
        imdbId,
        adult: copy.adult
      }
    })

  /** Everything is already loaded, so season switching inside the player is local. */
  const sourceFor = (season: number): EpisodeSource => ({
    seasons: seasons.map((one) => ({ number: one.season, label: t('season.label', { n: one.season }), count: one.episodes.length })),
    activeSeason: season,
    load: (next) => Promise.resolve(queueOf(next))
  })
  const play = (season: number, index: number): void => onPlayEpisodes(queueOf(season), index, sourceFor(season))

  const shares = watchedShares(watched)
  const rows = new Map(watched.map((row) => [row.key, row]))
  const lines = episodesOf(current).map((episode, index): EpisodeLineView => {
    const key = `series:${episode.id}`
    const fact = known.get(episode.num)
    const share = shares.get(key) ?? 0
    const row = rows.get(key)
    const isWatched = share >= EPISODE_WATCHED
    return {
      key,
      number: episode.num,
      name: episodeName(episode, fact?.name, seriesWords),
      plot: fact?.overview ?? '',
      still: isLookingUp ? undefined : (backdrop(fact?.still, 'w300') ?? episode.still),
      length: fact?.runtime ? t('time.m', { m: fact.runtime }) : null,
      share,
      timeLeft: row && share > 0 && !isWatched ? leftText(row.position, row.duration, t) : null,
      isWatched,
      onPlay: () => play(current, index)
    }
  })

  const targetEpisode = target ? episodesOf(target.season)[target.index] : undefined
  const label = (): string => {
    if (!target?.resumed || !targetEpisode) return t('season.playFirst')
    const n = targetEpisode.num
    return target.season === current ? t('season.resumeEpisode', { n }) : t('season.resumeInSeason', { season: target.season, n })
  }

  return {
    season: current,
    pickSeason: setPicked,
    lines,
    currentKey: target?.resumed && target.season === current && targetEpisode ? `series:${targetEpisode.id}` : null,
    next: target && targetEpisode ? { label: label(), play: () => play(target.season, target.index) } : null
  }
}
