import { groupCountry, knownCountry, normalizeForSearch } from '@shared/titleTwins'

/*
 * Which of a provider's channel groups are its own country's and which are another's. From elembi-mobile
 * packages/core liveCategory.ts (liveCategory, homeCountry, isForeignGroup), which the phones' Live TV splits by;
 * the rules and their names are kept the same.
 */

export type LiveCategory =
  | 'sports'
  | 'news'
  | 'documentary'
  | 'kids'
  | 'music'
  | 'cinema'
  | 'series'
  | 'religious'
  | 'national'
  | 'foreign'
  | 'general'

/*
 * Words a group's name is read for, checked in this order: what the channels show comes before where they are from,
 * so "DE | SPORTS" is sports and "[INT] Yabancı" foreign. Matched as whole words on the folded name.
 */
const TOPICS: readonly [LiveCategory, readonly string[]][] = [
  ['sports', ['spor', 'sport', 'sports', 'bein', 'eurosport', 'futbol', 'football', 'nba']],
  ['news', ['haber', 'news', 'nachrichten', 'noticias', 'info', 'actualites']],
  ['documentary', ['belgesel', 'documentary', 'documentaries', 'docu', 'doku', 'discovery', 'nat', 'geo', 'history']],
  ['kids', ['cocuk', 'kids', 'kid', 'children', 'cartoon', 'cartoons', 'kinder', 'enfants', 'infantil']],
  ['music', ['muzik', 'music', 'musik', 'musique', 'musica']],
  ['cinema', ['sinema', 'cinema', 'film', 'filmler', 'movie', 'movies', 'kino']],
  ['series', ['dizi', 'diziler', 'series', 'serien']],
  ['religious', ['dini', 'din', 'islam', 'islami', 'kuran', 'religious', 'religion']],
  ['national', ['ulusal', 'national', 'yerel', 'local', 'bolgesel']]
]

const FOREIGN = ['yabanci', 'foreign', 'int', 'intl', 'international', 'world']

/** What a group's channels show, read from its name. */
export function liveCategory(groupName: string): LiveCategory {
  const words = new Set(normalizeForSearch(groupName).split(' '))
  const topic = TOPICS.find(([, names]) => names.some((word) => words.has(word)))
  if (topic) return topic[0]
  return FOREIGN.some((word) => words.has(word)) ? 'foreign' : 'general'
}

/** A channel's group: its name, and the label the main process took off that name (Channel.groupCountry). */
type LabelledGroup = { group: string; groupCountry?: string }

/** The country a channel's group is labelled with, in its name or beside it, or null. */
export function countryOfGroup({ group, groupCountry: label = '' }: LabelledGroup): string | null {
  return groupCountry(group) ?? knownCountry(label)
}

/**
 * The provider's own country: the one its first labelled group is from, in the provider's order (a panel lists its
 * home channels first), or null when no group carries a label.
 */
export function homeCountry(groups: readonly LabelledGroup[]): string | null {
  for (const group of groups) {
    const country = countryOfGroup(group)
    if (country) return country
  }
  return null
}

/** Whether a group belongs under "Yurt dışı": labelled with another country, or named foreign. */
export function isForeignGroup(groupName: string, home: string | null, country = groupCountry(groupName)): boolean {
  if (country !== null && country !== home) return true
  return liveCategory(groupName) === 'foreign'
}

/** The country label at either end of a group's name, set apart: "[TR] ", "TR | ", " | TR". */
const LEADING_LABEL = /^\s*(?:[[(]\s*[a-z]{2}\s*[\])]|[a-z]{2}\s*[|:\-/]+)\s*/i
const TRAILING_LABEL = /\s*[|:\-/]+\s*[a-z]{2}\s*$/i

/**
 * A home group's name without the home country's label: "TR | Ulusal" is "Ulusal" beside a list where every other
 * group is the same country's. The whole name stays when nothing else is left.
 */
export function withoutCountryLabel(groupName: string): string {
  const name = groupName.trim()
  if (groupCountry(name) === null) return name
  return name.replace(LEADING_LABEL, '').replace(TRAILING_LABEL, '').trim() || name
}
