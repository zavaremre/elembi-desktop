import type { Favorite, FavoriteKind, VodItem } from '@shared/types'
import { tmdbKey, type TitleGroups } from './titleGroups'

const favoriteKey = (kind: FavoriteKind, id: number): string => `${kind}:${id}`

/** A title or channel as the place with the heart knows it. */
export interface FavoriteTitle {
  kind: FavoriteKind
  id: number
  /** On a TMDB title's page, the provider's entry it plays. */
  entry?: VodItem | null
}

/** What a heart saves. */
export interface FavoriteDraft extends FavoriteTitle {
  title: string
  image: string | null
}

/** TMDB's rows and the provider's get the same key for one title; a channel is its own. */
function ownKey({ kind, id }: FavoriteTitle, groups: TitleGroups): string {
  if (kind === 'live') return favoriteKey(kind, id)
  if (kind === 'tmdb-movie') return tmdbKey('vod', id)
  if (kind === 'tmdb-tv') return tmdbKey('series', id)
  return groups.keyOf({ kind, id })
}

/**
 * What the provider's lists call the title of a TMDB page. Only for an entry TMDB's number is not known of: with it
 * the two already share a key, or they are two titles and the page was matched by a name they share.
 */
function providerKey({ entry }: FavoriteTitle, groups: TitleGroups): string | null {
  if (!entry || groups.tmdbIdOf(entry) !== null) return null
  const key = groups.keyOf(entry)
  /* An entry the lists do not hold goes by its number alone, which is another film's at another provider. */
  return groups.ofKey(key).length > 0 ? key : null
}

const keysOf = (title: FavoriteTitle, groups: TitleGroups): string[] =>
  [ownKey(title, groups), providerKey(title, groups)].filter((key) => key !== null)

/** Every key a saved row answers to. */
export const savedKeys = (row: Favorite, groups: TitleGroups): string[] =>
  row.providerKey ? [ownKey(row, groups), row.providerKey] : [ownKey(row, groups)]

/** Whether the title has a heart, wherever it was given: [saved] holds the savedKeys of every row. */
export const isFavorite = (title: FavoriteTitle, saved: ReadonlySet<string>, groups: TitleGroups): boolean =>
  keysOf(title, groups).some((key) => saved.has(key))

/** The rows a title was saved under: from before one heart stood for all its copies, there can be several. */
export function rowsOf(title: FavoriteTitle, rows: readonly Favorite[], groups: TitleGroups): Favorite[] {
  const keys = new Set(keysOf(title, groups))
  return rows.filter((row) => savedKeys(row, groups).some((key) => keys.has(key)))
}

/** One row per title, the first of them; the others stay saved. */
export function oneRowPerTitle(rows: readonly Favorite[], groups: TitleGroups): Favorite[] {
  const seen = new Set<string>()
  return rows.filter((row) => {
    const keys = savedKeys(row, groups)
    const isNew = !keys.some((key) => seen.has(key))
    for (const key of keys) seen.add(key)
    return isNew
  })
}

export function favoriteRow(draft: FavoriteDraft, groups: TitleGroups, added: number): Favorite {
  const { kind, id, title, image } = draft
  const provider = providerKey(draft, groups)
  return { key: favoriteKey(kind, id), kind, id, title, image, added, ...(provider ? { providerKey: provider } : {}) }
}
