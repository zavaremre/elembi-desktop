import { contextBridge, ipcRenderer } from 'electron'
import type {
  AnyReminder,
  AppConfig,
  ArtworkRequest,
  CatalogueFactsUpdate,
  Channel,
  DiscoverFilters,
  DiscoverResult,
  EpgEntry,
  Favorite,
  FavoritesChange,
  FeedCredit,
  FranchiseQuery,
  Genre,
  LineHealth,
  CastSearch,
  CastRequest,
  CastStatus,
  Match,
  MediaKind,
  MediaProbe,
  NowNext,
  PersonDetail,
  PersonHit,
  Progress,
  RecentChannel,
  RemindersChange,
  SearchHistoryChange,
  SearchHistoryEntry,
  ProviderStatus,
  SearchResult,
  TitleHit,
  SeasonDetail,
  SubtitleFile,
  SubtitleSync,
  SubtitleTrackInfo,
  TitleFacts,
  TmdbDetail,
  TmdbItem,
  TrendingPerson,
  UpdateInfo,
  VodItem,
  WatchedMark,
  WatchHistory,
  WatchProvider
} from '../shared/types'
import type { GuideStatus } from '../shared/guideStatus'
import type { LineUsage, LineUsageMoment } from '../shared/lineUsage'
import type { XtreamCredentials } from '../shared/xtreamUrl'

type Res<T> = { ok: true; data: T } | { ok: false; error: string }

async function call<T>(channel: string, ...args: unknown[]): Promise<T> {
  const res = (await ipcRenderer.invoke(channel, ...args)) as Res<T>
  if (!res.ok) throw new Error(res.error)
  return res.data
}

const api = {
  tmdb: {
    trending: () => call<TmdbItem[]>('tmdb:trending'),
    popularMovies: (page?: number) => call<TmdbItem[]>('tmdb:popularMovies', page),
    popularTv: (page?: number) => call<TmdbItem[]>('tmdb:popularTv', page),
    topRated: (kind: MediaKind) => call<TmdbItem[]>('tmdb:topRated', kind),
    nowPlaying: () => call<TmdbItem[]>('tmdb:nowPlaying'),
    airingToday: () => call<TmdbItem[]>('tmdb:airingToday'),
    byGenre: (kind: MediaKind, id: number) => call<TmdbItem[]>('tmdb:byGenre', kind, id),
    genres: () => call<Genre[]>('tmdb:genres'),
    collection: (id: number) => call<TmdbItem[]>('tmdb:collection', id),
    directorFilms: (personId: number) => call<TmdbItem[]>('tmdb:directorFilms', personId),
    franchise: (kind: MediaKind, query: FranchiseQuery) => call<TmdbItem[]>('tmdb:franchise', kind, query),
    creatorSeries: (personId: number) => call<TmdbItem[]>('tmdb:creatorSeries', personId),
    trendingPeople: () => call<TrendingPerson[]>('tmdb:trendingPeople'),
    watchProviders: () => call<WatchProvider[]>('tmdb:watchProviders'),
    search: (q: string, language?: string) => call<TmdbItem[]>('tmdb:search', q, language),
    searchTitles: (q: string) => call<TitleHit[]>('tmdb:searchTitles', q),
    searchPeople: (q: string) => call<PersonHit[]>('tmdb:searchPeople', q),
    detail: (kind: MediaKind, id: number) => call<TmdbItem>('tmdb:detail', kind, id),
    full: (kind: MediaKind, id: number) => call<TmdbDetail>('tmdb:full', kind, id),
    searchRich: (q: string) => call<SearchResult>('tmdb:searchRich', q),
    person: (id: number) => call<PersonDetail>('tmdb:person', id),
    discover: (filters: DiscoverFilters) => call<DiscoverResult>('tmdb:discover', filters),
    season: (tvId: number, seasonNumber: number) => call<SeasonDetail>('tmdb:season', tvId, seasonNumber)
  },
  iptv: {
    status: () => call<ProviderStatus>('iptv:status'),
    health: () => call<LineHealth>('iptv:health'),
    /** One account check after a stream failed to open; held lines and recent checks answer without asking. */
    checkLine: () => call<LineHealth>('iptv:checkLine'),
    /** Whether other devices hold the line's connections, from the account answer already kept: never a request. */
    lineUsage: (moment: LineUsageMoment) => call<LineUsage>('iptv:lineUsage', moment),
    /** Our own stream started showing pictures (true) or closed (false), so the panel's count is read fairly. */
    ownStream: (open: boolean) => call<boolean>('iptv:ownStream', open),
    /** The line's state as it changes; returns the unsubscribe. */
    onHealth: (listener: (health: LineHealth) => void) => {
      const handler = (_event: Electron.IpcRendererEvent, health: LineHealth): void => listener(health)
      ipcRenderer.on('line:health', handler)
      return () => {
        ipcRenderer.removeListener('line:health', handler)
      }
    },
    connect: (account: XtreamCredentials) => call<ProviderStatus>('iptv:connect', account),
    channels: () => call<Channel[]>('iptv:channels'),
    nowNext: (id: number) => call<NowNext>('iptv:nowNext', id),
    epg: (id: number, limit?: number) => call<EpgEntry[]>('iptv:epg', id, limit),
    /** The XMLTV guide only: never a request to the panel, so it can follow the pointer. */
    guide: (id: number, limit?: number) => call<EpgEntry[]>('iptv:guide', id, limit),
    matches: () => call<Match[]>('iptv:matches'),
    /** The sources to name for the listings the matches were last read from: never a request. */
    matchCredits: () => call<FeedCredit[]>('iptv:matchCredits'),
    /** The kept guide's age and state, or [settled], once a download under way has ended: never a request. */
    guideStatus: (settled?: boolean) => call<GuideStatus>('iptv:guideStatus', settled),
    /** Downloads the guide again, at most once each GUIDE_GAP_MS and never while the line is held; the state after it. */
    refreshGuide: () => call<GuideStatus>('iptv:refreshGuide'),
    vod: () => call<VodItem[]>('iptv:vod'),
    series: () => call<VodItem[]>('iptv:series'),
    seriesInfo: (id: number) => call<{ seasons: { season: number; episodes: { id: number; num: number; title: string; url: string; still: string | null }[] }[] }>('iptv:seriesInfo', id),
    liveUrl: (id: number) => call<string>('iptv:liveUrl', id),
    vodUrl: (id: number, ext?: string) => call<string>('iptv:vodUrl', id, ext),
    seriesUrl: (id: number, ext?: string) => call<string>('iptv:seriesUrl', id, ext)
  },
  cast: {
    /** Searches the local network for a few seconds. */
    devices: () => call<CastSearch>('cast:devices'),
    openNetworkSettings: () => call<boolean>('cast:openNetworkSettings'),
    start: (request: CastRequest) => call<CastStatus>('cast:start', request),
    control: (action: 'play' | 'pause') => call<CastStatus>('cast:control', action),
    seek: (seconds: number) => call<CastStatus>('cast:seek', seconds),
    /** Ends the cast; the status carries where the title was. */
    stop: () => call<CastStatus>('cast:stop'),
    /** The cast's state as it changes; returns the unsubscribe. */
    onStatus: (listener: (status: CastStatus) => void) => {
      const handler = (_event: Electron.IpcRendererEvent, status: CastStatus): void => listener(status)
      ipcRenderer.on('cast:status', handler)
      return () => {
        ipcRenderer.removeListener('cast:status', handler)
      }
    }
  },
  media: {
    available: () => call<boolean>('media:available'),
    probe: (url: string) => call<MediaProbe>('media:probe', url),
    startHls: (src: string, audioOrder: number, start: number, subtitle: SubtitleTrackInfo | null = null) =>
      call<string>('media:startHls', src, audioOrder, start, subtitle),
    stop: () => call<boolean>('media:stop')
  },
  art: {
    posters: (requests: ArtworkRequest[]) => call<Record<string, string | null>>('art:posters', requests),
    facts: (requests: ArtworkRequest[]) => call<Record<string, TitleFacts>>('art:facts', requests),
    /** What TMDB is known to say about every title of the catalogue; what is found later comes through onChanged. */
    catalogue: () => call<CatalogueFactsUpdate>('art:catalogue'),
    onChanged: (listener: (update: CatalogueFactsUpdate) => void) => {
      const handler = (_event: Electron.IpcRendererEvent, update: CatalogueFactsUpdate): void => listener(update)
      ipcRenderer.on('art:changed', handler)
      return () => {
        ipcRenderer.removeListener('art:changed', handler)
      }
    },
    /** Asks for the films' budgets, which are not looked up before somebody orders by them. */
    wantBudgets: () => call<boolean>('art:wantBudgets')
  },
  teams: {
    /** Crests already on disk, then the search: a name missing from an answer is not known yet, null has no crest. */
    keptBadges: (names: string[]) => call<Record<string, string | null>>('teams:keptBadges', names),
    badges: (names: string[]) => call<Record<string, string | null>>('teams:badges', names)
  },
  subs: {
    openLocal: () => call<SubtitleFile | null>('subs:openLocal'),
    sync: (key: string) => call<SubtitleSync>('subs:sync', key),
    saveSync: (key: string, sync: SubtitleSync) => call<boolean>('subs:saveSync', { key, sync })
  },
  store: {
    progress: () => call<Progress[]>('store:progress'),
    /** Keys of the titles watched to the end, which progress() leaves out: a film series' "Sıradaki" needs them. */
    finished: () => call<string[]>('store:finished'),
    finishedTitles: () => call<Progress[]>('store:finishedTitles'),
    saveProgress: (p: Omit<Progress, 'updated'>) => call<Progress[]>('store:saveProgress', p),
    forgetProgress: (key: string) => call<Progress[]>('store:forgetProgress', key),
    markWatched: (key: string) => call<Progress[]>('store:markWatched', key),
    /** A title marked from its own page, played here before or not. */
    markUnplayedWatched: (mark: WatchedMark) => call<Progress[]>('store:markUnplayedWatched', mark),
    unmarkWatched: (key: string) => call<Progress[]>('store:unmarkWatched', key),
    recentChannels: () => call<RecentChannel[]>('store:recentChannels'),
    forgetRecentChannel: (id: number) => call<RecentChannel[]>('store:forgetRecentChannel', id),
    saveRecentChannel: (id: number) => call<RecentChannel[]>('store:saveRecentChannel', id),
    /** Everything watched, for its own page. */
    history: () => call<WatchHistory>('store:history'),
    clearHistory: () => call<boolean>('store:clearHistory'),
    favorites: () => call<Favorite[]>('store:favorites'),
    changeFavorites: (change: FavoritesChange) => call<Favorite[]>('store:changeFavorites', change),
    /** Matches, programmes, films and series to be reminded of; a programme already over is left out. */
    reminders: () => call<AnyReminder[]>('store:reminders'),
    changeReminders: (change: RemindersChange) => call<AnyReminder[]>('store:changeReminders', change),
    /** What was searched for lately, newest first. */
    searches: () => call<SearchHistoryEntry[]>('store:searches'),
    changeSearches: (change: SearchHistoryChange) => call<SearchHistoryEntry[]>('store:changeSearches', change)
  },
  app: {
    config: () => call<AppConfig>('app:config'),
    resolveLink: (link: string) =>
      call<{ credentials: { host: string; user: string; pass: string } | null; error: string | null }>(
        'provider:resolve',
        link
      ),
    setConfig: (patch: Record<string, string>) => call<boolean>('app:setConfig', patch),
    /** The over-18 answer, kept in the settings; sends the panel nothing. */
    setAdultConfirmed: (confirmed: boolean) => call<boolean>('app:setAdultConfirmed', confirmed),
    /** Whether a watch history is kept; sends the panel nothing. */
    setWatchHistory: (kept: boolean) => call<boolean>('app:setWatchHistory', kept),
    refresh: () => call<boolean>('app:refresh'),
    /** Deletes the subscription and all that was kept for it; false when a file could not be. Sends the panel nothing. */
    forgetEverything: () => call<boolean>('app:forgetEverything'),
    /** null when there is nothing newer, or the check is off, or it failed. */
    update: () => call<UpdateInfo | null>('app:update'),
    /** Whether the last check was answered, so "up to date" is only said after one that ran. */
    updateChecked: () => call<boolean>('app:updateChecked'),
    installUpdate: () => call<boolean>('app:installUpdate'),
    /** Shows the settings and cache folder in the system's file manager. */
    openDataDir: () => call<string>('app:openDataDir'),
    /** Puts text on the system clipboard (the settings' share row). */
    copyText: (text: string) => call<boolean>('app:copyText', text),
    /** Download progress and readiness as they change; returns the unsubscribe. */
    onUpdate: (listener: (info: UpdateInfo | null) => void) => {
      const handler = (_event: Electron.IpcRendererEvent, info: UpdateInfo | null): void => listener(info)
      ipcRenderer.on('update:status', handler)
      return () => {
        ipcRenderer.removeListener('update:status', handler)
      }
    },
    platform: process.platform
  },
  /* Minimise, maximise and close belong to the system frame; only the player's
     full screen needs asking for. */
  win: {
    /** Covers the whole screen, taskbar included — not the same as maximise. */
    toggleFullscreen: () => call<boolean>('win:toggleFullscreen'),
    leaveFullscreen: () => call<boolean>('win:setFullscreen'),
    isFullscreen: () => call<boolean>('win:isFullscreen')
  }
}

contextBridge.exposeInMainWorld('elembi', api)

export type ElembiApi = typeof api
