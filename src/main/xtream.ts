import { preferBroadcasts, withReplayTiers } from './broadcastOrder'
import { config, patchConfig, savedAccount } from './config'
import { audioVariant, cleanChannelName, cleanGroupName, cleanTitle, countryFromGroup, countryFromName, fillCountries } from './fixtures'
import { feedReadAt, feedReadAts, fixtureReadAt, joinCredits, parseFeedCredits, parseFeedFixtures, settleStaleFixtures, sportsFeedUrls, type FeedFixture } from './fixtureFeed'
import { MATCH_WINDOW_BACK_MS, readGuide } from './guideMatches'
import { trustedGuides, withChannelCopies } from './channelGuides'
import { eventChannelMatches, withEventMatches } from './eventChannels'
import { checkGuideMatches, matchFixtures, readGuideTexts } from './matchFixtures'
import { markReruns, mergeSameGames, withCompetitions } from './sportDay'
import {
  besideOfficial,
  channelCountry,
  joinSchedules,
  officialGuide,
  officialMatches,
  parseFeedSchedule,
  type ScheduleEntry
} from './officialSchedule'
import type { GuideStatus } from '../shared/guideStatus'
import { isAdultCategory, isAdultChannelName, isAdultFlag } from '../shared/adultContent'
import { withAdultMarks } from './adultMarks'
import { catalog, catalogIsStale, catalogSavedAt, catalogTakenAt, expireCatalog, forgetCatalogFailures } from './catalog'
import { clearCache, getJson } from './http'
import { guide, guideStatus, refreshGuide, resetGuide, settledGuideStatus } from './xmltv'
import { holdAccount } from './instanceLock'
import { cachedSeriesInfo, forgetSeriesInfo, saveSeriesInfo } from './seriesInfoCache'
import type { Channel, EpgEntry, FeedCredit, FixtureTag, LineHealth, Match, NowNext, ProviderStatus, VodItem } from '../shared/types'
import { t } from './i18n'
import { heldBackError, isSavedAccount, lineHealth, lineHealthOf, mayAskSavedPanel, noteFailure, setLineHealth } from './line'
import { isLoginCut, LINE_CHECK_EVERY_MS, LINE_OK, ProviderError } from './lineHealth'
import { forgetLineAccount, noteAccountAnswer } from './lineAccount'
import type { XtreamCredentials } from '../shared/xtreamUrl'

/* ── helpers ──────────────────────────────────── */

/** The panel's API address; for the saved subscription unless one being checked is given. */
/** A season as kept on disk: everything but the stream address, which carries the password. */
interface StoredSeason {
  season: number
  episodes: { id: number; num: number; title: string; ext: string; still: string | null }[]
}

function api(action?: string, params: Record<string, string | number> = {}, account?: XtreamCredentials): string {
  const { XTREAM_HOST, XTREAM_USER, XTREAM_PASS } = config()
  const u = new URL('/player_api.php', account?.host ?? XTREAM_HOST)
  u.searchParams.set('username', account?.user ?? XTREAM_USER)
  u.searchParams.set('password', account?.pass ?? XTREAM_PASS)
  if (action) u.searchParams.set('action', action)
  for (const [k, v] of Object.entries(params)) u.searchParams.set(k, String(v))
  return u.toString()
}

const fromBase64 = (value: string | undefined): string => {
  if (!value) return ''
  try {
    return Buffer.from(value, 'base64').toString('utf8')
  } catch {
    return value
  }
}

/** Panels report times either as "YYYY-MM-DD HH:mm:ss" (server clock) or as unix seconds. */
function toMillis(value: unknown): number {
  if (typeof value === 'number') return value * 1000
  if (typeof value === 'string') {
    if (/^\d+$/.test(value)) return Number(value) * 1000
    const parsed = new Date(`${value.replace(' ', 'T')}Z`)
    if (!Number.isNaN(parsed.getTime())) return parsed.getTime()
  }
  return 0
}

/* ── raw panel payloads ───────────────────────── */
interface RawLive {
  stream_id: number
  num: number
  name: string
  stream_icon: string
  epg_channel_id: string | null
  category_id: string
  tv_archive?: number
  is_adult?: number | string | boolean
}
interface RawCategory {
  category_id: string
  category_name: string
}
interface RawVod {
  stream_id: number
  name: string
  stream_icon: string
  rating: string
  category_id: string
  added: string
  container_extension?: string
  is_adult?: number | string | boolean
}
interface RawSeries {
  series_id: number
  name: string
  cover: string
  rating: string
  category_id: string
  last_modified: string
  is_adult?: number | string | boolean
}
interface RawShortEpg {
  title: string
  description: string
  start: string
  end: string
  start_timestamp?: string
  stop_timestamp?: string
}

/* ── stream URLs ──────────────────────────────── */
export function liveUrl(id: number): string {
  const { XTREAM_HOST, XTREAM_USER, XTREAM_PASS, XTREAM_OUTPUT } = config()
  const ext = XTREAM_OUTPUT === 'hls' ? 'm3u8' : 'ts'
  return `${XTREAM_HOST}/live/${XTREAM_USER}/${XTREAM_PASS}/${id}.${ext}`
}
export function vodUrl(id: number, ext = 'mp4'): string {
  const { XTREAM_HOST, XTREAM_USER, XTREAM_PASS } = config()
  return `${XTREAM_HOST}/movie/${XTREAM_USER}/${XTREAM_PASS}/${id}.${ext}`
}
export function seriesUrl(episodeId: number, ext = 'mp4'): string {
  const { XTREAM_HOST, XTREAM_USER, XTREAM_PASS } = config()
  return `${XTREAM_HOST}/series/${XTREAM_USER}/${XTREAM_PASS}/${episodeId}.${ext}`
}

/* ── fixtures ─────────────────────────────────── */
/* Today's and tomorrow's matches on the provider's channels, every one of them (decisions 2026-12-17: a
   channel's whole day is listed); the cap only guards against a guide gone wrong. */
const MATCH_LIMIT = 1000
const TAG_ORDER: Record<FixtureTag, number> = { live: 0, scheduled: 1, replay: 2, highlights: 3 }

/** The end of tomorrow on this computer's clock: a rolling day and a quarter left tomorrow evening's matches out until the afternoon. */
function endOfTomorrow(now: number): number {
  const day = new Date(now)
  return new Date(day.getFullYear(), day.getMonth(), day.getDate() + 2).getTime()
}

/** On air first, then what is still to come by tag, and matches already over last; what a cap should keep. */
function rankMatches(matches: readonly Match[], now: number): Match[] {
  const rank = (match: Match): number => (match.live ? -1 : match.stop <= now ? 10 : TAG_ORDER[match.tag])
  return [...matches].sort((a, b) => rank(a) - rank(b) || a.start - b.start)
}

/* ── public API ───────────────────────────────── */
/* ── catalogue loaders ─────────────────────────── */

/* The adult check reads the panel's own name, before cleaning drops anything from it. */
const readCategory = (c: RawCategory): { name: string; country: string | null; adult: boolean } => ({
  name: cleanGroupName(c.category_name),
  country: countryFromGroup(c.category_name),
  adult: isAdultCategory(c.category_name)
})

async function loadChannels(): Promise<Channel[]> {
  await loginFirst()
  const [categories, streams] = await Promise.all([
    getJson<RawCategory[]>(api('get_live_categories'), { ttl: 6 * 3600_000 }),
    getJson<RawLive[]>(api('get_live_streams'), { ttl: 30 * 60_000, timeout: 30_000 })
  ])
  const byCategory = new Map(
    categories.map((c) => [c.category_id, readCategory(c)])
  )
  return streams.map((s) => {
    const category = byCategory.get(s.category_id)
    return {
      id: s.stream_id,
      num: s.num,
      name: cleanChannelName(s.name),
      logo: s.stream_icon || null,
      group: category?.name ?? t('provider.otherGroup'),
      ...(category?.country ? { groupCountry: category.country } : {}),
      epgId: s.epg_channel_id || null,
      /* "ᵁᴷ Sky Sports" or "[UK] Sky Sports" say their country too; the sports listings tell channels apart by it. */
      country: category?.country ?? countryFromName(s.name) ?? channelCountry(s.name)?.toUpperCase() ?? null,
      url: liveUrl(s.stream_id),
      archive: Boolean(s.tv_archive),
      adult: Boolean(category?.adult) || isAdultFlag(s.is_adult) || isAdultChannelName(s.name)
    }
  })
}

async function loadVod(): Promise<VodItem[]> {
  await loginFirst()
  const [categories, streams] = await Promise.all([
    getJson<RawCategory[]>(api('get_vod_categories'), { ttl: 6 * 3600_000 }),
    getJson<RawVod[]>(api('get_vod_streams'), { ttl: 30 * 60_000, timeout: 45_000 })
  ])
  const byCategory = new Map(
    categories.map((c) => [c.category_id, readCategory(c)])
  )
  return streams.map((s) => ({
    id: s.stream_id,
    kind: 'vod' as const,
    name: cleanTitle(s.name),
    cover: s.stream_icon || null,
    rating: s.rating ? Number(s.rating) || null : null,
    group: byCategory.get(s.category_id)?.name ?? t('provider.otherGroup'),
    country: byCategory.get(s.category_id)?.country ?? countryFromName(s.name),
    audio: audioVariant(s.name, byCategory.get(s.category_id)?.name ?? ''),
    added: Number(s.added) * 1000 || 0,
    containerExt: s.container_extension ?? 'mp4',
    url: vodUrl(s.stream_id, s.container_extension ?? 'mp4'),
    adult: Boolean(byCategory.get(s.category_id)?.adult) || isAdultFlag(s.is_adult)
  }))
}

async function loadSeries(): Promise<VodItem[]> {
  await loginFirst()
  const [categories, list] = await Promise.all([
    getJson<RawCategory[]>(api('get_series_categories'), { ttl: 6 * 3600_000 }),
    getJson<RawSeries[]>(api('get_series'), { ttl: 30 * 60_000, timeout: 45_000 })
  ])
  const byCategory = new Map(
    categories.map((c) => [c.category_id, readCategory(c)])
  )
  return list.map((s) => ({
    id: s.series_id,
    kind: 'series' as const,
    name: cleanTitle(s.name),
    cover: s.cover || null,
    rating: s.rating ? Number(s.rating) || null : null,
    group: byCategory.get(s.category_id)?.name ?? t('provider.otherGroup'),
    country: byCategory.get(s.category_id)?.country ?? countryFromName(s.name),
    audio: audioVariant(s.name, byCategory.get(s.category_id)?.name ?? ''),
    added: Number(s.last_modified) * 1000 || 0,
    adult: Boolean(byCategory.get(s.category_id)?.adult) || isAdultFlag(s.is_adult)
  }))
}

/** The Worker refreshes its lists every few minutes, so reading it more often gains nothing. */
const FEED_TTL_MS = 3 * 60_000
const FEED_TIMEOUT_MS = 8_000

/** A round's answer: the days' fixtures, the channels' own listings (officialSchedule.ts) and the sources to name for them. */
type FeedDay = { fixtures: FeedFixture[]; schedule: ScheduleEntry[]; credits: FeedCredit[] }
const NO_FEED: FeedDay = { fixtures: [], schedule: [], credits: [] }

/** The last round in which every day answered; one the same object while nothing new came, so its reading is kept. */
let lastFeed: { key: string; feed: FeedDay } | null = null

/**
 * Yesterday's, today's and tomorrow's fixtures by Turkish day, yesterday's for
 * the late games and the next day's replays. The three are one answer: a round
 * that loses a day fails whole and the last full list stays, as a missing day
 * would drop its matches or turn them into replays. With no full list yet the
 * guide's reading stands.
 */
async function feedFixtures(): Promise<FeedDay> {
  try {
    const days = await Promise.all(
      sportsFeedUrls(Date.now()).map((url) => getJson<unknown>(url, { ttl: FEED_TTL_MS, timeout: FEED_TIMEOUT_MS }))
    )
    const fixtures = new Map<string, FeedFixture>()
    for (const day of days) {
      const listRead = feedReadAt(day)
      const sportsRead = feedReadAts(day)
      for (const fixture of parseFeedFixtures(day)) {
        const read = fixtureReadAt(fixture, sportsRead, listRead)
        fixtures.set(fixture.id, read === null ? fixture : { ...fixture, readAt: read })
      }
    }
    const schedule = joinSchedules(days.map((day) => parseFeedSchedule(day)))
    const credits = joinCredits(days.map((day) => parseFeedCredits(day)))
    const feed: FeedDay = { fixtures: [...fixtures.values()], schedule: [...schedule.values()], credits }
    const key = [
      // A game at hand also by when it was read: the same word read again ("not begun") is news.
      ...feed.fixtures.map(
        (f) =>
          `${f.id}:${f.state}:${f.clock ?? ''}:${f.score?.home ?? ''}-${f.score?.away ?? ''}:${f.state !== 'post' && f.readAt !== undefined && f.readAt >= f.start ? f.readAt : ''}`
      ),
      ...schedule.keys(),
      ...credits.map((credit) => `${credit.name} ${credit.url}`)
    ].join('|')
    if (lastFeed?.key !== key) lastFeed = { key, feed }
  } catch (error) {
    console.warn('[sports] fixture feed unavailable:', error instanceof Error ? error.message : error)
  }
  return lastFeed?.feed ?? NO_FEED
}

/** How long worked-out matches serve every caller while nothing they come from has changed. */
const MATCH_RECOMPUTE_MS = 5 * 60_000
let matchMemo: { at: number; guide: unknown; feed: unknown; channels: unknown; matches: Match[] } | null = null
/** The working out under way, which a second caller waits for instead of starting another. */
let working: Promise<Match[]> | null = null

/**
 * How long one slice of reading the guide's texts may hold the main process. The first reading of a big guide
 * with long descriptions takes about a second; in slices with a pause between, the window's calls (IPC),
 * playback and the cast relay go on while it runs.
 */
const MATCH_SLICE_MS = 12
/*
 * A timer, not setImmediate: an immediate queued from an IPC handler runs in the same turn of the event loop,
 * before its timers and the window's next message, so the pause would not be one.
 */
const nextTurn = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0))

/** The day's matches out of the guide, the channels' own listings and the fixture feed; see xtream.matches. */
async function workOutMatches(provided: Channel[], programmes: Map<string, EpgEntry[]>, feed: FeedDay): Promise<Match[]> {
  const now = Date.now()
  // A guide id that is another of the provider's channels' is dropped, and lent to that channel (channelGuides.ts).
  const channels = trustedGuides(provided, (epgId) => (programmes.get(epgId)?.length ?? 0) > 0)
  const from = now - MATCH_WINDOW_BACK_MS
  const to = endOfTomorrow(now)
  const { fixtures, schedule } = feed
  // What the channels air by their own listings and the list of the games to be played: a fixture is put on
  // its channel where the panel's guide is silent, and a game no feed has is a match all the same.
  const official = officialGuide(schedule, channels)
  const listed = officialMatches(official, now, to)
  const found = [
    ...besideOfficial(
      readGuide(channels, (epgId) => programmes.get(epgId), now, to),
      listed
    ),
    ...listed
  ]

  /* By kick-off: what is on now started earliest, so it leads without a
     sort by tag, which used to put tomorrow's fixtures above a tape on now. */
  // The games the provider names in a channel's own name ("UK: EPL 01: Arsenal vs Chelsea 20:00").
  const events = eventChannelMatches(channels, fixtures, now, to)
  // The guide's unmarked re-runs (a game another channel aired earlier) go to the Replays view (markReruns).
  // beIN SPORTS first, then the other Turkish channels, then another country's (broadcastOrder.ts).
  // Each game once, on all its channels, under its competition and never a channel's category (sportDay.ts).
  if (!fixtures.length)
    return withReplayTiers(
      preferBroadcasts(
        mergeSameGames(
          withCompetitions(
            markReruns(
              withChannelCopies(
                withEventMatches(
                  found.map((entry) => entry.match),
                  events
                ),
                channels,
                official.apart
              )
            ),
            channels
          )
        ),
        channels
      ),
      channels
    ).sort((a, b) => a.start - b.start)

  const placing = [...channels, ...official.channels]
  const programmesOf = (epgId: string): EpgEntry[] => programmes.get(epgId) ?? official.programmes.get(epgId) ?? []
  // The guide's texts are read ahead in slices; matchFixtures then finds them read and only places.
  await nextTurn()
  while (!readGuideTexts(fixtures, placing, programmesOf, MATCH_SLICE_MS)) await nextTurn()
  await nextTurn()
  const placed = matchFixtures(fixtures, placing, programmesOf, now).filter((match) => match.stop > now && match.start >= from && match.start <= to)
  return withReplayTiers(
    preferBroadcasts(
      mergeSameGames(
        withCompetitions(
          markReruns(
            withChannelCopies(
              withEventMatches([...placed, ...checkGuideMatches(found, fixtures, placed, now)], events),
              channels,
              official.apart
            )
          ),
          channels,
          fixtures
        )
      ),
      channels
    ),
    channels
  )
}

/** The day's matches for xtream.matches, worked out again only when what they come from changed. */
async function workOutDay(): Promise<Match[]> {
  const [channels, programmes, feed] = await Promise.all([xtream.channels(), guide(loginFirst), feedFixtures()])
  /* Worked out once and shared by every caller until the guide or the feed's
     scores and states change, or five minutes pass for what is on now. */
  if (
    matchMemo &&
    matchMemo.guide === programmes &&
    matchMemo.feed === feed &&
    matchMemo.channels === channels &&
    Date.now() - matchMemo.at < MATCH_RECOMPUTE_MS
  ) {
    return matchMemo.matches
  }
  /* The cap keeps what is on and still to come; the page lists them by kick-off, as the TVs do. */
  const now = Date.now()
  /* What a list the Worker has not refreshed for a while still calls live is settled first. */
  const settled: FeedDay = { ...feed, fixtures: settleStaleFixtures(feed.fixtures, (fixture) => fixture.readAt ?? null, now) }
  /* A home nation ("gb-eng") says more than its country: England's FA Cup is not Scotland's. */
  const countries = new Map(
    settled.fixtures.map((fixture) => [`${fixture.start}|${fixture.home[0] ?? ''}`, fixture.leagueRegion ?? fixture.leagueCountry ?? null])
  )
  const matches = rankMatches(await workOutMatches(channels, programmes, settled), now)
    .slice(0, MATCH_LIMIT)
    .sort((a, b) => a.start - b.start)
    .map((match) => {
      // A replay's game is the one that kicked off when it aired.
      const leagueCountry = countries.get(`${match.start}|${match.home}`) ?? (match.airedAt !== undefined ? countries.get(`${match.airedAt}|${match.home}`) : undefined)
      return leagueCountry ? { ...match, leagueCountry } : match
    })
  matchMemo = { at: now, guide: programmes, feed, channels, matches }
  return matches
}

/* ── api ──────────────────────────────────────── */

/** When the account was last asked, launch and window focus included. */
let lastLineCheck = 0
/** A stream that fails asks about the account at most this often. */
const STREAM_CHECK_MIN_MS = 60_000

/* What the panel says about an address, whoever's password was tried with it. */
const ADDRESS_KINDS = new Set(['blocked', 'rateLimited', 'connectionReset', 'connectionRefused', 'timeout', 'dns', 'unreachable'])

type AccountAnswer = { user_info?: { status: string; exp_date: string | null; max_connections: string; active_cons: string; auth: number } }
type AccountInfo = NonNullable<AccountAnswer['user_info']>

/**
 * The saved account as the panel sees it now: the login status() reads, kept as long as the line check's interval. A
 * refusal (`auth: 0`) holds the line until new details are entered, and reads as null.
 */
async function askAccount(): Promise<AccountInfo | null> {
  const info = await getJson<AccountAnswer>(api(), { ttl: LINE_CHECK_EVERY_MS, timeout: 12_000 })
  if (info.user_info && info.user_info.auth !== 0) return info.user_info
  setLineHealth({ state: 'badCredentials' })
  return null
}

/*
 * The run's first login check, per saved subscription. Until it has finished (answered, failed or held back) any other
 * request to the saved panel waits for it, so the login is the first thing the panel is asked, as on the phones. The
 * launch asks for the login anyway (Home's status()), and this shares that one request (same address, same kept
 * answer): it sends nothing more, it only decides what goes first. Before, a launch that had to fetch the catalogue or
 * the guide sent get_live_categories or xmltv.php first and the login last, so a panel cutting a changed password cut
 * a list, and the line was held before the login was ever asked; the credentials hint counts cut logins.
 */
let firstLogin: { account: string; done: Promise<void> } | null = null

function loginFirst(): Promise<void> {
  const account = savedAccount()
  if (firstLogin?.account === account) return firstLogin.done
  /* However it ended, the line has recorded what it means, and the request waiting here is gated as ever. */
  const done = askAccount().then(
    () => undefined,
    () => undefined
  )
  firstLogin = { account, done }
  return done
}

/** Until when the line's state leaves the panel alone: 0 for not at all, null until new details are entered. */
function linePausedUntil(): number | null {
  const health = lineHealth()
  if (health.state === 'ok') return 0
  return health.state === 'badCredentials' ? null : health.until
}

export const xtream = {
  configured(): boolean {
    const c = config()
    return Boolean(c.XTREAM_HOST && c.XTREAM_USER && c.XTREAM_PASS)
  },

  /**
   * Checks a subscription before it replaces the saved one. Only a panel that
   * accepts the credentials gets them written: a mistyped password used to be
   * saved on a failed check, and a viewer changing panels who then cancelled
   * was left with neither the old subscription nor the new one.
   */
  async connect(account: XtreamCredentials): Promise<ProviderStatus> {
    /* A password re-entered for the saved subscription keeps its catalogue and guide. */
    const sameAccount = isSavedAccount(account.host, account.user)
    /*
     * A block holds the address, whichever password is tried; a login now would only extend it. One exception: the
     * notice said the details may have changed (the login was cut twice in a row) and the viewer typed a different
     * password. That one check is theirs and is the way out the notice offers; the same password stays held. A
     * subscription deleted while it was held (forget.ts) is held all the same: the panel does not know it was deleted,
     * and with its password gone nothing says whether this one is new.
     */
    const line = lineHealthOf(account.host, account.user)
    const held = line.state === 'blocked' || line.state === 'unreachable'
    const newPassword = sameAccount && line.hint === 'credentials' && account.pass !== config().XTREAM_PASS
    if (held && !newPassword) return { ok: false, message: heldBackError(line).message }

    let accepted: boolean
    /* Whatever was cached belongs to the subscription being replaced. Cleared
       before the check rather than after, so status() below finds this answer
       instead of logging in to the panel a second time in the same instant. */
    clearCache()
    try {
      const info = await getJson<{ user_info?: { auth: number } }>(api(undefined, {}, account), {
        ttl: 60_000,
        timeout: 12_000,
        provider: true
      })
      accepted = Boolean(info.user_info && info.user_info.auth !== 0)
    } catch (e) {
      if (sameAccount && e instanceof ProviderError && ADDRESS_KINDS.has(e.kind)) noteFailure(e.kind, e.message, e.detail)
      /* Cut before answering, after the gate's one more try: some panels answer wrong details this way. */
      const cut = e instanceof ProviderError && isLoginCut(e)
      return { ok: false, message: e instanceof Error ? e.message : t('status.unreachable'), ...(cut ? { hint: 'credentials' as const } : {}) }
    }
    if (!accepted) return { ok: false, message: t('status.authFailed') }
    /* Another Elembi on this computer already talks to this panel; two copies on one line is how an address gets held. */
    if (!(await holdAccount(account.host, account.user))) return { ok: false, message: t('status.openElsewhere') }

    patchConfig({ XTREAM_HOST: account.host, XTREAM_USER: account.user, XTREAM_PASS: account.pass })
    setLineHealth(LINE_OK)
    lastLineCheck = Date.now()
    /* This check was the run's login for the new details; status() below reads its answer. */
    firstLogin = { account: savedAccount(), done: Promise.resolve() }
    if (sameAccount) {
      /* Only what the refused password left behind: the guide's and the catalogue's failures and the matches built without them. */
      resetGuide()
      forgetCatalogFailures()
      matchMemo = null
    } else {
      this.resetGuideCache()
      forgetLineAccount()
    }
    return this.status()
  },

  /**
   * Asks the panel whether the saved account is still accepted, at launch's
   * pace: once every ten minutes at most, and never while the line is held.
   * `streamFailed` is a stream that would not open, which asks sooner, so the
   * viewer learns whether the password, a block or the stream itself is at fault.
   */
  async checkLine(streamFailed = false): Promise<LineHealth> {
    const since = Date.now() - lastLineCheck
    if (!this.configured() || !mayAskSavedPanel()) return lineHealth()
    if (since < (streamFailed ? STREAM_CHECK_MIN_MS : LINE_CHECK_EVERY_MS)) return lineHealth()
    lastLineCheck = Date.now()
    try {
      /* The one place that wants the panel's word now, not the answer Settings or Home kept. */
      const info = await getJson<AccountAnswer>(api(), { ttl: LINE_CHECK_EVERY_MS, timeout: 12_000, fresh: true })
      if (!info.user_info || info.user_info.auth === 0) setLineHealth({ state: 'badCredentials' })
      /* Kept for the line-usage verdict; after a failed stream it is the answer that explains the failure. */
      else noteAccountAnswer(info.user_info, streamFailed)
    } catch {
      /* The gate has already recorded what the failure means for the line. */
    }
    return lineHealth()
  },

  async status(): Promise<ProviderStatus> {
    if (!this.configured()) return { ok: false, message: t('status.noCredentials') }
    try {
      /*
       * Home and every opening of Settings ask for this; the account answer is kept as long as the line check's
       * own interval, so moving between them does not log in again. checkLine asks afresh when it is due.
       */
      lastLineCheck = Date.now()
      const user = await askAccount()
      /* The panel answered but refused: nothing more is asked until the viewer re-enters the password. */
      if (!user) return { ok: false, message: t('status.authFailed') }
      /* A cached answer handed out again is the same object and keeps the time it first came. */
      noteAccountAnswer(user)

      const [live, vod, series] = await Promise.all([
        this.channels().catch(() => []),
        this.vod().catch(() => []),
        this.series().catch(() => [])
      ])
      return {
        ok: true,
        message: t('status.connected'),
        user: {
          status: user.status,
          expires: user.exp_date ? new Date(Number(user.exp_date) * 1000).toLocaleDateString(t('locale')) : null,
          expiresAt: user.exp_date ? Number(user.exp_date) * 1000 : null,
          maxConnections: user.max_connections,
          activeConnections: user.active_cons
        },
        counts: { live: live.length, vod: vod.length, series: series.length },
        offline: catalogIsStale(),
        listedAt: catalogTakenAt()
      }
    } catch (e) {
      const reason = e instanceof Error ? e.message : t('status.unreachable')
      const saved = catalogSavedAt()
      /*
       * Still a failure — playback needs the panel. Saying so while naming the
       * saved copy explains why the catalogue is on screen anyway.
       */
      if (saved) {
        const day = new Date(saved).toLocaleDateString(t('locale'), { day: 'numeric', month: 'short' })
        return { ok: false, offline: true, listedAt: saved, message: t('status.offlineCatalog', { date: day }) }
      }
      return { ok: false, message: reason }
    }
  },

  async channels(): Promise<Channel[]> {
    return withAdultMarks(await catalog('channels', 6 * 3600_000, async () => fillCountries(await loadChannels())), true)
  },

  /**
   * XMLTV first; the panel's own short EPG is only a fallback, and one a
   * caller can refuse. The Live TV page reads the guide as the pointer moves
   * down the list, and a panel request per channel passed is the rate that
   * gets an address banned.
   */
  async epg(streamId: number, limit = 8, panelFallback = true): Promise<EpgEntry[]> {
    const channels = await this.channels()
    const channel = channels.find((c) => c.id === streamId)

    if (channel?.epgId) {
      const programmes = (await guide(loginFirst).catch(() => null))?.get(channel.epgId)
      if (programmes?.length) {
        const now = Date.now()
        const upcoming = programmes.filter((e) => e.stop > now - 2 * 3600_000)
        return (upcoming.length ? upcoming : programmes).slice(0, limit)
      }
    }
    if (!panelFallback) return []

    await loginFirst()
    const res = await getJson<{ epg_listings?: RawShortEpg[] }>(api('get_short_epg', { stream_id: streamId, limit }), {
      ttl: 5 * 60_000,
      timeout: 12_000
    })
    return (res.epg_listings ?? [])
      .map((e) => ({
        title: fromBase64(e.title),
        description: fromBase64(e.description),
        start: e.start_timestamp ? toMillis(e.start_timestamp) : toMillis(e.start),
        stop: e.stop_timestamp ? toMillis(e.stop_timestamp) : toMillis(e.end)
      }))
      .filter((e) => e.start > 0)
      .sort((a, b) => a.start - b.start)
  },

  /* The guide only: Home asks this for each channel on its live rail, and a panel request per channel is a burst. */
  async nowNext(streamId: number): Promise<NowNext> {
    const list = await this.epg(streamId, 6, false)
    const now = Date.now()
    const current = list.find((e) => e.start <= now && e.stop > now) ?? null
    const next = list.find((e) => e.start > now) ?? null
    const progress =
      current && current.stop > current.start ? Math.min(1, Math.max(0, (now - current.start) / (current.stop - current.start))) : 0
    return { now: current, next, progress }
  },

  /**
   * Today's and tomorrow's fixtures: the sport channels' guide read as before,
   * then checked against the fixture feed, whose matches are also placed on any
   * channel whose guide shows them. Without the feed the guide's reading stands.
   */
  async matches(max = MATCH_LIMIT): Promise<Match[]> {
    /* The pages ask together (Home, Sport, the badge); one working out serves them all. */
    working ??= workOutDay().finally(() => {
      working = null
    })
    return (await working).slice(0, max)
  },

  /** The sources the last read listings ask to be named with; kept as long as those listings are. */
  matchCredits(): FeedCredit[] {
    return lastFeed?.feed.credits ?? []
  },

  async vod(): Promise<VodItem[]> {
    return withAdultMarks(await catalog('vod', 12 * 3600_000, async () => fillCountries(await loadVod())), false)
  },

  async series(): Promise<VodItem[]> {
    return withAdultMarks(await catalog('series', 12 * 3600_000, async () => fillCountries(await loadSeries())), false)
  },

  /**
   * A series' seasons and episodes. Asked when a series page opens or the player looks for the next episode, once:
   * the answer is kept on disk (seriesInfoCache.ts) without its stream addresses, which carry the password and are
   * built again on every read.
   */
  async seriesInfo(seriesId: number): Promise<{
    seasons: { season: number; episodes: { id: number; num: number; title: string; url: string; still: string | null }[] }[]
  }> {
    let seasons = cachedSeriesInfo<StoredSeason[]>(seriesId)
    if (!seasons) {
      await loginFirst()
      const res = await getJson<{
        episodes?: Record<
          string,
          { id: string; episode_num: number; title: string; container_extension: string; info?: { movie_image?: string } }[]
        >
      }>(api('get_series_info', { series_id: seriesId }), { ttl: 3600_000, timeout: 20_000 })

      seasons = Object.entries(res.episodes ?? {}).map(([season, episodes]) => ({
        season: Number(season),
        episodes: episodes.map((e) => ({
          id: Number(e.id),
          num: e.episode_num,
          title: e.title,
          ext: e.container_extension || 'mp4',
          still: e.info?.movie_image || null
        }))
      }))
      seasons.sort((a, b) => a.season - b.season)
      saveSeriesInfo(seriesId, seasons)
    }
    return {
      seasons: seasons.map(({ season, episodes }) => ({
        season,
        episodes: episodes.map(({ ext, ...episode }) => ({ ...episode, url: seriesUrl(episode.id, ext) }))
      }))
    }
  },

  /** The kept guide as Settings tells it, or [settled], once a download under way has ended: never a request. */
  async guideStatus(settled: boolean): Promise<GuideStatus> {
    return settled ? settledGuideStatus(linePausedUntil) : guideStatus(linePausedUntil)
  },

  /** Settings' own refresh of the guide: at most one download each GUIDE_GAP_MS, none while the line is held. */
  async refreshGuide(): Promise<GuideStatus> {
    return this.configured() ? refreshGuide(linePausedUntil, loginFirst) : guideStatus(linePausedUntil)
  },

  resetGuideCache(): void {
    /* Marked, not deleted: a refresh that cannot reach the panel must still
       leave the viewer with the catalogue they had. */
    expireCatalog()
    forgetSeriesInfo()
    resetGuide()
    matchMemo = null
  }
}
