import { useState } from 'react'
import { useT } from '@/i18n'
import { EpisodeList } from './EpisodeList'
import { useSeasonEpisodes } from '@/hooks/useSeasonEpisodes'
import { episodeKey, fetchSeasonEpisodes, toEpisodeTarget, type EpisodeTarget, type PlayableEpisode } from '@/lib/episodes'
import type { EpisodeSource } from '@/hooks/usePlayback'
import { episodeStill } from '@/lib/seriesArt'
import type { Progress, SeasonSummary } from '@shared/types'

interface SeasonEpisodesProps {
  tvId: number
  showTitle: string
  seasons: SeasonSummary[]
  /** Xtream series id when the title was matched in the provider catalogue. */
  providerSeriesId: number | null
  imdbId?: string | null
  progress: Progress[]
  onPlayEpisodes: (episodes: EpisodeTarget[], index: number, source: EpisodeSource) => void
}

/** A TMDB series' episodes as a list (EpisodeList), merged from TMDB and the provider. */
export function SeasonEpisodes({
  tvId,
  showTitle,
  seasons,
  providerSeriesId,
  imdbId,
  progress,
  onPlayEpisodes
}: SeasonEpisodesProps): React.JSX.Element {
  const t = useT()
  const [active, setActive] = useState(seasons[0]?.number ?? 1)
  const view = useSeasonEpisodes(tvId, active, providerSeriesId)

  const watched = new Map(progress.map((row) => [row.key, row.duration > 0 ? row.position / row.duration : 0]))

  /** Only playable episodes go into the queue, so auto-advance never stalls. */
  const playable = (view.data?.episodes ?? []).filter((episode) => Boolean(episode.url))
  const queue = playable.map((episode) => toEpisodeTarget({ tvId, showTitle, season: active, imdbId }, episode, t))

  /** Lets the player browse other seasons without duplicating the merge logic. */
  const source: EpisodeSource = {
    seasons: seasons.map((season) => ({ number: season.number, label: season.name, count: season.episodes })),
    activeSeason: active,
    load: async (season) => {
      const loaded = await fetchSeasonEpisodes(tvId, season, providerSeriesId)
      return loaded.episodes
        .filter((episode) => Boolean(episode.url))
        .map((episode) => toEpisodeTarget({ tvId, showTitle, season, imdbId }, episode, t))
    }
  }

  const play = (episode: PlayableEpisode): void => {
    const index = playable.findIndex((candidate) => candidate.number === episode.number)
    if (index < 0) return
    onPlayEpisodes(queue, index, source)
  }

  return (
    <EpisodeList
      seasons={seasons.map((season) => ({ number: season.number, label: t('season.label', { n: season.number }) }))}
      active={active}
      onSeason={setActive}
      seriesTitle={showTitle}
      loading={view.loading}
      error={view.error}
      episodes={(view.data?.episodes ?? []).map((episode) => {
        const share = watched.get(`series:${episode.providerId ?? episodeKey(tvId, active, episode.number)}`) ?? 0
        return {
          key: String(episode.number),
          number: episode.number,
          code: [t('season.episodeShort', { n: episode.number }), episode.runtime ? t('time.m', { m: episode.runtime }) : null].filter(Boolean).join(' · '),
          title: episode.name,
          note: episode.overview || (!episode.url ? t('season.notInProvider') : share > 0 && share < 0.95 ? t('season.resumeNote') : ''),
          still: episodeStill(episode.still, episode.providerStill),
          share: Math.min(share, 1),
          watched: share > 0.95,
          onPlay: episode.url ? () => play(episode) : null
        }
      })}
    />
  )
}
