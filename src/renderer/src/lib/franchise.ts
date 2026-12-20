import type { FranchiseQuery, MediaKind, NamedRef } from '@shared/types'

/**
 * Which studio, universe or channel a title page's studio row ("Marvel Sinematik Evreni", "Pixar yapımları",
 * "HBO dizileri") is read from. Pure, with every list here and its reason, so the phones (packages/core) and
 * Android TV (Kotlin) can port it line for line. Ids are TMDB's (checked against the API on 2026-12-20).
 *
 * A row named after a studio is worth a place only when the studio is a brand people choose films by. TMDB lists a
 * film's distributor, financiers and one-film production shells beside its studio, so only the studios listed
 * below make a row; a company in neither list is left out too (an unknown name says nothing to the viewer).
 */

/** A universe TMDB tags with one keyword: wider than one film series, narrower than a studio. */
export interface Universe {
  keyword: number
  name: { tr: string; en: string }
}

/**
 * Universes come first: "Spider-Man: Eve Dönüş Yok" is Columbia's and Marvel Studios', and what joins it to the
 * other films is the Marvel Cinematic Universe. Films only (the keyword is a film's).
 */
export const UNIVERSES: readonly Universe[] = [
  { keyword: 180547, name: { tr: 'Marvel Sinematik Evreni', en: 'Marvel Cinematic Universe' } },
  { keyword: 312528, name: { tr: 'DC Evreni', en: 'DC Universe' } },
  { keyword: 229266, name: { tr: 'DC Genişletilmiş Evreni', en: 'DC Extended Universe' } },
  { keyword: 380322, name: { tr: 'MonsterVerse', en: 'MonsterVerse' } }
]

/** A brand and the TMDB records it is filed under (TMDB keeps one studio under several names). */
export interface Brand {
  name: string
  ids: readonly number[]
}

/**
 * Film studios that are brands, in the order a film with two of them is filed: animation studios first (an
 * animation studio says more about an animated film than the comic it came from: "Örümcek-Adam: Örümcek Evreninde"
 * is Sony Pictures Animation's and Marvel's), then the comic and saga houses, then labels known for a kind of
 * film, then Turkish studios with a recognisable body of work.
 */
export const FRANCHISE_STUDIOS: readonly Brand[] = [
  { name: 'Pixar', ids: [3] },
  { name: 'Walt Disney Animation Studios', ids: [6125] },
  { name: 'DreamWorks Animation', ids: [521] },
  { name: 'Studio Ghibli', ids: [10342] },
  { name: 'Illumination', ids: [6704] },
  { name: 'Sony Pictures Animation', ids: [2251] },
  { name: 'LAIKA', ids: [11537] },
  { name: 'Aardman', ids: [297] },
  { name: 'Blue Sky Studios', ids: [9383] },
  /*
   * Marvel Studios, Marvel Entertainment, Marvel Enterprises (the 2002 Spider-Man), Marvel Animation, Marvel
   * Entertainment Group (X-Men, 2000), Marvel Knights (Ghost Rider), Marvel Films.
   */
  { name: 'Marvel', ids: [420, 7505, 19551, 13252, 160251, 11106, 108634] },
  /* DC Studios, DC Films, DC, DC Entertainment. */
  { name: 'DC', ids: [184898, 128064, 429, 9993] },
  { name: 'Lucasfilm', ids: [1, 108270] },
  { name: 'Blumhouse', ids: [3172] },
  { name: 'A24', ids: [41077] },
  { name: 'Amblin Entertainment', ids: [56] },
  { name: 'BKM', ids: [25350, 15268, 124098] },
  { name: 'TAFF Pictures', ids: [37124] }
]

/**
 * Distributors and financiers too broad to say anything about a film: each puts its name on hundreds of films
 * of every kind ("Warner Bros. yapımları" would be half the catalogue). Never a row, even if one were added to the
 * list above; kept here so the reason is written down and tested.
 */
export const BROAD_COMPANIES: readonly NamedRef[] = [
  { id: 174, name: 'Warner Bros. Pictures' },
  { id: 33, name: 'Universal Pictures' },
  { id: 4, name: 'Paramount Pictures' },
  { id: 5, name: 'Columbia Pictures' },
  { id: 34, name: 'Sony Pictures' },
  { id: 25, name: '20th Century Fox' },
  { id: 127928, name: '20th Century Studios' },
  { id: 2, name: 'Walt Disney Pictures' },
  { id: 3166, name: 'Walt Disney Productions' },
  { id: 21, name: 'Metro-Goldwyn-Mayer' },
  { id: 12, name: 'New Line Cinema' },
  { id: 1632, name: 'Lionsgate' },
  { id: 10146, name: 'Focus Features' },
  { id: 7295, name: 'Relativity Media' },
  { id: 923, name: 'Legendary Pictures' },
  { id: 178464, name: 'Netflix' },
  { id: 145174, name: 'Netflix International Pictures' },
  { id: 882, name: 'TOHO' }
]

/**
 * Channels and platforms whose own series are a brand ("HBO dizileri"): premium channels and streaming platforms,
 * Turkish ones included. HBO is HBO, HBO Max and Max.
 */
export const NETWORK_BRANDS: readonly Brand[] = [
  { name: 'HBO', ids: [49, 3186, 6783] },
  { name: 'Netflix', ids: [213] },
  { name: 'Apple TV+', ids: [2552] },
  { name: 'Disney+', ids: [2739] },
  { name: 'Prime Video', ids: [1024] },
  { name: 'Hulu', ids: [453] },
  { name: 'FX', ids: [88] },
  { name: 'AMC', ids: [174] },
  { name: 'Showtime', ids: [67] },
  { name: 'Starz', ids: [318] },
  { name: 'BluTV', ids: [1747] },
  { name: 'Exxen', ids: [4405] },
  { name: 'GAİN', ids: [4409] },
  { name: 'puhutv', ids: [1925] }
]

/**
 * Broadcast channels that air every kind of series, the networks' "Warner Bros.": never a row. A series made for
 * one of them and a platform (Kızıl Goncalar: FOX and NOW) gets no network row unless the platform is a brand.
 */
export const BROAD_NETWORKS: readonly NamedRef[] = [
  { id: 2, name: 'ABC' },
  { id: 6, name: 'NBC' },
  { id: 16, name: 'CBS' },
  { id: 19, name: 'FOX' },
  { id: 71, name: 'The CW' },
  { id: 4, name: 'BBC One' },
  { id: 439, name: 'Kanal D' },
  { id: 750, name: 'Show TV' },
  { id: 778, name: 'Star TV' },
  { id: 869, name: 'TRT 1' },
  { id: 36, name: 'atv' },
  { id: 303, name: 'FOX (Türkiye)' },
  { id: 7380, name: 'NOW' }
]

/** What the row is read from and how it is titled. */
export interface FranchiseSource {
  /** universe: titled by its own name; studio: "{name} yapımları"; network: "{name} dizileri". */
  kind: 'universe' | 'studio' | 'network'
  name: string
  query: FranchiseQuery
}

export interface FranchiseFacts {
  kind: MediaKind
  /** Every keyword id of the title (TmdbDetail.keywordIds). */
  keywordIds: readonly number[]
  companies: readonly NamedRef[]
  tvNetworks: readonly NamedRef[]
}

const BROAD_COMPANY_IDS = new Set(BROAD_COMPANIES.map((company) => company.id))
const BROAD_NETWORK_IDS = new Set(BROAD_NETWORKS.map((network) => network.id))

/** The first brand in `brands` order that holds one of `ids`, broad records never counting. */
function firstBrand(brands: readonly Brand[], ids: readonly number[], broad: ReadonlySet<number>): Brand | null {
  const own = new Set(ids.filter((id) => !broad.has(id)))
  return brands.find((brand) => brand.ids.some((id) => own.has(id))) ?? null
}

/**
 * The studio row's source for a title, or null when it has none:
 * - a film tagged with a universe keyword: that universe (by the keyword);
 * - else a film made by a studio of FRANCHISE_STUDIOS: the first in that list's order (by all of the brand's
 *   company records);
 * - a series made for a channel or platform of NETWORK_BRANDS: the first in that list's order;
 * - nothing for a title from broad or unknown companies only.
 */
export function franchiseSource(facts: FranchiseFacts, lang: 'tr' | 'en'): FranchiseSource | null {
  if (facts.kind === 'movie') {
    const keywords = new Set(facts.keywordIds)
    const universe = UNIVERSES.find((entry) => keywords.has(entry.keyword))
    if (universe) return { kind: 'universe', name: universe.name[lang], query: { by: 'keyword', id: universe.keyword } }
    const studio = firstBrand(FRANCHISE_STUDIOS, facts.companies.map((company) => company.id), BROAD_COMPANY_IDS)
    return studio ? { kind: 'studio', name: studio.name, query: { by: 'companies', ids: [...studio.ids] } } : null
  }
  const network = firstBrand(NETWORK_BRANDS, facts.tvNetworks.map((entry) => entry.id), BROAD_NETWORK_IDS)
  return network ? { kind: 'network', name: network.name, query: { by: 'networks', ids: [...network.ids] } } : null
}

/** A stable key for a source, for caching an answer by it. */
export function franchiseKey(source: FranchiseSource | null): string {
  if (!source) return ''
  const { query } = source
  return query.by === 'keyword' ? `keyword:${query.id}` : `${query.by}:${query.ids.join('|')}`
}
