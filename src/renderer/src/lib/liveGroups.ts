import { groupCountry } from '@shared/titleTwins'
import type { Channel } from '@shared/types'
import { adultGroups } from './adult'
import { beinSportsFirst, isNoticeGroup, isRealChannel, isSportChannel, shortChannelName } from './channels'
import { homeCountry, isForeignGroup, withoutCountryLabel } from './liveCategory'

/** One entry of the Live TV page's group list. */
export interface ChannelGroup {
  key: string
  title: string
  channels: Channel[]
  /** Nothing but adult channels, before the over-18 answer: the list asks instead of showing them. */
  isLocked: boolean
}

export interface LiveGroups {
  /** The viewer's own lists, the sport channels and the home country's groups. */
  home: ChannelGroup[]
  /** Other countries' channels, one entry per country, and groups named foreign. */
  foreign: ChannelGroup[]
}

export interface GroupLabels {
  favourites: string
  recent: string
  sport: string
  /** For a group the provider left without a name. */
  unnamed: string
  /** A country's name by its label ("de"), null when it has none. */
  country: (code: string) => string | null
}

interface GroupSource {
  channels: readonly Channel[]
  favouriteIds: ReadonlySet<number>
  /** Newest first. */
  recentIds: readonly number[]
  hideAdult: boolean
  labels: GroupLabels
}

/* A provider's group name can be anything, so the keys of the page's own lists start with a character none has. */
export const FAVOURITES_KEY = '\u0000favourites'
export const RECENT_KEY = '\u0000recent'
export const SPORT_KEY = '\u0000sport'
const countryKey = (code: string): string => `\u0000country:${code}`

/** The lists that repeat channels filed elsewhere. */
const isOwnList = (group: ChannelGroup): boolean => group.key === FAVOURITES_KEY || group.key === RECENT_KEY

/** Appends to a map of lists, keeping the order in which the keys first came up. */
function file<T>(lists: Map<string, T[]>, key: string, item: T): void {
  const list = lists.get(key)
  if (list) list.push(item)
  else lists.set(key, [item])
}

/** A home group's name loses the country every group there shares, unless two would then read the same. */
function homeTitles(names: readonly string[]): Map<string, string> {
  const uses = new Map<string, number>()
  for (const name of names) {
    const short = withoutCountryLabel(name)
    uses.set(short, (uses.get(short) ?? 0) + 1)
  }
  return new Map(
    names.map((name) => {
      const short = withoutCountryLabel(name)
      return [name, uses.get(short) === 1 ? short : name.trim()]
    })
  )
}

/** The names of the groups that are another country's than the provider's own. */
function foreignGroups(channels: readonly Channel[]): Set<string> {
  const home = homeCountry(channels)
  return new Set([...new Set(channels.map((channel) => channel.group))].filter((name) => isForeignGroup(name, home)))
}

/**
 * The channels of the Live TV page's sport group for a row of their logos, in the same order: each once, the copy the
 * provider lists first ("beIN SPORTS 1 HD" and "FHD" are one channel there).
 */
export function sportChannelRow(channels: readonly Channel[]): Channel[] {
  const real = channels.filter((channel) => isRealChannel(channel.name))
  const foreignNames = foreignGroups(real)
  const byName = new Map<string, Channel>()
  for (const channel of real) {
    if (channel.adult || isNoticeGroup(channel.group) || foreignNames.has(channel.group) || !isSportChannel(channel)) continue
    const name = shortChannelName(channel.name).toLocaleLowerCase('en')
    if (!byName.has(name)) byName.set(name, channel)
  }
  return beinSportsFirst([...byName.values()])
}

/**
 * The provider's channels as the Live TV page lists them. The home country's sport channels stand together near the
 * top, beIN SPORTS first, and are not listed again in their own groups; the provider's notice groups and filler
 * entries are left out.
 * Until the over-18 answer no adult channel is in any list; a group of nothing else keeps its entry, locked.
 */
export function liveGroups({ channels, favouriteIds, recentIds, hideAdult, labels }: GroupSource): LiveGroups {
  const real = channels.filter((channel) => isRealChannel(channel.name))
  const adultOnly = adultGroups(real)
  const shown = hideAdult ? real.filter((channel) => !channel.adult) : real

  const foreignNames = foreignGroups(real)

  const sport: Channel[] = []
  const homeLists = new Map<string, Channel[]>()
  const foreignLists = new Map<string, Channel[]>()
  for (const channel of real) {
    const { group } = channel
    if (isNoticeGroup(group)) continue
    const isForeign = foreignNames.has(group)
    if (adultOnly.has(group)) {
      file(isForeign ? foreignLists : homeLists, group, channel)
      continue
    }
    if (hideAdult && channel.adult) continue
    if (!isForeign) {
      if (isSportChannel(channel)) sport.push(channel)
      else file(homeLists, group, channel)
      continue
    }
    const country = groupCountry(group)
    file(foreignLists, country !== null && labels.country(country) !== null ? countryKey(country) : group, channel)
  }

  const byId = new Map(shown.map((channel) => [channel.id, channel]))
  const recent = [...new Set(recentIds)].flatMap((id) => byId.get(id) ?? [])
  const favourites = shown.filter((channel) => favouriteIds.has(channel.id))
  const own = (key: string, title: string, list: Channel[]): ChannelGroup[] =>
    list.length ? [{ key, title, channels: list, isLocked: false }] : []
  const isLocked = (key: string): boolean => hideAdult && adultOnly.has(key)
  const titles = homeTitles([...homeLists.keys()])

  return {
    home: [
      ...own(FAVOURITES_KEY, labels.favourites, favourites),
      ...own(RECENT_KEY, labels.recent, recent),
      ...own(SPORT_KEY, labels.sport, beinSportsFirst(sport)),
      ...[...homeLists].map(([name, list]) => ({ key: name, title: titles.get(name) || labels.unnamed, channels: list, isLocked: isLocked(name) }))
    ],
    foreign: [...foreignLists].map(([key, list]) => {
      const country = groupCountry(list[0]?.group ?? '')
      const name = country !== null && key === countryKey(country) ? labels.country(country) : key.trim()
      return { key, title: name || labels.unnamed, channels: list, isLocked: isLocked(key) }
    })
  }
}

/** The channel the page opens on: the one watched last, else the first one listed. */
export function firstChannel({ home, foreign }: LiveGroups): Channel | null {
  const open = [...home, ...foreign].filter((group) => !group.isLocked)
  const recent = open.find((group) => group.key === RECENT_KEY)
  return (recent ?? open.find((group) => !isOwnList(group)))?.channels[0] ?? null
}

/**
 * The group whose channels are listed: the one picked while it is still there, else the one the selected channel is
 * filed in, so the page opens on that channel among its neighbours.
 */
export function openGroup({ home, foreign }: LiveGroups, pickedKey: string | null, channelId: number | null): ChannelGroup | null {
  const all = [...home, ...foreign]
  return (
    all.find((group) => group.key === pickedKey) ??
    all.find((group) => !isOwnList(group) && !group.isLocked && group.channels.some((channel) => channel.id === channelId)) ??
    all[0] ??
    null
  )
}
