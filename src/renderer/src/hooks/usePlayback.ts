import { useCallback, useEffect, useRef, useState } from 'react'
import { isCancelledError } from '@shared/cancelled'
import { splitTitleYear } from '@shared/title'
import { useT } from '@/i18n'
import type { PlaybackTarget, PlayerMode } from '@/components/Player'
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
  mode: PlayerMode
  progress: Progress[]
  /** The last channels played, newest first, for the home screen's recent row. */
  recentChannels: RecentChannel[]
  error: string | null
  /** The episode queued after the current one, when playing from a season list. */
  next: EpisodeTarget | null
  setMode: (mode: PlayerMode) => void
  close: () => void
  playChannel: (channel: Channel) => void
  /**
   * Plays a channel in the Live TV page's own frame. The same stream goes on when the mode changes. Settles once the
   * channel has opened, waits for a free connection (previewFull) or was called off.
   */
  previewChannel: (channel: Channel) => Promise<void>
  /** The preview's stream ends, or never starts: another channel was picked, or the page was left. */
  closePreview: () => void
  /** A preview watched for a while counts as a channel watched. */
  countPreview: (channelId: number) => void
  /** The channel whose preview waits because other devices hold every connection; its frame says so. */
  previewFull: { channelId: number; others: number; max: number } | null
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
  /** Reads both rows again, after the watch history was cleared or switched. */
  reloadHistory: () => void
  saveProgress: (target: PlaybackTarget, seconds: number, duration: number) => void
  clearError: () => void
  /** Set when the kept account answer says other devices hold every connection; the title waits here. */
  lineFull: { others: number; max: number } | null
  /** Opens the waiting title all the same. */
  tryAnyway: () => void
  /** Leaves the waiting title unopened. */
  dismissLineFull: () => void
}

interface HeldTarget {
  target: PlaybackTarget
  mode: PlayerMode
  others: number
  max: number
}

/** What the player and a TV it casts to say under a film: the year in its name, never the provider's category. */
const filmLine = (name: string): string | undefined => splitTitleYear(name).year?.toString()

const channelTarget = (channel: Channel): PlaybackTarget => ({
  key: `live:${channel.id}`,
  kind: 'live',
  id: channel.id,
  url: channel.url,
  title: channel.name,
  sub: channel.group,
  image: channel.logo,
  adult: channel.adult
})

/** Owns the single playback target and keeps resume positions in the main process. */
export function usePlayback(): Playback {
  const [target, setTarget] = useState<PlaybackTarget | null>(null)
  const [queue, setQueue] = useState<EpisodeTarget[]>([])
  const [queueIndex, setQueueIndex] = useState(-1)
  const [source, setSource] = useState<EpisodeSource | null>(null)
  const [browseSeason, setBrowseSeason] = useState<number | null>(null)
  const [browseList, setBrowseList] = useState<EpisodeTarget[]>([])
  const [browseLoading, setBrowseLoading] = useState(false)
  const [mode, setMode] = useState<PlayerMode>('full')
  const [progress, setProgress] = useState<Progress[]>([])
  const [recentChannels, setRecentChannels] = useState<RecentChannel[]>([])
  const [error, setError] = useState<string | null>(null)
  const [held, setHeld] = useState<HeldTarget | null>(null)
  /* Each start takes a number; a check answered after a newer start says nothing. */
  const startCall = useRef(0)
  /* What plays now and how, for callers that answer after a check or while a page goes away. */
  const playing = useRef<{ target: PlaybackTarget | null; mode: PlayerMode }>({ target: null, mode: 'full' })
  playing.current = { target, mode }
  /* A preview on its way that has not opened yet; leaving the page calls it off. */
  const opening = useRef<PlayerMode | null>(null)
  const t = useT()

  /**
   * Every title opens through here: when the account answer the main process already holds says other devices
   * hold every connection, the title waits behind a notice instead of being refused by the panel (HTTP 602).
   * The check is an IPC read of that answer, never a panel request.
   *
   * A channel that already plays only changes its mode: the stream is open, so there is nothing to check or open.
   */
  const start = useCallback(async (next: PlaybackTarget, nextMode: PlayerMode = 'full'): Promise<void> => {
    const call = ++startCall.current
    if (next.kind === 'live' && playing.current.target?.url === next.url) {
      opening.current = null
      setHeld(null)
      setMode(nextMode)
      return
    }
    opening.current = nextMode
    const usage = await window.elembi.iptv.lineUsage('beforePlay').catch(() => null)
    if (call !== startCall.current) return
    opening.current = null
    if (usage?.verdict === 'full' && usage.others !== null && usage.max !== null) {
      setHeld({ target: next, mode: nextMode, others: usage.others, max: usage.max })
      return
    }
    setHeld(null)
    setTarget(next)
    setMode(nextMode)
  }, [])

  const reloadHistory = useCallback((): void => {
    window.elembi.store.progress().then(setProgress).catch(() => setProgress([]))
    window.elembi.store.recentChannels().then(setRecentChannels).catch(() => setRecentChannels([]))
  }, [])
  useEffect(reloadHistory, [reloadHistory])

  const resumeFor = useCallback((key: string): number | undefined => progress.find((p) => p.key === key)?.position, [progress])

  const resetQueue = useCallback((): void => {
    setQueue([])
    setQueueIndex(-1)
    setSource(null)
    setBrowseSeason(null)
    setBrowseList([])
  }, [])

  /* Losing the recent row is no reason to hold up playback. */
  const keepAsRecent = useCallback((channelId: number): void => {
    window.elembi.store.saveRecentChannel(channelId).then(setRecentChannels).catch(() => undefined)
  }, [])

  const playChannel = useCallback((channel: Channel): void => {
    resetQueue()
    void start(channelTarget(channel))
    keepAsRecent(channel.id)
  }, [keepAsRecent, resetQueue, start])

  /* Not kept as recent: a look through the channels would fill the row with ones nobody watched. */
  const previewChannel = useCallback((channel: Channel): Promise<void> => {
    resetQueue()
    return start(channelTarget(channel), 'preview')
  }, [resetQueue, start])

  const closePreview = useCallback((): void => {
    if (opening.current === 'preview') {
      startCall.current++
      opening.current = null
    }
    setHeld((current) => (current?.mode === 'preview' ? null : current))
    if (playing.current.mode !== 'preview') return
    setTarget(null)
    setMode('full')
  }, [])

  /** A preview opened in full is a channel watched, whatever opened it: the button, the row or a double click. */
  const changeMode = useCallback((next: PlayerMode): void => {
    const { target: current, mode: before } = playing.current
    if (before === 'preview' && next === 'full' && current?.kind === 'live') keepAsRecent(current.id)
    setMode(next)
  }, [keepAsRecent])

  const playVod = useCallback(
    async (item: VodItem): Promise<void> => {
      resetQueue()
      try {
        if (item.kind === 'vod') {
          const url = item.url ?? (await window.elembi.iptv.vodUrl(item.id, item.containerExt))
          const key = `vod:${item.id}`
          await start({ key, kind: 'vod', id: item.id, url, title: item.name, sub: filmLine(item.name), image: item.cover, resumeAt: resumeFor(key), adult: item.adult })
        } else {
          const info = await window.elembi.iptv.seriesInfo(item.id)
          const episode = info.seasons[0]?.episodes[0]
          if (!episode) {
            setError(t('err.noEpisodeList'))
            return
          }
          const key = `series:${episode.id}`
          await start({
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
      } catch (e) {
        /* Called off by the viewer moving on, not a title that failed to open (shared/cancelled.ts). */
        if (!isCancelledError(e)) setError(e instanceof Error ? e.message : t('err.playback'))
      }
    },
    [resumeFor, start, t]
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
      void start(toTarget(episodes[index]))
    },
    [start, toTarget]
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
      void start(toTarget(browseList[index]))
    },
    [browseList, start, toTarget]
  )

  const playEpisode = useCallback((episode: EpisodeTarget): void => playEpisodeList([episode], 0), [playEpisodeList])

  const advance = useCallback((): void => {
    const next = queueIndex + 1
    if (queueIndex < 0 || next >= queue.length) return
    setQueueIndex(next)
    void start(toTarget(queue[next]))
  }, [queue, queueIndex, start, toTarget])

  const playProgress = useCallback((item: Progress): void => {
    /* A film from the shelf must not inherit a series queue still behind the mini player. */
    resetQueue()
    void start({
      key: item.key,
      kind: item.kind,
      id: item.id,
      url: item.url,
      title: item.title,
      /* A film watched before this was changed was kept with the provider's category here. */
      sub: item.kind === 'vod' ? filmLine(item.title) : item.sub,
      image: item.image,
      resumeAt: item.position,
      adult: item.adult
    })
  }, [resetQueue, start])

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
    setMode: changeMode,
    close: () => {
      startCall.current++
      opening.current = null
      setTarget(null)
      resetQueue()
    },
    playChannel,
    previewChannel,
    closePreview,
    countPreview: keepAsRecent,
    previewFull: held?.mode === 'preview' ? { channelId: held.target.id, others: held.others, max: held.max } : null,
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
    reloadHistory,
    saveProgress,
    clearError: () => setError(null),
    lineFull: held && held.mode !== 'preview' ? { others: held.others, max: held.max } : null,
    tryAnyway: () => {
      if (!held) return
      setHeld(null)
      setTarget(held.target)
      setMode(held.mode)
    },
    dismissLineFull: () => {
      setHeld(null)
      /* A season queued for the title that never opened would ride along with the next one. */
      if (!target) resetQueue()
    }
  }
}
