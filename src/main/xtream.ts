import { config, patchConfig } from './config'
import {
  audioVariant,
  cleanChannelName,
  cleanGroupName,
  cleanTitle,
  countryFromGroup,
  detectSport,
  countryFromName,
  fillCountries,
  marksLive,
  parseFixture
} from './fixtures'
import { parseFeedFixtures, sportsFeedUrl, type FeedFixture } from './fixtureFeed'
import { checkGuideMatches, matchFixtures } from './matchFixtures'
import { catalog, catalogIsStale, catalogSavedAt, expireCatalog } from './catalog'
import { clearCache, getJson } from './http'
import { guide, resetGuide } from './xmltv'
import type { Channel, EpgEntry, FixtureTag, LineHealth, Match, NowNext, ProviderStatus, VodItem } from '../shared/types'
import { t } from './i18n'
import { heldBackError, isSavedAccount, lineHealth, mayAskSavedPanel, noteFailure, setLineHealth } from './line'
import { LINE_CHECK_EVERY_MS, LINE_OK, ProviderError } from './lineHealth'
import type { XtreamCredentials } from '../shared/xtreamUrl'

/* ── helpers ──────────────────────────────────── */

/** The panel's API address; for the saved subscription unless one being checked is given. */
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
}
interface RawSeries {
  series_id: number
  name: string
  cover: string
  rating: string
  category_id: string
  last_modified: string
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
const SPORT_RE = /spor|sport|bein|futbol|match/i
const MATCH_WINDOW_BACK_MS = 4 * 3600_000
const MATCH_WINDOW_AHEAD_MS = 30 * 3600_000
/* Enough for every sport's tab to fill a screen on a busy weekend; a day and a
   half of a full sports bouquet came to about a hundred and twenty. */
const MATCH_LIMIT = 160

/* ── public API ───────────────────────────────── */
/* ── catalogue loaders ─────────────────────────── */

async function loadChannels(): Promise<Channel[]> {
  const [categories, streams] = await Promise.all([
    getJson<RawCategory[]>(api('get_live_categories'), { ttl: 6 * 3600_000 }),
    getJson<RawLive[]>(api('get_live_streams'), { ttl: 30 * 60_000, timeout: 30_000 })
  ])
  const byCategory = new Map(
    categories.map((c) => [c.category_id, { name: cleanGroupName(c.category_name), country: countryFromGroup(c.category_name) }])
  )
  return streams.map((s) => {
    const category = byCategory.get(s.category_id)
    return {
      id: s.stream_id,
      num: s.num,
      name: cleanChannelName(s.name),
      logo: s.stream_icon || null,
      group: category?.name ?? t('provider.otherGroup'),
      epgId: s.epg_channel_id || null,
      country: category?.country ?? countryFromName(s.name),
      url: liveUrl(s.stream_id),
      archive: Boolean(s.tv_archive)
    }
  })
}

async function loadVod(): Promise<VodItem[]> {
  const [categories, streams] = await Promise.all([
    getJson<RawCategory[]>(api('get_vod_categories'), { ttl: 6 * 3600_000 }),
    getJson<RawVod[]>(api('get_vod_streams'), { ttl: 30 * 60_000, timeout: 45_000 })
  ])
  const byCategory = new Map(
    categories.map((c) => [c.category_id, { name: cleanGroupName(c.category_name), country: countryFromGroup(c.category_name) }])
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
    url: vodUrl(s.stream_id, s.container_extension ?? 'mp4')
  }))
}

async function loadSeries(): Promise<VodItem[]> {
  const [categories, list] = await Promise.all([
    getJson<RawCategory[]>(api('get_series_categories'), { ttl: 6 * 3600_000 }),
    getJson<RawSeries[]>(api('get_series'), { ttl: 30 * 60_000, timeout: 45_000 })
  ])
  const byCategory = new Map(
    categories.map((c) => [c.category_id, { name: cleanGroupName(c.category_name), country: countryFromGroup(c.category_name) }])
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
    added: Number(s.last_modified) * 1000 || 0
  }))
}

/** The Worker refreshes its lists every few minutes, so reading it more often gains nothing. */
const FEED_TTL_MS = 3 * 60_000
const FEED_TIMEOUT_MS = 8_000

/**
 * Today's and tomorrow's fixtures by Turkish day. A day that cannot be read
 * counts as empty, and both failing leaves the guide's reading alone.
 */
async function feedFixtures(): Promise<FeedFixture[]> {
  const now = Date.now()
  const days = await Promise.allSettled(
    [now, now + 24 * 3600_000].map((at) =>
      getJson<unknown>(sportsFeedUrl(at), { ttl: FEED_TTL_MS, timeout: FEED_TIMEOUT_MS })
    )
  )
  const fixtures = new Map<string, FeedFixture>()
  for (const day of days) {
    if (day.status === 'rejected') {
      console.warn('[sports] fixture feed unavailable:', day.reason instanceof Error ? day.reason.message : day.reason)
      continue
    }
    for (const fixture of parseFeedFixtures(day.value)) fixtures.set(fixture.id, fixture)
  }
  return [...fixtures.values()]
}

/** How long worked-out matches serve every caller while nothing they come from has changed. */
const MATCH_RECOMPUTE_MS = 5 * 60_000
let matchMemo: { at: number; guide: unknown; feed: string; matches: Match[] } | null = null

/** The day's matches out of the guide and the fixture feed; see xtream.matches. */
function workOutMatches(channels: Channel[], programmes: Map<string, EpgEntry[]>, fixtures: FeedFixture[]): Match[] {
  const now = Date.now()
  const from = now - MATCH_WINDOW_BACK_MS
  const to = now + MATCH_WINDOW_AHEAD_MS
  const found: { match: Match; known: boolean }[] = []
  const seen = new Set<string>()

  for (const channel of channels) {
    if (!channel.epgId) continue
    if (!SPORT_RE.test(channel.group) && !SPORT_RE.test(channel.name)) continue
    const list = programmes.get(channel.epgId)
    if (!list) continue

    const channelMarksLive = list.some((entry) => marksLive(entry.title))

    for (const entry of list) {
      if (entry.start < from || entry.start > to) continue
      /* Over: the channel has moved on, so there is nothing left to watch. */
      if (entry.stop <= now) continue
      const fixture = parseFixture(entry.title)
      if (!fixture) continue
      const key = `${fixture.home}|${fixture.away}|${Math.round(entry.start / 60_000)}`
      if (seen.has(key)) continue
      seen.add(key)

      const onAir = entry.start <= now
      /*
       * The guide writes "CANLI" on a live broadcast's slot hours before it
       * starts, so the word says how it will be shown, not that it is on.
       * Live is when the slot is on air and is not a tape or a summary;
       * before that a live slot is only scheduled. On a channel that marks
       * its live slots, an unmarked one is a rerun.
       */
      const isRecorded =
        fixture.tag === 'replay' || fixture.tag === 'highlights' || (channelMarksLive && fixture.tag === 'scheduled')
      const isLive = onAir && !isRecorded
      const tag: FixtureTag = isRecorded ? (fixture.tag === 'scheduled' ? 'replay' : fixture.tag) : isLive ? 'live' : 'scheduled'
      const sport = detectSport(fixture.league ?? '', entry.title, entry.description, channel.name)
      found.push({
        known: sport !== null,
        match: {
          channelId: channel.id,
          channelName: channel.name,
          channelLogo: channel.logo,
          league: fixture.league ?? channel.group,
          home: fixture.home,
          away: fixture.away,
          start: entry.start,
          stop: entry.stop,
          live: isLive,
          minute: isLive ? Math.floor((now - entry.start) / 60_000) : null,
          tag,
          sport: sport ?? 'other'
        }
      })
    }
  }

  /* By kick-off: what is on now started earliest, so it leads without a
     sort by tag, which used to put tomorrow's fixtures above a tape on now. */
  const guideMatches = found.map((entry) => entry.match)
  if (!fixtures.length) return guideMatches.sort((a, b) => a.start - b.start)

  const placed = matchFixtures(fixtures, channels, (epgId) => programmes.get(epgId) ?? []).filter(
    (match) => match.stop > now && match.start >= from && match.start <= to
  )
  return [...placed, ...checkGuideMatches(found, fixtures, placed)].sort((a, b) => a.start - b.start)
}

/* ── api ──────────────────────────────────────── */

/** When the account was last asked, launch and window focus included. */
let lastLineCheck = 0
/** A stream that fails asks about the account at most this often. */
const STREAM_CHECK_MIN_MS = 60_000

/* What the panel says about an address, whoever's password was tried with it. */
const ADDRESS_KINDS = new Set(['blocked', 'rateLimited', 'connectionReset', 'connectionRefused', 'timeout', 'dns', 'unreachable'])

type AccountAnswer = { user_info?: { status: string; exp_date: string | null; max_connections: string; active_cons: string; auth: number } }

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
    /* A block holds the address, whichever password is tried; a login now would only extend it. */
    const held = lineHealth().state
    if (sameAccount && (held === 'blocked' || held === 'unreachable')) return { ok: false, message: heldBackError().message }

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
      if (sameAccount && e instanceof ProviderError && ADDRESS_KINDS.has(e.kind)) noteFailure(e.kind)
      return { ok: false, message: e instanceof Error ? e.message : t('status.unreachable') }
    }
    if (!accepted) return { ok: false, message: t('status.authFailed') }

    patchConfig({ XTREAM_HOST: account.host, XTREAM_USER: account.user, XTREAM_PASS: account.pass })
    setLineHealth(LINE_OK)
    lastLineCheck = Date.now()
    if (sameAccount) {
      /* Only what the refused password left behind: the guide's failure and the matches built without it. */
      resetGuide()
      matchMemo = null
    } else {
      this.resetGuideCache()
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
      const info = await getJson<AccountAnswer>(api(), { ttl: 60_000, timeout: 12_000 })
      if (!info.user_info || info.user_info.auth === 0) setLineHealth({ state: 'badCredentials' })
    } catch {
      /* The gate has already recorded what the failure means for the line. */
    }
    return lineHealth()
  },

  async status(): Promise<ProviderStatus> {
    if (!this.configured()) return { ok: false, message: t('status.noCredentials') }
    try {
      lastLineCheck = Date.now()
      const info = await getJson<AccountAnswer>(api(), { ttl: 60_000, timeout: 12_000 })
      const user = info.user_info
      /* The panel answered but refused: nothing more is asked until the viewer re-enters the password. */
      if (!user || user.auth === 0) {
        setLineHealth({ state: 'badCredentials' })
        return { ok: false, message: t('status.authFailed') }
      }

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
        offline: catalogIsStale()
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
        return { ok: false, offline: true, message: t('status.offlineCatalog', { date: day }) }
      }
      return { ok: false, message: reason }
    }
  },

  async channels(): Promise<Channel[]> {
    return catalog('channels', 6 * 3600_000, async () => fillCountries(await loadChannels()))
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
      const programmes = (await guide().catch(() => null))?.get(channel.epgId)
      if (programmes?.length) {
        const now = Date.now()
        const upcoming = programmes.filter((e) => e.stop > now - 2 * 3600_000)
        return (upcoming.length ? upcoming : programmes).slice(0, limit)
      }
    }
    if (!panelFallback) return []

    const res = await getJson<{ epg_listings?: RawShortEpg[] }>(
      api('get_short_epg', { stream_id: streamId, limit }),
      { ttl: 5 * 60_000, timeout: 12_000 }
    )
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

  async nowNext(streamId: number): Promise<NowNext> {
    const list = await this.epg(streamId, 6)
    const now = Date.now()
    const current = list.find((e) => e.start <= now && e.stop > now) ?? null
    const next = list.find((e) => e.start > now) ?? null
    const progress =
      current && current.stop > current.start
        ? Math.min(1, Math.max(0, (now - current.start) / (current.stop - current.start)))
        : 0
    return { now: current, next, progress }
  },

  /**
   * Today's and tomorrow's fixtures: the sport channels' guide read as before,
   * then checked against the fixture feed, whose matches are also placed on any
   * channel whose guide shows them. Without the feed the guide's reading stands.
   */
  async matches(max = MATCH_LIMIT): Promise<Match[]> {
    const [channels, programmes, fixtures] = await Promise.all([this.channels(), guide(), feedFixtures()])
    /* Worked out once and shared by every caller until the guide or the feed's
       scores and states change, or five minutes pass for what is on now. */
    const feedKey = fixtures.map((f) => `${f.id}:${f.state}:${f.score?.home ?? ''}-${f.score?.away ?? ''}`).join('|')
    if (matchMemo && matchMemo.guide === programmes && matchMemo.feed === feedKey && Date.now() - matchMemo.at < MATCH_RECOMPUTE_MS) {
      return matchMemo.matches.slice(0, max)
    }
    const matches = workOutMatches(channels, programmes, fixtures)
    matchMemo = { at: Date.now(), guide: programmes, feed: feedKey, matches }
    return matches.slice(0, max)
  },

  async vod(): Promise<VodItem[]> {
    return catalog('vod', 12 * 3600_000, async () => fillCountries(await loadVod()))
  },

  async series(): Promise<VodItem[]> {
    return catalog('series', 12 * 3600_000, async () => fillCountries(await loadSeries()))
  },

  async seriesInfo(seriesId: number): Promise<{
    seasons: { season: number; episodes: { id: number; num: number; title: string; url: string; still: string | null }[] }[]
  }> {
    const res = await getJson<{
      episodes?: Record<
        string,
        { id: string; episode_num: number; title: string; container_extension: string; info?: { movie_image?: string } }[]
      >
    }>(api('get_series_info', { series_id: seriesId }), { ttl: 3600_000, timeout: 20_000 })

    const seasons = Object.entries(res.episodes ?? {}).map(([season, episodes]) => ({
      season: Number(season),
      episodes: episodes.map((e) => ({
        id: Number(e.id),
        num: e.episode_num,
        title: e.title,
        url: seriesUrl(Number(e.id), e.container_extension || 'mp4'),
        still: e.info?.movie_image || null
      }))
    }))
    seasons.sort((a, b) => a.season - b.season)
    return { seasons }
  },

  resetGuideCache(): void {
    /* Marked, not deleted: a refresh that cannot reach the panel must still
       leave the viewer with the catalogue they had. */
    expireCatalog()
    resetGuide()
    matchMemo = null
  }
}
