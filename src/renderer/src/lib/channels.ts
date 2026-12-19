import type { Channel } from '@shared/types'

/** Names are already cleaned in the main process, so these match the display form. */
const PREFERRED = /^(trt ?1|star tv|show tv|atv|kanal d|now|tv8|fox|teve2|bein sports 1|trt spor|a spor|ntv|cnn türk|habertürk)\b/i
const NOT_A_CHANNEL = /bilgi ekran|info ?screen|^test|^#|^-{2,}|dummy/i

/** A real channel, not one of the panel's filler entries (core isRealChannel). */
export function isRealChannel(name: string): boolean {
  return !NOT_A_CHANNEL.test(name)
}

/** The TV's sport test (apps/tv-android sport/SportsBoard.kt SPORT_CHANNEL): named, or filed under, sport. */
const SPORT_CHANNEL = /spor|sport|bein|futbol/i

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

/** Folded as the phones fold a search: Turkish dotted and dotless i alike, no accents, no punctuation. */
const foldGroup = (name: string): string =>
  name
    .replace(/[İIı]/g, 'i')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()

/** Whether a channel group is the provider's notice board ("info", "Duyuru") rather than channels. */
export function isNoticeGroup(group: string): boolean {
  return NOTICE_GROUPS.has(foldGroup(group))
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
