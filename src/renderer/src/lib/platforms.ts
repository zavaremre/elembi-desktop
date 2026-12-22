import type { Channel, VodItem, WatchProvider } from '@shared/types'
import type { TitleGroups } from './titleGroups'

/*
 * The platforms row as the TVs and phones build it: elembi-mobile packages/core/src/platforms.ts
 * (platformShelves) and serviceTokens.ts, ported with the same names and rules. A panel splits one
 * service over several categories, films and series alike ("NETFLIX DİZİLERİ", "NETFLIX FİLMLERİ"), so
 * there is one card per service; categories that name no service are left out.
 */

/* Words that say nothing about which service a category belongs to. */
const NOISE = new Set(['series', 'serien', 'dizileri', 'diziler', 'yeni', 'animasyon', 'yerli', 'tr', 'de', 'en', 'go', 'hd'])

/** A service or category name as comparable words: "DISNEY+ DİZİLERİ" reads ["disney", "plus"]. */
export function serviceTokens(value: string): string[] {
  return value
    .replace(/[ıİ]/g, 'i')
    .toLowerCase()
    .replace(/\+/g, ' plus ')
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length > 0 && !NOISE.has(token))
}

/* The services matched by name even without TMDB; `tmdb` is TMDB's name for the logo. First match wins. */
const SERVICES: readonly { key: string; name: string; pattern: RegExp; tmdb: string }[] = [
  { key: 'netflix', name: 'Netflix', pattern: /netflix/i, tmdb: 'Netflix' },
  { key: 'disney', name: 'Disney+', pattern: /disney/i, tmdb: 'Disney Plus' },
  { key: 'prime', name: 'Prime Video', pattern: /\b(amazon|prime)\b/i, tmdb: 'Amazon Prime Video' },
  { key: 'apple', name: 'Apple TV+', pattern: /apple\s*tv/i, tmdb: 'Apple TV' },
  { key: 'tvplus', name: 'TV+', pattern: /(^|[^a-z])tv\s*\+/i, tmdb: 'TV+' },
  { key: 'max', name: 'Max', pattern: /\b(hbo|max)\b/i, tmdb: 'HBO Max' },
  { key: 'blutv', name: 'BluTV', pattern: /blu\s*tv/i, tmdb: 'HBO Max' },
  { key: 'exxen', name: 'Exxen', pattern: /exxen/i, tmdb: 'Exxen' },
  { key: 'gain', name: 'GAİN', pattern: /\bga[iİı]n\b/i, tmdb: 'GAIN' },
  { key: 'tabii', name: 'tabii', pattern: /tabii/i, tmdb: 'tabii' },
  { key: 'puhutv', name: 'puhutv', pattern: /puhu/i, tmdb: 'puhutv' },
  { key: 'tod', name: 'TOD', pattern: /\btod\b/i, tmdb: 'TOD' },
  { key: 'mubi', name: 'MUBI', pattern: /mubi/i, tmdb: 'MUBI' },
  { key: 'paramount', name: 'Paramount+', pattern: /paramount/i, tmdb: 'Paramount Plus' },
  { key: 'hulu', name: 'Hulu', pattern: /\bhulu\b/i, tmdb: 'Hulu' }
]

export interface Platform {
  key: string
  name: string
  count: number
  /** Every provider category this card stands for. */
  categories: string[]
  /** TMDB's square app icon, or a broadcaster's own channel logo from the panel. */
  logo: string | null
}

const MIN_ENTRIES = 2
const MIN_NAME_LETTERS = 3
const CHANNEL_NOISE = new Set(['tv', 'sd', 'fhd', 'uhd', '4k', 'hevc', 'raw', 'backup'])
const GENRES = new Set([
  'belgesel', 'documentary', 'dokumentation', 'doku', 'cocuk', 'kids', 'kinder', 'komedi', 'comedy', 'aksiyon',
  'action', 'korku', 'horror', 'dram', 'drama', 'western', 'sinema', 'cinema', 'kino', 'film', 'filmler', 'movies',
  'muzik', 'music', 'spor', 'sport', 'haber', 'news', 'nostalji', 'yesilcam', 'tarih', 'history', 'doga', 'nature',
  'animation', 'anime'
])
const SHELF_SUFFIX = /(?<![\p{L}\d])(DİZİLERİ|DIZILERI|DİZİLER|DIZILER|SERIES|SERIEN)(?![\p{L}\d])/giu
const TMDB_ICON = 'https://image.tmdb.org/t/p/w185'

type KnownProvider = { name: string; logo: string | null; words: string[] }

const channelWords = (name: string): string[] => serviceTokens(name).filter((word) => !CHANNEL_NOISE.has(word))

function channelsByWords(channels: readonly Channel[]): Map<string, Channel> {
  const byWords = new Map<string, Channel>()
  for (const channel of channels) {
    if (!channel.logo) continue
    const key = channelWords(channel.name).join('')
    if (key && !byWords.has(key)) byWords.set(key, channel)
  }
  return byWords
}

function providerFor(group: string, providers: readonly KnownProvider[]): KnownProvider | null {
  const words = serviceTokens(group)
  let best: KnownProvider | null = null
  for (const provider of providers) {
    if (provider.words.length > words.length) continue
    if (!provider.words.every((word, at) => words[at] === word)) continue
    if (!best || provider.words.length > best.words.length) best = provider
  }
  return best
}

/** The catalogue's categories with their sizes, films and series together, as the TV's categorySizes(). */
export function categorySizes(items: readonly VodItem[]): { group: string; count: number }[] {
  const counts = new Map<string, number>()
  for (const item of items) {
    const group = item.group?.trim()
    if (group) counts.set(group, (counts.get(group) ?? 0) + 1)
  }
  return [...counts].map(([group, count]) => ({ group, count }))
}

/** One shelf per service, biggest first (core platformShelves). */
export function platformShelves(
  groups: readonly { group: string; count: number }[],
  providers: readonly WatchProvider[] = [],
  channels: readonly Channel[] = []
): Platform[] {
  const known: KnownProvider[] = providers
    .map((provider) => ({ name: provider.name, logo: provider.logo, words: serviceTokens(provider.name) }))
    .filter((provider) => provider.words.join('').length >= MIN_NAME_LETTERS)
  const icon = (path: string | null | undefined): string | null => (path ? `${TMDB_ICON}${path}` : null)
  const logoNamed = (name: string): string | null => {
    const words = serviceTokens(name).join(' ')
    return icon(known.find((provider) => provider.words.join(' ') === words)?.logo)
  }
  const channelIndex = channelsByWords(channels)

  const identify = (group: string): Pick<Platform, 'key' | 'name' | 'logo'> | null => {
    const service = SERVICES.find((s) => s.pattern.test(group))
    if (service) return { key: service.key, name: service.name, logo: logoNamed(service.tmdb) }
    const words = channelWords(group)
    const channel = words.length > 0 && !words.every((word) => GENRES.has(word)) ? channelIndex.get(words.join('')) : undefined
    if (channel?.logo) {
      const name = group.replace(SHELF_SUFFIX, ' ').replace(/\s+/g, ' ').trim() || group
      return { key: `channel:${words.join('')}`, name, logo: channel.logo }
    }
    const provider = providerFor(group, known)
    if (provider) return { key: `tmdb:${provider.words.join('-')}`, name: provider.name, logo: icon(provider.logo) }
    return null
  }

  const shelves = new Map<string, Platform>()
  for (const { group, count } of groups) {
    if (count < MIN_ENTRIES) continue
    const found = identify(group)
    if (!found) continue
    const shelf = shelves.get(found.key)
    if (shelf) {
      shelf.count += count
      shelf.categories.push(group)
    } else {
      shelves.set(found.key, { ...found, count, categories: [group] })
    }
  }
  return [...shelves.values()].sort((a, b) => b.count - a.count)
}

/**
 * The shelves with the number of titles their pages list, biggest first: a film filed under two of a service's
 * categories is there once.
 */
export function countShelfTitles(shelves: readonly Platform[], items: readonly VodItem[], groups: TitleGroups): Platform[] {
  const shelfOf = new Map(shelves.flatMap((shelf) => shelf.categories.map((category) => [category, shelf.key] as const)))
  const titles = new Map<string, Set<string>>()
  for (const item of items) {
    const shelf = shelfOf.get(item.group?.trim())
    if (shelf === undefined) continue
    titles.set(shelf, (titles.get(shelf) ?? new Set()).add(groups.keyOf(item)))
  }
  return shelves
    .map((shelf) => ({ ...shelf, count: titles.get(shelf.key)?.size ?? 0 }))
    .sort((a, b) => b.count - a.count)
}
