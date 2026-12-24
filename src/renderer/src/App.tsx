import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useFavorites, type Favorites } from './hooks/useFavorites'
import { NoticeCard } from './components/NoticeCard'
import { ToastStack } from './components/toast/ToastStack'
import { useToast } from './components/toast/ToastContext'
import { useConnectionRestored } from './hooks/useConnectionRestored'
import { useDocumentVisible } from './hooks/useDocumentVisible'
import { LanguageProvider, makeT, type Key, type Lang } from './i18n'
import { AppHeader, type Section } from './components/AppHeader'
import { DetailPage } from './components/DetailPage'
import { Player } from './components/Player'
import { ProviderToast } from './components/ProviderToast'
import { LineNotice } from './components/LineNotice'
import { PageProblem } from './components/PageProblem'
import { PageScrollbar } from './components/PageScrollbar'
import { useLineHealth } from './hooks/useLineHealth'
import { useBackOnline, useOnline } from './hooks/useOnline'
import { UpdateToast } from './components/UpdateToast'
import { useUpdate } from './hooks/useUpdate'
import { ReminderToast } from './components/ReminderToast'
import { TitleReminderDialog } from './components/TitleReminderDialog'
import { TitleReminderToast } from './components/TitleReminderToast'
import { SearchPalette } from './components/SearchPalette'
import { SettingsPage } from './components/settings/SettingsPage'
import { AdultConsentModal } from './components/AdultConsentModal'
import { LineFullModal } from './components/LineFullModal'
import { AdultGateContext, type AdultGate } from './hooks/useAdultGate'
import { adultIndex, historyWithoutAdult, isAdultFavorite, isAdultProgress } from './lib/adult'
import { savedKeys } from './lib/favoriteTitles'
import { isHeroHeld } from './lib/heroPause'
import { homeListView, isHomeList, type HomeList } from './lib/homeLists'
import { SPORT_KEY } from './lib/liveGroups'
import { catalogueState, problemCause, problemMode } from './lib/pageProblem'
import { bentoCollection, bentoListView, isBentoCollection, parseBentoCollection, talkedAbout, weeklyTop, type BentoCollection } from './lib/bentoLists'
import { useAsync, type AsyncState } from './hooks/useAsync'
import { useCollectionList, type CollectionId } from './hooks/useCollectionLists'
import { useHistoryList } from './hooks/useHistoryList'
import { useHomeData } from './hooks/useHomeData'
import { usePlayback } from './hooks/usePlayback'
import { usePageScroll } from './hooks/usePageScroll'
import { usePageUnderPlayer } from './hooks/usePageUnderPlayer'
import type { PreviewDock } from './hooks/usePreviewDock'
import { usePointerFx } from './hooks/useFx'
import { useReminders, type Reminders } from './hooks/useReminders'
import { useRecentSearches } from './hooks/useRecentSearches'
import { useWatchHistory } from './hooks/useWatchHistory'
import { TitleGroupsContext } from './hooks/useTitleGroups'
import { TitleRemindersContext } from './hooks/useTitleReminders'
import { useTmdbDetail } from './hooks/useTmdbDetail'
import type { RelatedCatalogue } from './hooks/useRelatedRows'
import type { RecentActions } from './components/RecentCards'
import { useViewStack } from './hooks/useViewStack'
import { isReleased, type ProviderMatchState } from './lib/match'
import { categorySizes, countShelfTitles, platformShelves } from './lib/platforms'
import { recentEntries } from './lib/recent'
import { remindAtOf } from './lib/reminders'
import { isTitleReminder } from '@shared/reminders'
import { onePerTitle, tmdbKey } from './lib/titleGroups'
import { titleReminderActions, type AskedTitle } from './lib/titleReminderActions'
import { Home, type SeeAllTarget } from './pages/Home'
import { ListPage, type ListView } from './pages/ListPage'
import { LiveTvPage } from './pages/LiveTvPage'
import { ProviderBrowser } from './pages/ProviderBrowser'
import { ProviderMoviePage } from './pages/ProviderMoviePage'
import { FavoritesPage } from './pages/FavoritesPage'
import { SetupPage } from './pages/SetupPage'
import { ProviderSeriesPage } from './pages/ProviderSeriesPage'
import { PersonPage } from './pages/PersonPage'
import { SearchPage } from './pages/SearchPage'
import { FindPage } from './pages/FindPage'
import { SportsPage } from './pages/SportsPage'
import type { AnyReminder, Channel, DiscoverFilters, Favorite, Genre, Match, Progress, Reminder, TitleReminder, TmdbItem, VodItem } from '@shared/types'

/* Keys, not text: this table is built once, outside any language. The bento's and the home rows' lists carry their own words. */
const COLLECTION_TITLES: Record<Exclude<CollectionId, BentoCollection | HomeList>, Key> = {
  'top-rated': 'row.topRated',
  'now-playing': 'row.nowPlaying',
  'airing-today': 'row.todayOnAir',
  'provider-vod': 'row.providerArchive'
}

/** How many example titles the search field types out: films, then series. */
const PALETTE_HINT_MOVIES = 4
const PALETTE_HINT_SERIES = 2

/** While TMDB's genres load; one array, so that a page does not go through its titles again on every render. */
const NO_GENRES: Genre[] = []

const DEFAULT_FILTERS: DiscoverFilters = {
  kind: 'all',
  query: '',
  genreIds: [],
  keywordIds: [],
  person: null,
  yearFrom: null,
  yearTo: null,
  minRating: null,
  minVotes: 50,
  language: null,
  sort: 'popularity.desc',
  page: 1
}

export function App(): React.JSX.Element {
  usePointerFx()
  const pageRef = useRef<HTMLDivElement>(null)

  /* Bumped after saving, so the config is re-read rather than trusted. */
  const [setupNonce, setSetupNonce] = useState(0)
  const appConfig = useAsync(() => window.elembi.app.config(), [setupNonce])

  /*
   * The over-18 answer (decision 2026-12-19): what this session said, else what the settings kept. Until it is
   * yes, mixed places leave adult entries out and opening one asks first.
   */
  const [adultAnswer, setAdultAnswer] = useState<boolean | null>(null)
  const adultConfirmed = adultAnswer ?? appConfig.data?.adultConfirmed ?? false
  const [adultAsk, setAdultAsk] = useState<{ onConfirmed: () => void; onDeclined?: () => void } | null>(null)
  const saveAdultAnswer = (confirmed: boolean): void => {
    setAdultAnswer(confirmed)
    window.elembi.app.setAdultConfirmed(confirmed).catch((error: unknown) => console.warn('[adult] answer not kept:', error))
  }
  const adultGate: AdultGate = {
    confirmed: adultConfirmed,
    request: (onConfirmed, onDeclined) => (adultConfirmed ? onConfirmed() : setAdultAsk({ onConfirmed, onDeclined })),
    revoke: () => saveAdultAnswer(false)
  }

  const playback = usePlayback()

  const stack = useViewStack({
    section: 'home',
    collection: null,
    detailRef: null,
    providerSeries: null, providerMovie: null, providerScope: null,
    filters: DEFAULT_FILTERS,
    person: null,
    settingsPage: null
  })
  const { section, collection, detailRef, providerSeries, providerMovie, providerScope, filters, person, settingsPage } = stack.view
  const { replace: stackReplace } = stack
  usePageScroll(pageRef, stack.visit)
  /* Titles the provider does not carry are hidden by default. */
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [paletteQuery, setPaletteQuery] = useState('')
  const [setupOpen, setSetupOpen] = useState(false)
  /* The film or series whose reminder is being set. */
  const [askedTitle, setAskedTitle] = useState<AskedTitle | null>(null)
  /* Opened from the refused-password notice: the password alone, nothing else re-entered. */
  const [passwordOnly, setPasswordOnly] = useState(false)

  /*
   * Belt and braces for every way in the gated actions below do not see: Back to an adult page after "Onayı kaldır",
   * a player target from an older entry. The page or player stays out until the question is answered.
   */
  const adultPage = !adultConfirmed && Boolean(providerMovie?.adult || providerSeries?.adult)
  /* The Live TV page's preview frame while that page is open; the player docks into it. */
  const previewDock = useRef<PreviewDock | null>(null)
  /* Escape in full goes back to where the channel was opened from: the page's frame, or the small window. */
  const leaveFull = (): void => {
    const isDocked = playback.target?.kind === 'live' && previewDock.current?.channelId === playback.target.id
    playback.setMode(isDocked ? 'preview' : 'mini')
  }
  const adultPlayer = !adultConfirmed && Boolean(playback.target?.adult)
  const underPlayer = usePageUnderPlayer(playback.target !== null && playback.mode === 'full' && !adultPlayer)
  /** The group Live TV opens with, when another page sent the viewer to it. */
  const [liveGroup, setLiveGroup] = useState<string | null>(null)
  /** The channel it opens on, sent there for its guide. */
  const [liveChannel, setLiveChannel] = useState<number | null>(null)
  /* A film's or a series' page carries its own way back, on its picture. */
  const onTitlePage = Boolean(detailRef || ((providerSeries || providerMovie) && !adultPage))

  /*
   * The home hero stands still and asks TMDB nothing while Home is out of sight (decision 2026-12-20): another
   * page, the full player or a dialog over it, the window hidden. Its slide is kept here, so Home comes back on it.
   */
  const windowVisible = useDocumentVisible()
  const [heroSlide, setHeroSlide] = useState(0)
  const [heroStopped, setHeroStopped] = useState(false)
  const heroPaused = isHeroHeld({
    windowHidden: !windowVisible,
    player: playback.target ? playback.mode : null,
    dialogOpen: paletteOpen || askedTitle !== null || adultAsk !== null || adultPage || adultPlayer || playback.lineFull !== null
  })
  const onHome = section === 'home' && !detailRef && !providerSeries && !providerMovie && !person && !collection
  const data = useHomeData(adultConfirmed, onHome && !heroPaused)
  const storedReminders = useReminders(setupNonce)
  const line = useLineHealth()
  /* The main process resolves this against the system when nothing is stored. */
  const lang: Lang = appConfig.data?.language === 'en' ? 'en' : 'tr'
  /* makeT, not useT: this component renders the provider, so it is outside it. */
  const t = makeT(lang)
  const recentSearches = useRecentSearches(setupNonce, t)
  /* On unless the settings say otherwise, as in the main process. */
  const watchHistory = useWatchHistory(appConfig.data?.watchHistory !== false, playback.reloadHistory, t)
  /* Waits for the config, so a check is never made while it is switched off. */
  const { update, dismiss: dismissUpdate, install: installUpdate } = useUpdate(appConfig.data?.updateCheck ?? false)
  const collectionList = useCollectionList(collection)
  const detail = useTmdbDetail(detailRef)
  /* Derived during render: no effect needed to keep the match in sync. */
  const providerLoading = data.vod.loading || data.providerSeries.loading
  const providerMatchState = ((): ProviderMatchState => {
    if (!detail.data || detail.loading) return { kind: 'searching' }
    if (!isReleased(detail.data)) return { kind: 'unreleased', status: detail.data.status }
    /* Opened from a provider film: that copy is the one this page plays. */
    const entry = detailRef?.entry
    if (entry && entry.kind === (detail.data.kind === 'tv' ? 'series' : 'vod')) return { kind: 'found', item: entry }
    if (data.providerIndex.size === 0 && providerLoading) return { kind: 'searching' }
    const titles = [detail.data.title, detail.data.originalTitle, ...detail.data.alternativeTitles]
    const kind = detail.data.kind === 'tv' ? 'series' : 'vod'
    /* By name, else a copy TMDB files under this number although the provider calls it something else. */
    const found =
      data.providerIndex.find(titles, detail.data.year ? Number(detail.data.year) : null, kind) ??
      data.groups.ofKey(tmdbKey(kind, detail.data.id))[0]
    return found ? { kind: 'found', item: found } : { kind: 'missing' }
  })()

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setPaletteQuery('')
        setPaletteOpen((open) => !open)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  /*
   * Back returns to the same place on these pages. The others (Films, Live TV, search, sport) start their category,
   * tab or words afresh each time they open, so the old place would be somewhere else in another list.
   */
  const comesBackAsLeft =
    Boolean(detailRef || providerSeries || providerMovie || person || collection) ||
    section === 'home' ||
    section === 'favorites' ||
    section === 'settings'

  const go = (patch: Parameters<typeof stack.go>[0]): void =>
    stack.go(patch, comesBackAsLeft ? (pageRef.current?.scrollTop ?? 0) : 0)

  const { back } = stack

  const toast = useToast()
  /*
   * "Bağlantı yeniden sağlandı" once when a failed or held line works again; never on launch, a page change, a list
   * reload or a line check (connectionRestore.ts).
   */
  const providerFailed =
    Boolean(data.channels.error ?? data.vod.error ?? data.providerSeries.error) || data.status.data?.ok === false
  const catalogueLoading = data.channels.loading || providerLoading
  useConnectionRestored(
    {
      bad: line.state !== 'ok' || Boolean(line.hint) || providerFailed,
      good: line.state === 'ok' && !line.hint && !providerFailed && !catalogueLoading && (data.allChannels.data?.length ?? 0) > 0
    },
    () => toast(t('toast.restored'), { icon: 'done' })
  )

  /*
   * One cause, one message (decision 2026-12-20). The pages that stand on the catalogue (Home, Films, Series, Live TV,
   * Sport) are replaced by one big notice in their middle when the line's trouble or their failed lists leave them
   * nothing to show; with something to show they stay and the cause is said once, at the bottom (LineNotice,
   * ProviderToast). The time is only read for the kind of cause here; PageProblem keeps its own clock.
   */
  const online = useOnline()
  const catalogueLists = ((): AsyncState<unknown[]>[] | null => {
    if (detailRef || providerSeries || providerMovie || person || collection) return null
    if (section === 'home') return [data.allChannels, data.allVod, data.allSeries]
    if (section === 'live' || section === 'sports') return [data.allChannels]
    if (section !== 'movies' && section !== 'series') return null
    /* A platform's page holds its films and series together. */
    if (providerScope) return [data.allVod, data.allSeries]
    return section === 'movies' ? [data.allVod] : [data.allSeries]
  })()
  const pageCatalogue = catalogueLists ? catalogueState(catalogueLists) : null
  const pageCause = problemCause({ line, online, catalogueError: pageCatalogue?.error ?? null, now: Date.now() })
  const problem = problemMode(pageCause, pageCatalogue)
  /* A title opened over Settings (from a reminder) leaves the section as it was. */
  const isSettingsOpen = section === 'settings' && !detailRef && !providerSeries && !providerMovie && !person
  const isSettingsHome = isSettingsOpen && settingsPage === null
  /*
   * The empty page that said "no internet" loads what it lacks once the network is back (the page's own reload, from
   * the saved copies first), at most once in ten minutes and never while the line is held.
   */
  const reloadedAt = useBackOnline(problem === 'page' && pageCause?.kind === 'offline', line, () => data.reload(false))
  const storedFavorites = useFavorites(data.groups)
  /*
   * Every heart says what it did, as on the phones: the title's poster and name, and "Geri al" to put it
   * back. One wrapper here, so every page that toggles a favourite gets it.
   */
  const favorites: Favorites = {
    ...storedFavorites,
    toggle: (draft) => {
      const { isSaved, undo } = storedFavorites.toggle(draft)
      toast(isSaved ? t('fav.added') : t('fav.removed'), {
        caption: draft.title,
        picture: draft.image,
        action: { label: t('common.undo'), onClick: undo }
      })
    }
  }

  /* Every bell says what it did, on both pages that have them. */
  const reminders: Reminders = {
    has: storedReminders.has,
    toggle: (target) => {
      const isSet = storedReminders.toggle(target)
      const isAtStart = remindAtOf(target.start, Date.now()) === target.start
      toast(t(isSet ? 'reminder.on' : 'reminder.off'), {
        icon: 'reminder',
        caption: target.title,
        detail: isSet ? t(isAtStart ? 'reminder.atStart' : 'reminder.before') : undefined
      })
    }
  }
  const titleReminders = titleReminderActions({
    asked: askedTitle,
    onAsk: setAskedTitle,
    reminders: storedReminders,
    groups: data.groups,
    toast,
    t
  })
  const dueReminder = storedReminders.due
  const dueTitle = dueReminder && isTitleReminder(dueReminder) ? dueReminder : null
  const dueProgramme = dueReminder && !isTitleReminder(dueReminder) ? dueReminder : null

  /*
   * A favourite row carries only what draws a card, so opening one goes back
   * through the same doors as the card it was saved from: a TMDB id opens the
   * TMDB page, a provider id opens the provider's.
   */
  const openFavorite = (row: Favorite): void => {
    if (row.kind === 'live') {
      const channel = data.allChannels.data?.find((c) => c.id === row.id)
      if (channel) playChannel(channel)
      return
    }
    if (row.kind === 'tmdb-movie' || row.kind === 'tmdb-tv') {
      go({ detailRef: { kind: row.kind === 'tmdb-tv' ? 'tv' : 'movie', id: row.id }, providerSeries: null, providerMovie: null, providerScope: null })
      return
    }
    const item = (row.kind === 'series' ? data.allSeries.data : data.allVod.data)?.find((x) => x.id === row.id)
    if (item) openVod(item)
  }

  const openDetail = (item: TmdbItem): void => go({ detailRef: { kind: item.kind, id: item.id }, providerSeries: null, providerMovie: null, providerScope: null })

  /*
   * Swaps the provider film page for the TMDB detail once the title has been
   * recognised. replace, not go: the provider page was a step on the way to
   * this one, so back belongs to whatever the film was clicked from.
   */
  const handoverToTmdb = useCallback(
    (item: TmdbItem, entry: VodItem): void => {
      stackReplace({ detailRef: { kind: item.kind, id: item.id, entry }, providerMovie: null })
    },
    /* stack itself is a fresh object every render, so depending on it would make
       this callback change every render and re-fire the handover effect. */
    [stackReplace]
  )

  /* The adult entries' ids and names, for rows kept by id or name: progress, favourites, recent channels. */
  const adult = useMemo(
    () => adultIndex({ channels: data.allChannels.data ?? [], vod: data.allVod.data ?? [], series: data.allSeries.data ?? [] }),
    [data.allChannels.data, data.allVod.data, data.allSeries.data]
  )
  /* Watched lately: the unfinished titles and the last channels, as Home's row has them. */
  const recentHistory = useMemo(
    () => historyWithoutAdult({ titles: playback.progress, channels: playback.recentChannels }, adult, adultConfirmed),
    [playback.progress, playback.recentChannels, adult, adultConfirmed]
  )
  const recent = useMemo(
    () => recentEntries(recentHistory.channels, data.channels.data ?? [], recentHistory.titles),
    [recentHistory, data.channels.data]
  )
  /* The page behind that row's "See all": what was watched to the end as well. */
  const fullHistory = useHistoryList(collection === 'history', recentHistory)
  const watched = useMemo(() => {
    const shown = historyWithoutAdult(fullHistory, adult, adultConfirmed)
    return recentEntries(shown.channels, data.channels.data ?? [], shown.titles)
  }, [fullHistory, adult, adultConfirmed, data.channels.data])
  const shownFavorites: Favorites = adultConfirmed
    ? favorites
    : { ...favorites, rows: favorites.rows.filter((row) => !isAdultFavorite(row, adult)) }

  /* One array for the Discover search and a platform's page, rebuilt only when the panel's lists change. */
  const catalogue = useMemo(
    () => [...(data.vod.data ?? []), ...(data.providerSeries.data ?? [])],
    [data.vod.data, data.providerSeries.data]
  )

  /* The TV's platforms (core platformShelves): one card per service, films and series together. */
  const shelves = useMemo(
    () => platformShelves(categorySizes(catalogue), data.watchProviders.data ?? [], data.channels.data ?? []),
    [catalogue, data.watchProviders.data, data.channels.data]
  )
  const platforms = useMemo(() => countShelfTitles(shelves, catalogue, data.groups), [shelves, catalogue, data.groups])

  /* The whole of the provider's films, only while their page is open. */
  const isFilmListOpen = collection === 'provider-vod'
  const filmList = useMemo(
    () => (isFilmListOpen ? onePerTitle(data.vod.data ?? [], data.groups) : []),
    [isFilmListOpen, data.vod.data, data.groups]
  )

  /* What a title page's related rows are matched against and filled from: the catalogue already loaded. */
  const relatedCatalogue: RelatedCatalogue = {
    index: data.providerIndex,
    pool: catalogue,
    groups: data.groups,
    facts: data.genreRails.facts
  }

  /**
   * Nothing plays straight from a card. A series opens its episode list and a
   * film its own page, so there is one way in wherever it was clicked from.
   */
  const openVod = (item: VodItem): void => {
    const open = (): void => {
      if (item.kind === 'series') go({ providerSeries: item, providerMovie: null, detailRef: null })
      else go({ providerMovie: item, providerSeries: null, detailRef: null })
    }
    if (item.adult) adultGate.request(open)
    else open()
  }

  /** What a reminder is about, while the subscription still has it. */
  const titleOf = ({ kind, id }: TitleReminder): VodItem | undefined =>
    (kind === 'series' ? data.allSeries.data : data.allVod.data)?.find((item) => item.id === id)
  const channelOf = ({ channelId }: Reminder): Channel | undefined => data.allChannels.data?.find((channel) => channel.id === channelId)
  const dueItem = dueTitle ? titleOf(dueTitle) : undefined
  const dueChannel = dueProgramme ? channelOf(dueProgramme) : undefined

  /* Every way into the player asks first for an adult entry; "Hayır" leaves the viewer where they were. */
  const playChannel = (channel: Channel): void => {
    if (channel.adult) adultGate.request(() => playback.playChannel(channel))
    else playback.playChannel(channel)
  }
  const playVod = (item: VodItem): void => {
    if (item.adult) adultGate.request(() => void playback.playVod(item))
    else void playback.playVod(item)
  }
  const playProgress = (item: Progress): void => {
    if (isAdultProgress(item, adult)) adultGate.request(() => playback.playProgress(item))
    else playback.playProgress(item)
  }

  const goSection = (next: Section): void => {
    setLiveGroup(null)
    setLiveChannel(null)
    /* Tapping Settings again closes it, or the page open inside it, rather than doing nothing. */
    if (next === 'settings' && section === 'settings' && stack.canGoBack) {
      back()
      return
    }
    /* Discover from the header starts at everything: the filters a "see all" row opened it with (series only,
       one genre) were that row's, not the page's. Back still returns to them. */
    const fresh = next === 'search' ? { filters: DEFAULT_FILTERS } : {}
    go({
      section: next,
      person: null,
      collection: null,
      detailRef: null,
      providerSeries: null,
      providerMovie: null,
      providerScope: null,
      settingsPage: null,
      ...fresh
    })
  }

  /** Live TV with its sport channels open, from the Sport page's row of them. */
  const openSportChannels = (): void => {
    goSection('live')
    setLiveGroup(SPORT_KEY)
  }

  /** Live TV standing on a channel, for its guide; nothing plays until it is pressed there. */
  const openLiveChannel = (channel: Channel): void => {
    const open = (): void => {
      goSection('live')
      setLiveChannel(channel.id)
    }
    if (channel.adult) adultGate.request(open)
    else open()
  }

  const recentActions: RecentActions = {
    onPlayProgress: playProgress,
    onPlayChannel: playChannel,
    onOpenChannel: openLiveChannel,
    onOpenVod: openVod,
    onForgetProgress: playback.forgetProgress,
    onMarkWatched: playback.markWatched,
    onForgetRecentChannel: playback.forgetRecentChannel
  }

  const reminderOpener = (reminder: AnyReminder): (() => void) | null => {
    if (isTitleReminder(reminder)) {
      const item = titleOf(reminder)
      return item ? () => openVod(item) : null
    }
    const channel = channelOf(reminder)
    return channel ? () => openLiveChannel(channel) : null
  }

  /** Someone's own page: portraits, biography and what they played in. */
  const openPerson = (next: { id: number; name: string }): void =>
    go({ person: next, collection: null, detailRef: null, providerSeries: null, providerMovie: null, providerScope: null })

  /** A platform's films and series on one page, from its card on Home or on the page of all of them. */
  const openPlatform = (name: string, categories: string[]): void =>
    go({
      section: 'series',
      person: null,
      collection: null,
      detailRef: null,
      providerSeries: null, providerMovie: null,
      providerScope: { name, categories }
    })

  /** Genre tiles and keyword chips both land on the search page with filters applied. */
  const openGenre = (genre: Genre): void =>
    go({
      section: 'search',
      person: null,
      collection: null,
      detailRef: null,
      providerSeries: null, providerMovie: null, providerScope: null,
      filters: { ...DEFAULT_FILTERS, kind: genre.kind, genreIds: [genre.id] }
    })

  /** Row headings route to the page that holds the full list. */
  const seeAll = (target: SeeAllTarget): void => {
    /* The lists the app already holds open over Home, which Back returns to where it was. */
    if (isHomeList(target)) {
      go({ collection: target })
      return
    }
    if (target === 'favorites' || target === 'live-matches') {
      go({
        section: target === 'favorites' ? 'favorites' : 'sports',
        person: null, collection: null, detailRef: null, providerSeries: null, providerMovie: null, providerScope: null
      })
      return
    }
    go({
      section: 'search',
      person: null,
      collection: null,
      detailRef: null,
      providerSeries: null, providerMovie: null, providerScope: null,
      filters: { ...DEFAULT_FILTERS, kind: target === 'popular-series' ? 'tv' : 'movie' }
    })
  }

  const playMatch = (match: Match): void => {
    const channel = data.allChannels.data?.find((c) => c.id === match.channelId)
    if (channel) playChannel(channel)
  }

  /*
   * Nothing works without a subscription, and until this session there was no
   * way to enter one outside a .env file. The setup screen stands in front of
   * the app when the panel details are missing, and Settings can call it back.
   */
  const configured = Boolean(appConfig.data?.xtream.host && appConfig.data.xtream.user)
  const needsSetup = !appConfig.loading && (!configured || setupOpen)

  if (needsSetup) {
    /* Inside the provider like everything else: returned before it, this screen
       fell back to the context default and stayed Turkish whatever the setting
       said — and it is the first screen a new install shows. */
    return (
      <LanguageProvider lang={lang}>
        <SetupPage
          initial={{
            host: appConfig.data?.xtream.host ?? '',
            user: appConfig.data?.xtream.user ?? '',
            output: appConfig.data?.xtream.output ?? 'hls'
          }}
          passwordOnly={passwordOnly}
          onSaved={() => {
            setSetupOpen(false)
            setPasswordOnly(false)
            setSetupNonce((n) => n + 1)
            /* The check that enabled Start has just fetched the new panel's catalogue; asking again is a second burst. */
            data.reload(false)
          }}
          onCancel={
            configured
              ? () => {
                  setSetupOpen(false)
                  setPasswordOnly(false)
                }
              : undefined
          }
        />
      </LanguageProvider>
    )
  }

  /*
   * The refused-password way back in: the password alone, from the notice or the player. After cut logins the
   * username may have changed too, so every field is offered.
   */
  const updateDetails = (): void => {
    playback.close()
    setPasswordOnly(line.state === 'badCredentials')
    setSetupOpen(true)
  }

  const refresh = (): void => {
    data.reload(true)
  }

  /*
   * "Tekrar dene" on the cut-logins notice: the login first (status() asks it and loads the lists behind it), then the
   * page reloads from what came back. A plain reload sent the channel list first; this sends nothing more, only in
   * that order, and nothing at all while the line is held.
   */
  const retryLine = (): void => {
    void window.elembi.iptv
      .status()
      .catch(() => null)
      .finally(() => data.reload(false))
  }

  /*
   * A favourite is listed only while the provider carries it: a TMDB title by
   * its number or its name in the catalogue, a provider entry by its id, which
   * another subscription does not share. Until the catalogue has loaded, everything
   * stays, so nothing blinks out and back.
   */
  const favoriteAvailable = (row: Favorite): boolean => {
    if (row.kind === 'live') return data.channels.data ? data.channels.data.some((channel) => channel.id === row.id) : true
    if (row.kind === 'vod') return data.vod.data ? data.vod.data.some((item) => item.id === row.id) : true
    if (row.kind === 'series') return data.providerSeries.data ? data.providerSeries.data.some((item) => item.id === row.id) : true
    if (data.providerIndex.size === 0) return true
    if (savedKeys(row, data.groups).some((key) => data.groups.ofKey(key).length > 0)) return true
    return data.providerIndex.find([row.title], null, row.kind === 'tmdb-tv' ? 'series' : 'vod') !== null
  }

  /* Two films for every series, the popular ones the provider carries. */
  const playableMovies = (data.movies.data ?? []).filter(data.isPlayable)
  const playableSeries = (data.series.data ?? []).filter(data.isPlayable)
  const paletteHints = [
    ...playableMovies.slice(0, PALETTE_HINT_MOVIES),
    ...playableSeries.slice(0, PALETTE_HINT_SERIES)
  ].map((item) => item.title)

  /*
   * "Çok konuşulanlar" on the Films and Series bento and the list it opens: this week's trending titles at the
   * provider (Search's popular searches read the same cached list), TMDB's popular ones where the week has too few.
   */
  const trendingAtProvider = data.trending.data ?? []
  const talked = {
    movie: talkedAbout(trendingAtProvider.filter((item) => item.kind === 'movie'), data.movies.data ?? []),
    tv: talkedAbout(trendingAtProvider.filter((item) => item.kind === 'tv'), data.series.data ?? [])
  }
  const talkedLoading = { movie: data.movies.loading || data.trending.loading, tv: data.series.loading || data.trending.loading }

  /* A bento tile's list: built from the lists the Films and Series pages already hold, so it asks nobody. */
  const bentoList = parseBentoCollection(collection)
  const listView = ((): ListView | null => {
    if (bentoList) {
      return bentoListView(
        bentoList.list,
        bentoList.kind,
        {
          talked,
          topRated: data.topRated,
          catalogue: { movie: data.vod.data ?? [], tv: data.providerSeries.data ?? [] },
          groups: data.groups
        },
        t
      )
    }
    if (isHomeList(collection)) {
      return homeListView(
        collection,
        {
          watched,
          isHistoryKept: watchHistory.isKept,
          platforms,
          vod: data.vod.data ?? [],
          series: data.providerSeries.data ?? [],
          groups: data.groups,
          people: data.people.data ?? []
        },
        t
      )
    }
    if (collection && !isBentoCollection(collection)) {
      if (collection === 'provider-vod') {
        return { kind: 'provider', title: t(COLLECTION_TITLES[collection]), meta: t('row.meta.titles', { n: filmList.length }), items: filmList }
      }
      return { kind: 'tmdb', title: t(COLLECTION_TITLES[collection]), meta: 'TMDB', items: collectionList.data ?? [] }
    }
    return null
  })()

  const listLoading = ((): boolean => {
    if (bentoList?.list === 'trending') return talkedLoading[bentoList.kind]
    if (bentoList?.list === 'best-rated' || bentoList?.list === 'latest') return bentoList.kind === 'movie' ? data.vod.loading : data.providerSeries.loading
    if (bentoList) return false
    if (collection === 'people') return data.people.loading
    if (collection === 'platforms' || collection === 'new-titles') return providerLoading
    if (collection === 'new-episodes') return data.providerSeries.loading
    if (collection === 'history') return data.channels.loading
    return collection === 'provider-vod' ? data.vod.loading : collectionList.loading
  })()

  const browser =
    !collection && !providerSeries && !providerMovie && (section === 'movies' || section === 'series')
      ? providerScope
        ? /* A platform's page holds its films and series together, as on the TV. */
          {
            title: providerScope.name,
            kind: 'both' as const,
            items: catalogue,
            state: { loading: data.vod.loading || data.providerSeries.loading, error: data.vod.error ?? data.providerSeries.error }
          }
        : /* Films and Series get the adult titles too, behind the question; their All grid leaves them out. */
        section === 'movies'
        ? { title: t('page.movies'), kind: 'vod' as const, items: data.allVod.data ?? [], state: data.allVod }
        : { title: t('page.series'), kind: 'series' as const, items: data.allSeries.data ?? [], state: data.allSeries }
      : null

  const answerAdult = (confirmed: boolean): void => {
    if (adultAsk) {
      setAdultAsk(null)
      if (confirmed) {
        saveAdultAnswer(true)
        adultAsk.onConfirmed()
      } else adultAsk.onDeclined?.()
      return
    }
    if (confirmed) return saveAdultAnswer(true)
    if (adultPlayer) return playback.close()
    if (stack.canGoBack) back()
    else goSection('home')
  }

  return (
    <LanguageProvider lang={lang}>
      <AdultGateContext.Provider value={adultGate}>
      <TitleGroupsContext.Provider value={data.groups}>
      <TitleRemindersContext.Provider value={titleReminders}>
      <div id="page" ref={pageRef} {...underPlayer} className="scroll-y relative flex-1">
        <AppHeader
          section={detailRef || providerSeries || providerMovie || person ? null : section}
          onSection={goSection}
          onSearch={() => goSection('find')}
          /* Discover too: only "See all" and the genres lead there, and the menu has no entry for it. */
          canGoBack={stack.canGoBack && !onTitlePage && Boolean(adultPage || person || collection || providerScope || section === 'search')}
          onBack={back}
        />

        {problem === 'page' ? (
          <PageProblem
            input={{ line, online, catalogueError: pageCatalogue?.error ?? null, reloadedAt }}
            actions={{ update: updateDetails, retryLine, refresh }}
          />
        ) : detailRef ? (
          <DetailPage
            title={detailRef}
            detail={detail}
            match={providerMatchState}
            versions={providerMatchState.kind === 'found' ? data.groups.copies(providerMatchState.item) : []}
            progress={playback.progress}
            favorites={favorites}
            isPlayable={data.isPlayable}
            catalogue={relatedCatalogue}
            onPlay={playVod}
            onPlayEpisodes={playback.playEpisodeList}
            onOpenItem={openDetail}
            onOpenVod={openVod}
            onPerson={openPerson}
            onManualSearch={(title) => {
              setPaletteQuery(title)
              setPaletteOpen(true)
            }}
            onHistoryChange={playback.reloadHistory}
            onBack={stack.canGoBack ? back : null}
          />
        ) : section === 'favorites' && !providerSeries && !providerMovie && !person ? (
          /* Opening a provider favourite fills providerMovie but leaves the
             section alone, and this branch used to swallow it. */
          <FavoritesPage
            favorites={shownFavorites}
            channels={data.channels.data ?? []}
            onOpen={openFavorite}
            onPlayChannel={playChannel}
            isAvailable={favoriteAvailable}
          />
        ) : isSettingsOpen ? (
          <SettingsPage
            page={settingsPage}
            onPage={(next) => go({ settingsPage: next })}
            onBack={back}
            config={appConfig.data}
            connection={{
              status: data.status.data,
              isConnecting: data.status.loading,
              line,
              isOnline: online,
              isRefreshing: data.status.loading || catalogueLoading,
              onRefresh: refresh,
              onRetry: retryLine,
              onUpdateDetails: updateDetails,
              onEditProvider: () => setSetupOpen(true),
              onNewGuide: data.reloadGuide
            }}
            onLanguage={(next) => {
              /*
               * TMDB follows the interface. Measured cost: of 180 popular
               * titles the provider matched 45 in Turkish and 33 in English —
               * films take the loss, because the catalogue lists them by their
               * Turkish release name. TMDB_LANG stays its own setting, so this
               * can be put back without giving up an English interface.
               */
              void window.elembi.app
                .setConfig({ UI_LANG: next, TMDB_LANG: next === 'en' ? 'en-US' : 'tr-TR' })
                /*
                 * A reload, not a state bump. Every rail, detail page and
                 * search result already holds what TMDB said in the old
                 * language, each behind its own deps; re-reading the config
                 * changed the labels and left all of that Turkish. The main
                 * process has already dropped its HTTP cache, so this comes
                 * back in the new language.
                 */
                .then(() => window.location.reload())
            }}
            onUpdateCheck={(on) => {
              /* Written through, then re-read, so the toast stops asking the
                 moment it is switched off rather than at the next launch. */
              window.elembi.app
                .setConfig({ UPDATE_CHECK: on ? '1' : '0' })
                .then(() => setSetupNonce((n) => n + 1))
                .catch((error: unknown) => console.warn('[settings] update check not kept:', error))
            }}
            watchHistory={watchHistory}
            reminders={{ reminders: storedReminders.waiting, openerOf: reminderOpener, onRemove: titleReminders.remove }}
            closePlayer={playback.close}
            /* A fresh start, as after a language change: every page still holds what the old subscription said. */
            onForgotten={() => window.location.reload()}
          />
        ) : adultPage ? (
          <main className="shell min-h-[60vh]" aria-hidden="true" />
        ) : providerSeries ? (
          <ProviderSeriesPage
            key={providerSeries.id}
            favorites={favorites}
            item={providerSeries}
            onPlayEpisodes={playback.playEpisodeList}
            progress={playback.progress}
            onOpenTmdb={openDetail}
            onOpenVod={openVod}
            onPerson={openPerson}
            isPlayable={data.isPlayable}
            catalogue={relatedCatalogue}
            onBack={stack.canGoBack ? back : null}
          />
        ) : providerMovie ? (
          <ProviderMoviePage
            key={providerMovie.id}
            favorites={favorites}
            item={providerMovie}
            progress={playback.progress}
            catalogue={data.vod.data ?? []}
            onPlay={playVod}
            onResolved={handoverToTmdb}
            onHistoryChange={playback.reloadHistory}
            onBack={stack.canGoBack ? back : null}
          />
        ) : person ? (
          <PersonPage key={person.id} person={person} isPlayable={data.isPlayable} onOpenTmdb={openDetail} />
        ) : section === 'live' && !collection ? (
          <LiveTvPage
            initialGroup={liveGroup}
            initialChannelId={liveChannel}
            channels={data.allChannels.data ?? []}
            favorites={shownFavorites}
            recentChannels={recentHistory.channels}
            loading={data.allChannels.loading}
            playback={playback}
            dock={previewDock}
            reminders={reminders}
            providerIndex={data.providerIndex}
            genres={data.genres.data ?? NO_GENRES}
            onWatch={playChannel}
            onOpenFilm={openVod}
          />
        ) : browser ? (
          <ProviderBrowser
            /* Another list starts with its own choices: a genre chosen among the films is not one of the series. */
            key={providerScope?.name ?? section}
            title={browser.title}
            kind={browser.kind}
            items={browser.items}
            genres={data.genres.data ?? NO_GENRES}
            loading={browser.state.loading}
            onPlayVod={openVod}
            categories={providerScope?.categories}
            bento={
              providerScope
                ? undefined
                : {
                    talked: section === 'movies' ? talked.movie : talked.tv,
                    topTen: { items: weeklyTop(trendingAtProvider, section === 'movies' ? 'movie' : 'tv'), loading: data.trending.loading },
                    topRated: section === 'movies' ? data.topRated.movie : data.topRated.tv,
                    progress: playback.progress,
                    loading: section === 'movies' ? talkedLoading.movie : talkedLoading.tv,
                    /* Play on the newest title: a film plays, a series opens its page (Bento.kt). */
                    onPlay: (item) => (item.kind === 'series' ? openVod(item) : playVod(item)),
                    onOpenTmdb: openDetail,
                    onOpenList: (list) => go({ collection: bentoCollection(list, section === 'movies' ? 'movie' : 'tv') })
                  }
            }
          />
        ) : section === 'find' && !collection ? (
          <FindPage
            onClose={() => (stack.canGoBack ? back() : goSection('home'))}
            channels={data.channels.data ?? []}
            vod={data.vod.data ?? []}
            series={data.providerSeries.data ?? []}
            trending={data.trending.data ?? []}
            genres={data.genres.data ?? NO_GENRES}
            people={data.people.data ?? []}
            providerIndex={data.providerIndex}
            recentSearches={recentSearches}
            onPlayChannel={playChannel}
            onOpenVod={openVod}
            onOpenTmdb={openDetail}
            onOpenGenre={openGenre}
            onOpenPerson={openPerson}
            onSeeAll={(query) =>
              go({ section: 'search', person: null, collection: null, detailRef: null, providerSeries: null, providerMovie: null, providerScope: null, filters: { ...DEFAULT_FILTERS, query } })
            }
          />
        ) : section === 'search' && !collection ? (
          <SearchPage
            filters={filters}
            genres={data.genres.data ?? NO_GENRES}
            isPlayable={data.isPlayable}
            providerIndex={data.providerIndex}
            catalogue={catalogue}
            onOpenVod={openVod}
            onChange={(patch) => stack.replace({ filters: { ...filters, ...patch } })}
            onReset={() => stack.replace({ filters: { ...DEFAULT_FILTERS, kind: filters.kind } })}
            onOpenItem={openDetail}
            onOpenPerson={openPerson}
            onRemember={recentSearches.remember}
          />
        ) : listView ? (
          <ListPage
            /* Another list is another page: how far this one was drawn is not the next one's. */
            key={collection}
            view={listView}
            loading={listLoading}
            isPlayable={data.isPlayable}
            genres={data.genres.data ?? NO_GENRES}
            favorites={favorites}
            onOpenTmdb={openDetail}
            onOpenVod={openVod}
            onOpenPlatform={openPlatform}
            onOpenPerson={openPerson}
            vod={data.vod.data ?? []}
            series={data.providerSeries.data ?? []}
            recentActions={recentActions}
            onClearHistory={watchHistory.clear}
          />
        ) : section === 'sports' && !collection ? (
          <SportsPage
            matches={data.matches.data ?? []}
            channels={data.channels.data ?? []}
            /* Only the first load shows the placeholder; the five-minute refresh updates the games in place. */
            loading={data.matches.loading && !data.matches.data}
            hasFailed={data.matches.error !== null && !data.matches.data}
            reminders={reminders}
            teamBadges={data.teamBadges}
            credits={data.matchCredits.data ?? []}
            onPlayMatch={playMatch}
            onPlayChannel={playChannel}
            onSeeChannels={openSportChannels}
            onRetry={data.reloadMatches}
          />
        ) : (
          <Home
            onOpenFavorite={openFavorite}
            favorites={shownFavorites}
            data={data}
            recent={recent}
            recentActions={recentActions}
            platforms={platforms}
            onOpenTmdb={openDetail}
            heroPaused={heroPaused}
            offline={!online}
            heroSlide={heroSlide}
            onHeroSlide={setHeroSlide}
            heroStopped={heroStopped}
            onHeroStopped={setHeroStopped}
            onPlayHero={(item) => {
              /* A slide taken from the provider's own list plays that entry. */
              if (item.vod) return playVod(item.vod)
              /* The hero only carries titles the provider has; one it no longer finds opens its page. */
              const found = data.providerIndex.find(
                [item.title, item.originalTitle],
                item.year ? Number(item.year) : null,
                item.kind === 'tv' ? 'series' : 'vod'
              )
              if (!found) openDetail(item)
              else if (found.kind === 'series') openVod(found)
              else playVod(found)
            }}
            onPlayMatch={playMatch}
            onPlayVod={openVod}
            onOpenGenre={openGenre}
            onSeeAll={seeAll}
            onOpenPerson={openPerson}
            onOpenPlatform={openPlatform}
          />
        )}
      </div>
      <PageScrollbar page={pageRef} />

      {/* Wherever the viewer is, unless the page already says it: its own big notice (or it is about to), or Settings'
          first card, which has the same way out. */}
      {problem === 'notice' && !playback.target && !isSettingsHome ? (
        <LineNotice
          health={line}
          offline={!online}
          onUpdateDetails={updateDetails}
          onRetry={retryLine}
        />
      ) : null}

      {playback.target && !adultPlayer ? (
        <Player
          target={playback.target}
          line={line}
          onUpdateDetails={updateDetails}
          mode={playback.mode}
          dock={previewDock}
          next={playback.next ? { title: playback.next.title, sub: playback.next.sub, image: playback.next.still ?? playback.next.image } : null}
          browser={playback.browser}
          progress={playback.progress}
          onMode={playback.setMode}
          onLeaveFull={leaveFull}
          onPreviewCounted={playback.countPreview}
          onClose={playback.close}
          onNext={playback.advance}
          onSeason={playback.browseSeason}
          onPickEpisode={playback.playFromBrowser}
          onProgress={playback.saveProgress}
        />
      ) : null}

      <ToastStack raised={playback.target !== null && playback.mode !== 'preview'}>
        {online && line.state === 'ok' && !line.hint && problem !== 'page' && problem !== 'pending' && section === 'home' && !detailRef && !providerSeries && !providerMovie && !collection ? (
          <ProviderToast
            status={data.status.data}
            loading={data.channels.loading || data.vod.loading || data.providerSeries.loading}
            error={data.channels.error ?? data.vod.error ?? data.providerSeries.error}
            counts={{
              channels: data.allChannels.data?.length ?? 0,
              movies: data.allVod.data?.length ?? 0,
              series: data.allSeries.data?.length ?? 0
            }}
            onRetry={refresh}
            onOpenSettings={() => goSection('settings')}
          />
        ) : null}

        {/* Hidden while something is playing: a release is never urgent enough
            to sit over a video. */}
        {update && !playback.target ? <UpdateToast update={update} onDismiss={dismissUpdate} onInstall={installUpdate} /> : null}

        {dueProgramme ? (
          <ReminderToast
            reminder={dueProgramme}
            onPlay={
              dueChannel
                ? () => {
                    playChannel(dueChannel)
                    storedReminders.dismiss()
                  }
                : undefined
            }
            onDismiss={storedReminders.dismiss}
          />
        ) : null}
        {dueTitle ? (
          <TitleReminderToast
            reminder={dueTitle}
            onOpen={
              dueItem
                ? () => {
                    /* Its page would open behind the full player. */
                    if (playback.target && playback.mode === 'full') playback.setMode('mini')
                    openVod(dueItem)
                    storedReminders.dismiss()
                  }
                : undefined
            }
            onDismiss={storedReminders.dismiss}
          />
        ) : null}
      </ToastStack>

      <SearchPalette
        open={paletteOpen}
        initialQuery={paletteQuery}
        hints={paletteHints}
        recentSearches={recentSearches}
        onClose={() => setPaletteOpen(false)}
        channels={data.channels.data ?? []}
        vod={data.vod.data ?? []}
        providerIndex={data.providerIndex}
        series={data.providerSeries.data ?? []}
        genres={data.genres.data ?? NO_GENRES}
        onPlayChannel={playChannel}
        onPlayVod={openVod}
        onOpenPerson={openPerson}
        onSeeAll={(query) =>
          go({ section: 'search', person: null, collection: null, detailRef: null, providerSeries: null, providerMovie: null, providerScope: null, filters: { ...DEFAULT_FILTERS, query } })
        }
      />

      {playback.error ? (
        <div role="alert" className="fixed bottom-6 left-1/2 z-95 w-[min(440px,calc(100vw-40px))] -translate-x-1/2">
          <NoticeCard
            layout="stacked"
            icon="alert"
            title={t('player.errorTitle')}
            message={playback.error}
            actions={[{ label: t('common.dismiss'), onClick: playback.clearError }]}
          />
        </div>
      ) : null}

      {askedTitle ? (
        <TitleReminderDialog
          title={askedTitle.target.title}
          keptAt={askedTitle.kept?.at ?? null}
          onSave={titleReminders.save}
          onRemove={() => askedTitle.kept && titleReminders.remove(askedTitle.kept)}
          onCancel={() => setAskedTitle(null)}
        />
      ) : null}

      {adultAsk || adultPage || adultPlayer ? (
        <AdultConsentModal onConfirm={() => answerAdult(true)} onDecline={() => answerAdult(false)} />
      ) : null}

      {playback.lineFull ? (
        <LineFullModal
          others={playback.lineFull.others}
          max={playback.lineFull.max}
          onTryAnyway={playback.tryAnyway}
          onDismiss={playback.dismissLineFull}
        />
      ) : null}
      </TitleRemindersContext.Provider>
      </TitleGroupsContext.Provider>
      </AdultGateContext.Provider>
    </LanguageProvider>
  )
}
