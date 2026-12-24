import { app, BrowserWindow, clipboard, ipcMain, Menu, screen, session, shell } from 'electron'
import { join } from 'node:path'
import { config, keepsWatchHistory, patchConfig } from './config'
import { forgetEverything } from './forget'
import { clearCache } from './http'
import { store } from './store'
import { isWatchedMark } from '../shared/watched'
import { tmdb } from './tmdb'
import { openLocalSubtitle } from './subtitles'
import { keptBadges, teamBadges } from './teams'
import { available as ffmpegAvailable, probe, startHls, stopHls } from './transcode'
import { catalogueFacts, offerCatalogue, onCatalogueFacts, posters, titleFacts, wantBudgets } from './artwork'
import { captureShots } from './devshots'
import { devProfilePath, migrateUserData } from './migrate'
import { holdAccount, onSecondCopy } from './instanceLock'
import { resolveProviderLink } from './resolve'
import { isProviderUrl } from './ratelimit'
import { PANEL_USER_AGENT } from './userAgent'
import { isAnyReminder } from '../shared/reminders'
import { isSearchHistoryEntry } from '../shared/searchHistory'
import type { XtreamCredentials } from '../shared/xtreamUrl'
import { heldBackError, lineHealth, mayAskSavedPanel, onLineHealth } from './line'
import { lineUsage, noteOwnStream } from './lineAccount'
import { controlCast, findDevices, onCastStatus, readCastRequest, seekCast, startCast, stopCast } from './cast/session'
import { stopCastStream } from './cast/stream'
import { liveUrl, seriesUrl, vodUrl, xtream } from './xtream'
import type {
  AppConfig,
  ArtworkRequest,
  DiscoverFilters,
  FavoritesChange,
  FranchiseQuery,
  MediaKind,
  SubtitleSync,
  SubtitleTrackInfo
} from '../shared/types'
import { t, uiLang } from './i18n'
import { checkForUpdate, installUpdate, isUpdateAnswerFresh } from './update'

const isDev = !app.isPackaged

function createWindow(): BrowserWindow {
  const win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1100,
    minHeight: 700,
    show: false,
    /*
     * The system frame, with the controls and behaviours every desktop already
     * knows. The app drew its own for a while, which cost it the parts of the
     * window manager that only a framed window gets: a transparent frameless
     * window is excluded from system maximisation on Windows, so the player's
     * full screen stopped at the taskbar.
     *
     * macOS keeps its title bar hidden, which is a different thing: the traffic
     * lights stay, the window is still a normal framed window as far as the
     * system is concerned — full screen included — and the page runs up behind
     * them, so the header's blur reaches the top edge the way it used to.
     */
    ...(process.platform === 'darwin'
      ? { titleBarStyle: 'hiddenInset' as const, trafficLightPosition: { x: 19, y: 23 } }
      : {}),
    backgroundColor: '#08080c',
    webPreferences: {
      preload: join(import.meta.dirname, '../preload/index.mjs'),
      sandbox: false,
      /* A throttled window stops repainting, and capturePage then returns the
         last frame it drew — which made every screenshot identical. */
      backgroundThrottling: process.env.ELEMBI_SHOTS !== '1',
      contextIsolation: true,
      nodeIntegration: false,
      /* Closed in a packaged build, so the default menu's shortcut cannot open
         them either. */
      devTools: isDev
    }
  })

  win.once('ready-to-show', () => win.show())
  win.webContents.on('context-menu', (_event, params) => {
    const template: Electron.MenuItemConstructorOptions[] = []
    if (params.selectionText) template.push({ label: t('menu.copy'), role: 'copy' })
    if (params.isEditable) template.push({ label: t('menu.paste'), role: 'paste' })
    /* The developer entries are for development only; a viewer has no use for
       them, and a store reviewer reads them as an unfinished app. */
    if (isDev) {
      if (template.length > 0) template.push({ type: 'separator' })
      template.push(
        { label: t('menu.reload'), click: () => win.webContents.reload() },
        { label: t('menu.inspect'), click: () => win.webContents.inspectElement(params.x, params.y) },
        { label: t('menu.devtools'), click: () => win.webContents.toggleDevTools() }
      )
    }
    if (template.length === 0) return
    Menu.buildFromTemplate(template).popup({ window: win })
  })

  /* Screenshots for the README; inert unless the environment asks for them. */
  if (process.env.ELEMBI_SHOTS === '1') {
    win.webContents.once('did-finish-load', () => void captureShots(win))
  }

  /**
   * A plain link navigates the renderer itself, which leaves the app stranded on
   * a web page with no way back. Anything that is not the app's own document is
   * handed to the system browser instead.
   */
  win.webContents.on('will-navigate', (event, url) => {
    const rendererUrl = process.env.ELECTRON_RENDERER_URL
    if (url.startsWith('file://')) return
    if (rendererUrl && url.startsWith(rendererUrl)) return
    event.preventDefault()
    void shell.openExternal(url)
  })

  win.webContents.setWindowOpenHandler(({ url }) => {
    void shell.openExternal(url)
    return { action: 'deny' }
  })

  if (isDev && process.env.ELECTRON_RENDERER_URL) {
    void win.loadURL(process.env.ELECTRON_RENDERER_URL)
  } else {
    void win.loadFile(join(import.meta.dirname, '../renderer/index.html'))
  }
  return win
}

/** One handler per channel; failures travel to the renderer as a message instead of throwing. */
function registerIpc(): void {
  const on = <A extends unknown[], R>(ch: string, fn: (...args: A) => Promise<R> | R): void => {
    ipcMain.handle(ch, async (_e, ...args) => {
      try {
        return { ok: true, data: await fn(...(args as A)) }
      } catch (e) {
        return { ok: false, error: e instanceof Error ? e.message : String(e) }
      }
    })
  }

  /*
   * Window controls need the window the request came from, which the helper
   * above deliberately drops. There is one window, but resolving it from the
   * sender keeps that from being load-bearing.
   */
  const onWindow = (ch: string, fn: (win: BrowserWindow) => unknown): void => {
    ipcMain.handle(ch, async (e) => {
      try {
        const win = BrowserWindow.fromWebContents(e.sender)
        if (!win) throw new Error(t('err.noWindow'))
        return { ok: true, data: await fn(win) }
      } catch (err) {
        return { ok: false, error: err instanceof Error ? err.message : String(err) }
      }
    })
  }

  /*
   * Full screen for the player. Minimise, maximise and close are the system
   * frame's now, so this is all the window surface the renderer still needs.
   */
  /*
   * Where the window was before it covered the screen. Set only when full
   * screen was entered by hand, which is also how that state is recognised.
   */
  let restoreTo: Electron.Rectangle | null = null

  const coverDisplay = (win: BrowserWindow): void => {
    restoreTo = win.getBounds()
    /* Above the taskbar, which an ordinary top-level window does not cover. */
    win.setAlwaysOnTop(true, 'screen-saver')
    win.setBounds(screen.getDisplayMatching(restoreTo).bounds)
  }

  const uncoverDisplay = (win: BrowserWindow): void => {
    win.setAlwaysOnTop(false)
    if (restoreTo) win.setBounds(restoreTo)
    restoreTo = null
  }

  const isCovering = (win: BrowserWindow): boolean => {
    const bounds = win.getBounds()
    const display = screen.getDisplayMatching(bounds).bounds
    return bounds.width >= display.width && bounds.height >= display.height
  }

  const enterFullscreen = async (win: BrowserWindow): Promise<boolean> => {
    win.setFullScreen(true)
    /* macOS animates into a Space of its own, so the state it reports during
       the transition means nothing; the call itself is reliable on a framed
       window. */
    if (process.platform === 'darwin') return true
    /* Asked for, then checked. The native call not taking is what left the
       player's full screen stopping at the taskbar on Windows, back when this
       window was transparent and frameless — Electron excludes those from
       system maximisation. The frame should have settled that, but covering
       the display by hand is kept as the floor under it. */
    await new Promise((resolve) => setTimeout(resolve, 120))
    if (!isCovering(win)) {
      win.setFullScreen(false)
      coverDisplay(win)
    }
    return true
  }

  const leaveFullscreen = (win: BrowserWindow): boolean => {
    if (restoreTo) uncoverDisplay(win)
    else win.setFullScreen(false)
    return false
  }

  const inFullscreen = (win: BrowserWindow): boolean =>
    win.isFullScreen() || restoreTo !== null

  onWindow('win:toggleFullscreen', async (win) =>
    inFullscreen(win) ? leaveFullscreen(win) : enterFullscreen(win)
  )
  onWindow('win:setFullscreen', (win) => leaveFullscreen(win))
  onWindow('win:isFullscreen', (win) => inFullscreen(win))

  /* TMDB */
  on('tmdb:trending', () => tmdb.trending())
  on('tmdb:popularMovies', (page?: number) => tmdb.popularMovies(page))
  on('tmdb:popularTv', (page?: number) => tmdb.popularTv(page))
  on('tmdb:topRated', (kind: MediaKind) => tmdb.topRated(kind))
  on('tmdb:nowPlaying', () => tmdb.nowPlaying())
  on('tmdb:airingToday', () => tmdb.airingToday())
  on('tmdb:byGenre', (kind: MediaKind, id: number) => tmdb.byGenre(kind, id))
  on('tmdb:genres', () => tmdb.genres())
  on('tmdb:collection', (id: number) => tmdb.collection(id))
  on('tmdb:directorFilms', (personId: number) => tmdb.directorFilms(personId))
  on('tmdb:franchise', (kind: MediaKind, query: FranchiseQuery) => {
    if (typeof query !== 'object' || query === null) throw new Error('Invalid franchise query')
    return tmdb.franchise(kind, query)
  })
  on('tmdb:creatorSeries', (personId: number) => tmdb.creatorSeries(personId))
  on('tmdb:trendingPeople', () => tmdb.trendingPeople())
  on('tmdb:watchProviders', () => tmdb.watchProviders())
  on('tmdb:search', (q: string, language?: string) => tmdb.search(q, language))
  on('tmdb:searchTitles', (q: string) => tmdb.searchTitles(q))
  on('tmdb:searchPeople', (q: string) => tmdb.searchPeople(q))
  on('tmdb:detail', (kind: MediaKind, id: number) => tmdb.detail(kind, id))
  on('tmdb:full', (kind: MediaKind, id: number) => tmdb.full(kind, id))
  on('tmdb:searchRich', (q: string) => tmdb.searchRich(q))
  on('tmdb:person', (id: number) => tmdb.person(id))
  on('tmdb:discover', (filters: DiscoverFilters) => tmdb.discover(filters))
  on('tmdb:season', (tvId: number, seasonNumber: number) => tmdb.season(tvId, seasonNumber))

  /* provider */
  on('iptv:status', () => xtream.status())
  on('iptv:health', () => lineHealth())
  /* A stream that would not open: one account check tells a refused password and a block from a bad stream. */
  on('iptv:checkLine', () => xtream.checkLine(true))
  /* The line's usage from the account answer already kept; these never ask the panel. */
  on('iptv:lineUsage', (moment: unknown) => lineUsage(moment === 'afterFailure' ? 'afterFailure' : 'beforePlay'))
  on('iptv:ownStream', (open: unknown) => {
    noteOwnStream(open === true)
    return true
  })
  on('iptv:connect', (account: XtreamCredentials) => xtream.connect(account))
  on('iptv:channels', () => xtream.channels())
  on('iptv:nowNext', (id: number) => xtream.nowNext(id))
  on('iptv:epg', (id: number, limit?: number) => xtream.epg(id, limit))
  on('iptv:guide', (id: number, limit?: number) => xtream.epg(id, limit, false))
  on('iptv:matches', () => xtream.matches())
  on('iptv:matchCredits', () => xtream.matchCredits())
  on('iptv:guideStatus', (settled: unknown) => xtream.guideStatus(settled === true))
  on('iptv:refreshGuide', () => xtream.refreshGuide())
  /* The lists the pages ask for anyway also go to the genre filler, which asks TMDB and never the panel. */
  on('iptv:vod', async () => offerCatalogue('vod', await xtream.vod()))
  on('iptv:series', async () => offerCatalogue('series', await xtream.series()))
  on('iptv:seriesInfo', (id: number) => xtream.seriesInfo(id))
  /* A stream carries the same password: while the line is held, it is not handed out to be refused again. */
  const streamUrl = (url: () => string): string => {
    if (!mayAskSavedPanel()) throw heldBackError()
    return url()
  }
  on('iptv:liveUrl', (id: number) => streamUrl(() => liveUrl(id)))
  on('iptv:vodUrl', (id: number, ext?: string) => streamUrl(() => vodUrl(id, ext)))
  on('iptv:seriesUrl', (id: number, ext?: string) => streamUrl(() => seriesUrl(id, ext)))

  /* local remux: audio tracks and unsupported codecs */
  on('media:available', () => ffmpegAvailable())
  on('media:probe', (url: string) => probe(url))
  on('media:startHls', (src: string, audioOrder: number, start: number, subtitle: SubtitleTrackInfo | null = null) =>
    startHls(src, audioOrder, start, subtitle)
  )
  on('media:stop', () => {
    stopHls()
    return true
  })

  /* cast to a TV: the computer keeps the stream and serves it on the local network */
  on('cast:devices', () => findDevices())
  /* Only on macOS: the page where Local Network access is given, for when a search was refused. */
  on('cast:openNetworkSettings', async () => {
    if (process.platform !== 'darwin') return false
    await shell.openExternal('x-apple.systempreferences:com.apple.preference.security?Privacy_LocalNetwork')
    return true
  })
  on('cast:start', (value: unknown) => {
    const request = readCastRequest(value)
    if (!request) throw new Error('Invalid cast request')
    return startCast(request)
  })
  on('cast:control', (action: unknown) => {
    if (action !== 'play' && action !== 'pause') throw new Error('Invalid cast action')
    return controlCast(action)
  })
  on('cast:seek', (seconds: unknown) => {
    if (typeof seconds !== 'number' || !Number.isFinite(seconds)) throw new Error('Invalid position')
    return seekCast(seconds)
  })
  on('cast:stop', () => stopCast())

  /* artwork */
  on('art:posters', (requests: ArtworkRequest[]) => posters(requests))
  on('art:facts', (requests: ArtworkRequest[]) => titleFacts(requests))
  on('art:catalogue', () => catalogueFacts())
  on('art:wantBudgets', () => {
    wantBudgets()
    return true
  })

  /* team badges */
  on('teams:keptBadges', (names: string[]) => keptBadges(names))
  on('teams:badges', (names: string[]) => teamBadges(names))

  /* subtitles */
  on('subs:openLocal', () => openLocalSubtitle())
  on('subs:sync', (key: string) => store.subtitleSync(key))
  on('subs:saveSync', ({ key, sync }: { key: string; sync: SubtitleSync }) => {
    store.saveSubtitleSync(key, sync)
    return true
  })

  /* local state */
  on('store:progress', () => store.progress())
  on('store:finished', () => store.finished())
  on('store:finishedTitles', () => store.finishedTitles())
  on('store:saveProgress', (p: Parameters<typeof store.saveProgress>[0]) => store.saveProgress(p))
  on('store:forgetProgress', (key: unknown) => {
    if (typeof key !== 'string') throw new Error('Invalid progress key')
    return store.forgetProgress(key)
  })
  on('store:markWatched', (key: unknown) => {
    if (typeof key !== 'string') throw new Error('Invalid progress key')
    return store.markWatched(key)
  })
  on('store:markUnplayedWatched', (mark: unknown) => {
    if (!isWatchedMark(mark)) throw new Error('Invalid watched mark')
    return store.markWatched(mark.key, mark)
  })
  on('store:unmarkWatched', (key: unknown) => {
    if (typeof key !== 'string') throw new Error('Invalid progress key')
    return store.unmarkWatched(key)
  })
  on('store:recentChannels', () => store.recentChannels())
  on('store:forgetRecentChannel', (id: unknown) => {
    if (!Number.isInteger(id)) throw new Error('Invalid channel id')
    return store.forgetRecentChannel(id as number)
  })
  on('store:saveRecentChannel', (id: unknown) => {
    if (!Number.isInteger(id)) throw new Error('Invalid channel id')
    return store.saveRecentChannel(id as number)
  })
  on('store:history', () => store.history())
  on('store:clearHistory', () => {
    store.clearHistory()
    return true
  })
  on('store:favorites', () => store.favorites())
  on('store:changeFavorites', (change: FavoritesChange) => store.changeFavorites(change))
  on('store:reminders', () => store.reminders())
  on('store:changeReminders', (change: unknown) => {
    const { remove, add } = (change ?? {}) as { remove?: unknown; add?: unknown }
    if (!Array.isArray(remove) || !remove.every((key) => typeof key === 'string')) throw new Error('Invalid reminder keys')
    if (!Array.isArray(add) || !add.every(isAnyReminder)) throw new Error('Invalid reminders')
    return store.changeReminders({ remove, add })
  })
  on('store:searches', () => store.searches())
  on('store:changeSearches', (change: unknown) => {
    const { remove, add } = (change ?? {}) as { remove?: unknown; add?: unknown }
    if (!Array.isArray(remove) || !remove.every((query) => typeof query === 'string')) throw new Error('Invalid searches')
    if (!Array.isArray(add) || !add.every(isSearchHistoryEntry)) throw new Error('Invalid searches')
    return store.changeSearches({ remove, add })
  })

  /* settings */
  on('provider:resolve', (link: string) => resolveProviderLink(link))

  on('app:config', (): AppConfig => {
    const c = config()
    return {
      xtream: { host: c.XTREAM_HOST, user: c.XTREAM_USER, pass: c.XTREAM_PASS ? '•'.repeat(8) : '', output: c.XTREAM_OUTPUT },
      tmdb: { lang: c.TMDB_LANG, region: c.TMDB_REGION },
      /* Resolved here so the renderer never has to know what the system said. */
      language: uiLang(),
      updateCheck: config().UPDATE_CHECK !== '0',
      favorites: store.favorites(),
      version: app.getVersion(),
      dataDir: app.getPath('userData'),
      platform: process.platform,
      store: process.mas ? 'mas' : process.windowsStore ? 'msstore' : null,
      adultConfirmed: c.ADULT_CONFIRMED === '1',
      watchHistory: keepsWatchHistory()
    }
  })
  /*
   * Its own call, not app:setConfig: that one drops the caches and expires the catalogue, and answering the
   * over-18 question must not send the panel a single request.
   */
  on('app:setAdultConfirmed', (confirmed: unknown) => {
    patchConfig({ ADULT_CONFIRMED: confirmed === true ? '1' : '' })
    return confirmed === true
  })
  /* As above: keeping a history or not is no reason to ask the panel for anything. */
  on('app:setWatchHistory', (kept: unknown) => {
    patchConfig({ WATCH_HISTORY: kept === false ? '0' : '1' })
    return keepsWatchHistory()
  })
  on('app:setConfig', (patch: Record<string, string>) => {
    patchConfig(patch)
    clearCache()
    xtream.resetGuideCache()
    return true
  })
  on('app:update', () => checkForUpdate())
  on('app:updateChecked', () => isUpdateAnswerFresh())
  on('app:installUpdate', () => installUpdate())
  /* Resolves to an error message, empty on success, as shell.openPath does. */
  on('app:openDataDir', () => shell.openPath(app.getPath('userData')))
  on('app:copyText', (text: unknown) => {
    if (typeof text !== 'string' || text.length > 2000) return false
    clipboard.writeText(text)
    return true
  })
  on('app:forgetEverything', () => forgetEverything())
  on('app:refresh', () => {
    clearCache()
    xtream.resetGuideCache()
    return true
  })
}

/** The address YouTube is told the trailer is embedded on. */
const EMBED_REFERRER = 'https://elembi.com/'

const YOUTUBE_EMBED = /^https:\/\/www\.youtube(-nocookie)?\.com\/embed\//

/**
 * Hosts a panel URL was redirected to (a stream's load balancer): the panel's
 * own requests, so they carry the app's name as well.
 */
const redirectedPanelHosts = new Set<string>()

function hostOf(url: string): string | null {
  try {
    return new URL(url).host
  } catch {
    return null
  }
}

function isPanelRequest(url: string): boolean {
  if (isProviderUrl(url)) return true
  const host = hostOf(url)
  return host !== null && redirectedPanelHosts.has(host)
}

/**
 * Headers the window's own requests need. Electron keeps one listener per
 * event, so both rules live here.
 *
 * YouTube refuses to play an embed whose request names no page ("error 153"),
 * and a packaged build loads its page from a file, which sends none. The
 * player is told it sits on the app's site instead.
 *
 * Streams and panel-hosted artwork are read by the window, which would name
 * itself as a browser; the panel is told the same app name as every other
 * request to it (userAgent.ts).
 */
function setRequestHeaders(): void {
  const { webRequest } = session.defaultSession
  webRequest.onBeforeSendHeaders((details, callback) => {
    if (YOUTUBE_EMBED.test(details.url)) {
      callback({ requestHeaders: { ...details.requestHeaders, Referer: EMBED_REFERRER } })
      return
    }
    if (isPanelRequest(details.url)) {
      callback({ requestHeaders: { ...details.requestHeaders, 'User-Agent': PANEL_USER_AGENT } })
      return
    }
    callback({ requestHeaders: details.requestHeaders })
  })
  webRequest.onBeforeRedirect((details) => {
    if (!isPanelRequest(details.url)) return
    const host = hostOf(details.redirectURL)
    if (host) redirectedPanelHosts.add(host)
  })
}

/*
 * A development build keeps its own profile, so `npm run dev` never shares the installed app's catalogue, line
 * state and saved password. ELEMBI_SHARED_PROFILE=1 (or an explicit --user-data-dir) says otherwise. Set before
 * the lock below, which lives in the profile folder.
 */
const devProfile = devProfilePath({
  packaged: app.isPackaged,
  explicitDir: app.commandLine.hasSwitch('user-data-dir'),
  shared: process.env.ELEMBI_SHARED_PROFILE === '1',
  appData: app.getPath('appData'),
  name: app.getName()
})
if (devProfile) app.setPath('userData', devProfile)

function bringWindowForward(): void {
  const [existing] = BrowserWindow.getAllWindows()
  if (!existing) return
  if (existing.isMinimized()) existing.restore()
  existing.focus()
}

/** A single instance only: the provider allows one simultaneous connection. */
if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  app.on('second-instance', bringWindowForward)
  onSecondCopy(bringWindowForward)

  app.whenReady().then(async () => {
    /* Before anything reads config: the folder may have just been renamed. */
    migrateUserData()
    /* The profile lock above covers one profile; this one covers every copy on this computer using the same panel. */
    const { XTREAM_HOST, XTREAM_USER } = config()
    if (!(await holdAccount(XTREAM_HOST, XTREAM_USER))) {
      process.stderr.write('Elembi is already running for this provider; bringing that window forward.\n')
      app.quit()
      return
    }
    registerIpc()
    setRequestHeaders()
    onLineHealth((health) => {
      for (const win of BrowserWindow.getAllWindows()) win.webContents.send('line:health', health)
    })
    onCatalogueFacts((update) => {
      for (const win of BrowserWindow.getAllWindows()) win.webContents.send('art:changed', update)
    })
    onCastStatus((status) => {
      for (const win of BrowserWindow.getAllWindows()) win.webContents.send('cast:status', status)
    })
    /* Coming back to the app is when a changed password or a lapsed block matters; at most every ten minutes. */
    app.on('browser-window-focus', () => void xtream.checkLine())
    /* Windows and Linux would otherwise put Electron's stock File/Edit/View
       bar, developer tools included, on top of the window. macOS keeps its
       menu: that is where Quit, Hide and the edit shortcuts live there. */
    if (process.platform !== 'darwin') Menu.setApplicationMenu(null)
    createWindow()
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow()
    })
  })
}

/* ffmpeg and its temp directory must not outlive the app, and a TV is let go rather than left waiting. */
app.on('will-quit', () => {
  stopHls()
  /* The stream goes at once; telling the TV may not finish before the process does. */
  stopCastStream()
  void stopCast()
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
