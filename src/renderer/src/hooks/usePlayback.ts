import { useCallback, useEffect, useState } from 'react'
import { isCancelledError } from '@shared/cancelled'
import { useT } from '@/i18n'
import type { PlaybackTarget } from '@/components/Player'
import type { EpisodeTarget } from '@/lib/episodes'

export interface SeasonOption {
  number: number
  label: string
  count: number
}

/** Supplied by whoever starts playback, so the player can browse other seasons. */
export interface EpisodeSource {
  seasons: SeasonOption[]
  activeSeason: number
  load: (season: number) => Promise<EpisodeTarget[]>
}
import type { Channel, Progress, RecentChannel, VodItem } from '@shared/types'

export interface Playback {
  target: PlaybackTarget | null
  mode: 'full' | 'mini'
  progress: Progress[]
  /** The last channels played, newest first, for the home screen's recent row. */
  recentChannels: RecentChannel[]
  error: string | null
  /** The episode queued after the current one, when playing from a season list. */
  next: EpisodeTarget | null
  setMode: (mode: 'full' | 'mini') => void
  close: () => void
  playChannel: (channel: Channel) => void
  playVod: (item: VodItem) => Promise<void>
  playEpisode: (target: EpisodeTarget) => void
  /** Plays one episode and keeps the rest of the season queued behind it. */
  playEpisodeList: (episodes: EpisodeTarget[], index: number, source?: EpisodeSource) => void
  advance: () => void
  /** Season and episode browsing from inside the player. */
  browser: {
    seasons: SeasonOption[]
    season: number | null
    list: EpisodeTarget[]
    loading: boolean
  } | null
  browseSeason: (season: number) => void
  playFromBrowser: (index: number) => void
  playProgress: (item: Progress) => void
  /** The continue row's menu: out of the row, or counted as seen. */
  forgetProgress: (key: string) => void
  markWatched: (key: string) => void
  forgetRecentChannel: (id: number) => void
  saveProgress: (target: PlaybackTarget, seconds: number, duration: number) => void
  clearError: () => void
}

/** Owns the single playback target and keeps resume positions in the main process. */
export function usePlayback(): Playback {
  const [target, setTarget] = useState<PlaybackTarget | null>(null)
  const [queue, setQueue] = useState<EpisodeTarget[]>([])
  const [queueIndex, setQueueIndex] = useState(-1)
  const [source, setSource] = useState<EpisodeSource | null>(null)
  const [browseSeason, setBrowseSeason] = useState<number | null>(null)
  const [browseList, setBrowseList] = useState<EpisodeTarget[]>([])
  const [browseLoading, setBrowseLoading] = useState(false)
  const [mode, setMode] = useState<'full' | 'mini'>('full')
  const [progress, setProgress] = useState<Progress[]>([])
  const [recentChannels, setRecentChannels] = useState<RecentChannel[]>([])
  const [error, setError] = useState<string | null>(null)
  const t = useT()

  useEffect(() => {
    window.elembi.store.progress().then(setProgress).catch(() => setProgress([]))
    window.elembi.store.recentChannels().then(setRecentChannels).catch(() => setRecentChannels([]))
  }, [])

  const resumeFor = useCallback((key: string): number | undefined => progress.find((p) => p.key === key)?.position, [progress])

  const resetQueue = useCallback((): void => {
    setQueue([])
    setQueueIndex(-1)
    setSource(null)
    setBrowseSeason(null)
    setBrowseList([])
  }, [])

  const playChannel = useCallback((channel: Channel): void => {
    resetQueue()
    setTarget({
      key: `live:${channel.id}`,
      kind: 'live',
      id: channel.id,
      url: channel.url,
      title: channel.name,
      sub: channel.group,
      image: channel.logo,
      adult: channel.adult
    })
    setMode('full')
    /* Losing the recent row is no reason to hold up playback. */
    window.elembi.store.saveRecentChannel(channel.id).then(setRecentChannels).catch(() => undefined)
  }, [])

  const playVod = useCallback(
    async (item: VodItem): Promise<void> => {
      resetQueue()
      try {
        if (item.kind === 'vod') {
          const url = item.url ?? (await window.elembi.iptv.vodUrl(item.id, item.containerExt))
          const key = `vod:${item.id}`
          setTarget({ key, kind: 'vod', id: item.id, url, title: item.name, sub: item.group, image: item.cover, resumeAt: resumeFor(key), adult: item.adult })
        } else {
          const info = await window.elembi.iptv.seriesInfo(item.id)
          const episode = info.seasons[0]?.episodes[0]
          if (!episode) {
            setError(t('err.noEpisodeList'))
            return
          }
          const key = `series:${episode.id}`
          setTarget({
            key,
            kind: 'series',
            id: episode.id,
            url: episode.url,
            title: item.name,
            sub: t('episode.seasonEpisode', { season: info.seasons[0].season, episode: episode.num }),
            image: episode.still ?? item.cover,
            resumeAt: resumeFor(key),
            adult: item.adult
          })
        }
        setMode('full')
      } catch (e) {
        /* Called off by the viewer moving on, not a title that failed to open (shared/cancelled.ts). */
        if (!isCancelledError(e)) setError(e instanceof Error ? e.message : t('err.playback'))
      }
    },
    [resumeFor, t]
  )

  const toTarget = useCallback(
    (episode: EpisodeTarget): PlaybackTarget => {
      const key = `series:${episode.episodeId}`
      return {
        key,
        kind: 'series',
        id: episode.episodeId,
        url: episode.url,
        title: episode.title,
        sub: episode.sub,
        image: episode.image,
        resumeAt: resumeFor(key),
        season: episode.season ?? null,
        episode: episode.episode ?? null,
        imdbId: episode.imdbId ?? null,
        adult: episode.adult
      }
    },
    [resumeFor]
  )

  const playEpisodeList = useCallback(
    (episodes: EpisodeTarget[], index: number, episodeSource?: EpisodeSource): void => {
      if (index < 0 || index >= episodes.length) return
      setQueue(episodes)
      setQueueIndex(index)
      setSource(episodeSource ?? null)
      setBrowseSeason(episodeSource?.activeSeason ?? episodes[index].season ?? null)
      setBrowseList(episodes)
      setTarget(toTarget(episodes[index]))
      setMode('full')
    },
    [toTarget]
  )

  const browse = useCallback(
    (season: number): void => {
      if (!source) return
      setBrowseSeason(season)
      setBrowseLoading(true)
      source
        .load(season)
        .then(setBrowseList)
        .catch(() => setBrowseList([]))
        .finally(() => setBrowseLoading(false))
    },
    [source]
  )

  /** Picking an episode also makes its season the queue, so auto-advance follows. */
  const playFromBrowser = useCallback(
    (index: number): void => {
      if (index < 0 || index >= browseList.length) return
      setQueue(browseList)
      setQueueIndex(index)
      setTarget(toTarget(browseList[index]))
      setMode('full')
    },
    [browseList, toTarget]
  )

  const playEpisode = useCallback((episode: EpisodeTarget): void => playEpisodeList([episode], 0), [playEpisodeList])

  const advance = useCallback((): void => {
    const next = queueIndex + 1
    if (queueIndex < 0 || next >= queue.length) return
    setQueueIndex(next)
    setTarget(toTarget(queue[next]))
    setMode('full')
  }, [queue, queueIndex, toTarget])

  const playProgress = useCallback((item: Progress): void => {
    /* A film from the shelf must not inherit a series queue still behind the mini player. */
    resetQueue()
    setTarget({
      key: item.key,
      kind: item.kind,
      id: item.id,
      url: item.url,
      title: item.title,
      sub: item.sub,
      image: item.image,
      resumeAt: item.position,
      adult: item.adult
    })
    setMode('full')
  }, [resetQueue])

  const saveProgress = useCallback(
    (target: PlaybackTarget, seconds: number, duration: number): void => {
      if (target.kind === 'live') return
      window.elembi.store
        .saveProgress({
          key: target.key,
          kind: target.kind,
          id: target.id,
          url: target.url,
          title: target.title,
          sub: target.sub,
          image: target.image ?? null,
          position: seconds,
          duration,
          ...(target.adult ? { adult: true } : {})
        })
        .then(setProgress)
        .catch(() => undefined)
    },
    []
  )

  const next = queueIndex >= 0 && queueIndex + 1 < queue.length ? queue[queueIndex + 1] : null

  return {
    target,
    mode,
    progress,
    recentChannels,
    error,
    next,
    setMode,
    close: () => {
      setTarget(null)
      resetQueue()
    },
    playChannel,
    playVod,
    playEpisode,
    playEpisodeList,
    advance,
    browser: source ? { seasons: source.seasons, season: browseSeason, list: browseList, loading: browseLoading } : null,
    browseSeason: browse,
    playFromBrowser,
    playProgress,
    forgetProgress: (key) => {
      window.elembi.store.forgetProgress(key).then(setProgress).catch((error: unknown) => console.warn('[progress] not removed:', error))
    },
    markWatched: (key) => {
      window.elembi.store.markWatched(key).then(setProgress).catch((error: unknown) => console.warn('[progress] not marked:', error))
    },
    forgetRecentChannel: (id) => {
      window.elembi.store.forgetRecentChannel(id).then(setRecentChannels).catch((error: unknown) => console.warn('[recent] not removed:', error))
    },
    saveProgress,
    clearError: () => setError(null)
  }
}
