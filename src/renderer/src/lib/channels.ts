import { normalizeForSearch } from '@shared/titleTwins'
import type { Channel } from '@shared/types'

/** Names are already cleaned in the main process, so these match the display form. */
const PREFERRED = /^(trt ?1|star tv|show tv|atv|kanal d|now|tv8|fox|teve2|bein sports 1|trt spor|a spor|ntv|cnn türk|habertürk)\b/i
const NOT_A_CHANNEL = /bilgi ekran|info ?screen|^test|^#|^-{2,}|dummy/i

/** A real channel, not one of the panel's filler entries (core isRealChannel). */
export function isRealChannel(name: string): boolean {
  return !NOT_A_CHANNEL.test(name)
}

/**
 * The TV's sport test (apps/tv-android sport/SportsBoard.kt SPORT_CHANNEL): named, or filed under, sport. A bare
 * "beIN" is its sport channel ("beIN 3", "beIN HABER"); beIN MOVIES, SERIES and GURME stay in their own groups.
 */
const SPORT_CHANNEL = /spor|sport|futbol|bein(?= ?(?:$|\d|max|haber|f?hd))/i

export function isSportChannel(channel: { name: string; group: string }): boolean {
  return SPORT_CHANNEL.test(channel.group) || SPORT_CHANNEL.test(channel.name)
}

/** Keeps the national channels at the front and drops the panel's filler entries. */
export function pickFeatured(channels: Channel[], count: number): Channel[] {
  const real = channels.filter((c) => !NOT_A_CHANNEL.test(c.name))
  const preferred = real.filter((c) => PREFERRED.test(c.name))
  const preferredIds = new Set(preferred.map((c) => c.id))
  const rest = real.filter((c) => !preferredIds.has(c.id))
  return [...preferred, ...rest].slice(0, count)
}

/**
 * Groups that hold the provider's account details or announcements rather than channels to watch:
 * such a group is no category to browse. Read as the whole name, so "INFO TV" stays a channel group.
 */
const NOTICE_GROUPS = new Set([
  'info',
  'infos',
  'information',
  'informations',
  'bilgi',
  'bilgilendirme',
  'duyuru',
  'duyurular',
  'announcement',
  'announcements',
  'notice',
  'notices'
])

/** Whether a channel group is the provider's notice board ("info", "Duyuru") rather than channels. */
export function isNoticeGroup(group: string): boolean {
  return NOTICE_GROUPS.has(normalizeForSearch(group))
}

/** How a channel is sent or where, at either end of its name: "TR:", "HD", "FHD", "4K", "(Yedek)". */
const SENT_AS = /^(?:hd|fhd|uhd|sd|4k|8k|full|hevc|h\.?265|raw|backup|yedek|ᴴᴰ|ᶠᴴᴰ|ᵁᴴᴰ|⁴ᴷ)$/iu
const COUNTRY_PREFIX = /^[A-Z]{2,3}\s*[:|]\s*/u

/**
 * A channel's name without its country prefix and quality tags, for a button with little room: "TR: beIN SPORTS 4
 * HD" is "beIN SPORTS 4". The whole name stays when nothing else is left.
 */
export function shortChannelName(name: string): string {
  const words = name.replace(COUNTRY_PREFIX, '').replace(/[()[\]]/g, ' ').split(/\s+/).filter(Boolean)
  while (words.length > 1 && SENT_AS.test(words.at(-1) ?? '')) words.pop()
  while (words.length > 1 && SENT_AS.test(words[0] ?? '')) words.shift()
  return words.length ? words.join(' ') : name.trim()
}

const BEIN_SPORTS = /^bein ?sports?(?!\p{L})/iu
/** "beIN SPORTS 3", "BEIN SPORT 1HD", "beIN SPORTS MAX 2", and "beIN SPORTS", which is the first one. */
const BEIN_NUMBERED = /^bein ?sports?(?: ?(max))?(?: ?(\d+)(?:f?hd|uhd|sd|4k)?)?$/i
/** MAX 1 and 2 follow the numbered ones; the news channel and other extras follow those; other channels come last. */
const AFTER_NUMBERED = 100
const AFTER_MAX = 200
const NOT_BEIN_SPORTS = 300

function beinSportsPlace(name: string): number {
  const short = shortChannelName(name)
  if (!BEIN_SPORTS.test(short)) return NOT_BEIN_SPORTS
  const numbered = BEIN_NUMBERED.exec(short)
  if (!numbered) return AFTER_MAX
  return Number(numbered[2] ?? 1) + (numbered[1] ? AFTER_NUMBERED : 0)
}

/**
 * Sport channels as the app lists them: beIN SPORTS first, by its number, then the others in the provider's own
 * order. The broadcaster's film, series and food channels are none of it.
 */
export function beinSportsFirst<T extends { name: string }>(channels: readonly T[]): T[] {
  return channels
    .map((channel) => ({ channel, place: beinSportsPlace(channel.name) }))
    .sort((a, b) => a.place - b.place)
    .map(({ channel }) => channel)
}
