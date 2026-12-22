import { catalogueKey } from '@shared/catalogueKey'
import { displayTitle } from '@shared/title'
import type { VodItem } from '@shared/types'
import type { FactsByTitle } from './catalogueFacts'

/** An entry by its number at the provider, which is all a saved row keeps of it. */
type EntryRef = Pick<VodItem, 'kind' | 'id'>

/**
 * Which of the provider's entries are one title. A provider files a film or a series once per copy (4K, dubbed, one
 * per category); every list shows one card for them, and the title's page offers the others as versions.
 */
export interface TitleGroups {
  /** The same for every copy of a title. It can change while TMDB is still asked, so nothing may rely on a kept one. */
  keyOf: (item: EntryRef) => string
  /** The title's entries, the given one first. */
  copies: (item: VodItem) => VodItem[]
  /** The entries of the title with that key; none when the provider does not carry it. */
  ofKey: (key: string) => readonly VodItem[]
  /** The title's TMDB number, when it is known. */
  tmdbIdOf: (item: EntryRef) => number | null
}

interface Group {
  key: string
  items: VodItem[]
  tmdbId: number | null
}

/** Before the catalogue is there, and where nothing says which entries belong together. */
export const EACH_ITS_OWN: TitleGroups = {
  keyOf: catalogueKey,
  copies: (item) => [item],
  ofKey: () => [],
  tmdbIdOf: () => null
}

/* Reading a name takes long enough to be done once per entry: the groups are made again with every title looked up. */
const namesRead = new WeakMap<VodItem, { name: string; year: number | null }>()

function readName(item: VodItem): { name: string; year: number | null } {
  const kept = namesRead.get(item)
  if (kept) return kept
  const { title, year } = displayTitle(item.name)
  const read = { name: title.toLocaleLowerCase('tr').trim(), year }
  namesRead.set(item, read)
  return read
}

/** The key of a title TMDB has a number for, whether or not the provider carries it. */
export const tmdbKey = (kind: VodItem['kind'], tmdbId: number): string => `${kind}#${tmdbId}`

/**
 * Groups the entries by what is known of them. Entries TMDB files under one number are one title, whatever they are
 * called. The others (not looked up yet, unknown to TMDB, adult ones) go by their name:
 * - with a year, they join the title of that name and that year, or make their own;
 * - without one, they join the only title of that name; when several share it, which one is meant cannot be told, so
 *   they make their own.
 * So two films that share a name are never joined: their numbers or their years differ. A film never joins a series,
 * nor an adult entry an ordinary one, and the order of the entries does not matter.
 */
function group(pool: readonly VodItem[], facts: FactsByTitle): { byEntry: Map<string, Group>; byKey: Map<string, Group> } {
  const byEntry = new Map<string, Group>()
  const byKey = new Map<string, Group>()
  /* Every title of a name, and the ones among them that a year stands for. */
  const byName = new Map<string, Set<Group>>()
  const byNameAndYear = new Map<string, Set<Group>>()

  const add = (map: Map<string, Set<Group>>, key: string, title: Group): void => {
    const titles = map.get(key)
    if (titles) titles.add(title)
    else map.set(key, new Set([title]))
  }
  const titleOf = (key: string, tmdbId: number | null): Group => {
    const title = byKey.get(key) ?? { key, items: [], tmdbId }
    byKey.set(key, title)
    return title
  }
  const join = (item: VodItem, title: Group): void => {
    title.items.push(item)
    byEntry.set(catalogueKey(item), title)
  }
  const only = (titles: Set<Group> | undefined): Group | null => {
    const [first] = titles ?? []
    return first && titles?.size === 1 ? first : null
  }
  const nameOf = (item: VodItem): string => `${item.kind}${item.adult ? '!' : ''}:${readName(item).name}`

  const withYear: VodItem[] = []
  const withoutYear: VodItem[] = []
  for (const item of pool) {
    const fact = facts.get(catalogueKey(item))
    const { year } = readName(item)
    if (!fact || fact.tmdbId === null) {
      if (year === null) withoutYear.push(item)
      else withYear.push(item)
      continue
    }
    const title = titleOf(tmdbKey(item.kind, fact.tmdbId), fact.tmdbId)
    join(item, title)
    const name = nameOf(item)
    add(byName, name, title)
    /* A provider's year is often one off TMDB's: a copy not looked up yet may carry either. */
    if (year !== null) add(byNameAndYear, `${name}|${year}`, title)
    if (fact.year !== null) add(byNameAndYear, `${name}|${fact.year}`, title)
  }

  for (const item of withYear) {
    const name = nameOf(item)
    const key = `${name}|${readName(item).year}`
    const title = only(byNameAndYear.get(key)) ?? titleOf(key, null)
    join(item, title)
    add(byName, name, title)
  }
  for (const item of withoutYear) {
    const name = nameOf(item)
    join(item, only(byName.get(name)) ?? titleOf(name, null))
  }
  return { byEntry, byKey }
}

/** The titles of a catalogue. Worked out when first asked: most pages open without a list of the provider's. */
export function buildTitleGroups(pool: readonly VodItem[], facts: FactsByTitle): TitleGroups {
  let made: ReturnType<typeof group> | null = null
  const groups = (): ReturnType<typeof group> => (made ??= group(pool, facts))
  const groupOf = (item: EntryRef): Group | undefined => groups().byEntry.get(catalogueKey(item))

  return {
    keyOf: (item) => groupOf(item)?.key ?? catalogueKey(item),
    copies: (item) => [item, ...(groupOf(item)?.items ?? []).filter((copy) => copy.id !== item.id)],
    ofKey: (key) => groups().byKey.get(key)?.items ?? [],
    tmdbIdOf: (item) => groupOf(item)?.tmdbId ?? null
  }
}

/** How many titles the entries are. */
export function countTitles(items: readonly VodItem[], groups: TitleGroups): number {
  return new Set(items.map(groups.keyOf)).size
}

/** One entry per title, the first of its copies in the order given, at most [limit]. */
export function onePerTitle(items: readonly VodItem[], groups: TitleGroups, limit = Infinity): VodItem[] {
  const seen = new Set<string>()
  const picked: VodItem[] = []
  for (const item of items) {
    if (picked.length >= limit) break
    const key = groups.keyOf(item)
    if (seen.has(key)) continue
    seen.add(key)
    picked.push(item)
  }
  return picked
}
