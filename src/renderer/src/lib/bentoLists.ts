import { splitTitleYear } from '@shared/title'
import type { Translate } from '@/i18n'
import type { ListView } from '@/pages/ListPage'
import type { MediaKind, TmdbItem, VodItem } from '@shared/types'

/**
 * The lists behind the Films and Series bento's many-title tiles. A tile that previews several titles opens
 * the whole list it previews; a tile about one title opens that title.
 * - trending: this week's trending titles the provider carries ("Çok konuşulanlar"), in TMDB's order.
 * - top-rated: TMDB's best rated titles the provider carries.
 * - best-rated: the provider's own best rated, when TMDB cannot vouch for enough titles.
 * - latest: the catalogue's latest additions, when TMDB knows none of the week's titles at the provider.
 */
export type BentoList = 'trending' | 'top-rated' | 'best-rated' | 'latest'

/** A bento list as a showcase collection: the list and the page's kind (films or series). */
export type BentoCollection = `bento-${BentoList}-${MediaKind}`

/** The posters the "Çok konuşulanlar" tile fans out (Bento.kt FAN). */
export const FAN_SIZE = 3
/** A provider rating of 10 is noise more often than a masterpiece (Android TV TitleBrowserPage.kt NOISY_RATING). */
export const NOISY_RATING = 9.95
/** How many titles a list taken from the catalogue holds, as many as TMDB's popular list keeps at most. */
export const CATALOGUE_LIST = 40

const BENTO_LISTS: readonly BentoList[] = ['trending', 'top-rated', 'best-rated', 'latest']
const KINDS: readonly MediaKind[] = ['movie', 'tv']

export function bentoCollection(list: BentoList, kind: MediaKind): BentoCollection {
  return `bento-${list}-${kind}`
}

/** The list and kind a collection id names, or null when it is not one of the bento's. */
export function parseBentoCollection(id: string | null): { list: BentoList; kind: MediaKind } | null {
  if (!id?.startsWith('bento-')) return null
  for (const list of BENTO_LISTS) {
    for (const kind of KINDS) if (id === bentoCollection(list, kind)) return { list, kind }
  }
  return null
}

export function isBentoCollection(id: string | null): id is BentoCollection {
  return parseBentoCollection(id) !== null
}

const withPosters = (items: readonly TmdbItem[]): TmdbItem[] => items.filter((item) => item.poster)

/**
 * The titles the "Çok konuşulanlar" tile previews and its list shows: this week's trending titles the
 * provider carries, those with a poster, in TMDB's order, so the three fanned posters are always the list's
 * first three. When fewer than three of the week's titles are at the provider, TMDB's popular titles there
 * stand in (five pages of them, so a catalogue that is not this week's still fills the fan).
 */
export function talkedAbout(trending: readonly TmdbItem[], popular: readonly TmdbItem[]): TmdbItem[] {
  const week = withPosters(trending)
  if (week.length >= FAN_SIZE) return week
  const known = withPosters(popular)
  return known.length > week.length ? known : week
}

/** One entry per title, in the order given: a film's copies (4K, dubbed) share its name and year. */
function onePerTitle(items: readonly VodItem[], limit: number): VodItem[] {
  const seen = new Set<string>()
  const picked: VodItem[] = []
  for (const item of items) {
    const { title, year } = splitTitleYear(item.name)
    const key = `${item.kind}:${title.toLocaleLowerCase('tr').trim()}:${year ?? ''}`
    if (seen.has(key)) continue
    seen.add(key)
    picked.push(item)
    if (picked.length === limit) break
  }
  return picked
}

/** The provider's own best rated: rated, its tens left out, highest first, one entry per title, at most [limit]. */
export function catalogueBestRated(items: readonly VodItem[], limit: number): VodItem[] {
  const rated = items
    .filter((item) => (item.rating ?? 0) > 0 && (item.rating ?? 0) < NOISY_RATING)
    .sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0))
  return onePerTitle(rated, limit)
}

/** The catalogue's latest additions, newest first, one entry per title, at most [limit]. */
export function latestAdditions(items: readonly VodItem[], limit: number): VodItem[] {
  return onePerTitle(
    [...items].sort((a, b) => b.added - a.added),
    limit
  )
}

/** What a bento list page is built from: the lists the app already holds, nothing asked again. */
export interface BentoSources {
  /** talkedAbout for each kind. */
  talked: { movie: TmdbItem[]; tv: TmdbItem[] }
  topRated: { movie: TmdbItem[]; tv: TmdbItem[] }
  catalogue: { movie: VodItem[]; tv: VodItem[] }
}

type BentoListView = Extract<ListView, { kind: 'tmdb' | 'provider' }>

/** The list page a bento tile opens, with the same words as the tile. */
export function bentoListView(list: BentoList, kind: MediaKind, sources: BentoSources, t: Translate): BentoListView {
  if (list === 'trending') {
    const items = sources.talked[kind]
    return {
      kind: 'tmdb',
      caption: t('bento.popular'),
      title: t('bento.popularTitle'),
      meta: [t('bento.popularNote'), t('bento.atProvider', { n: items.length })].join(' · '),
      items
    }
  }
  if (list === 'top-rated') {
    const items = withPosters(sources.topRated[kind])
    return {
      kind: 'tmdb',
      title: t('bento.topRated'),
      meta: [t('bento.topRatedNote'), t('bento.atProvider', { n: items.length })].join(' · '),
      items
    }
  }
  if (list === 'latest') {
    const items = latestAdditions(sources.catalogue[kind], CATALOGUE_LIST)
    return {
      kind: 'provider',
      caption: t('bento.latest'),
      title: t('bento.latestTitle'),
      meta: [t('bento.latestNote'), t('row.meta.titles', { n: items.length })].join(' · '),
      items
    }
  }
  const items = catalogueBestRated(sources.catalogue[kind], CATALOGUE_LIST)
  return {
    kind: 'provider',
    title: t('bento.topRated'),
    meta: [t('bento.providerScoreNote'), t('row.meta.titles', { n: items.length })].join(' · '),
    items
  }
}
