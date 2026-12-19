import type { MediaKind, TmdbItem } from '../shared/types'
import type { RawTranslation } from './overview'

/*
 * Panels name their titles in Turkish whatever the interface speaks: TMDB in English says "Interstellar", the
 * catalogue "Yıldızlararası". A list read in English is therefore also read in Turkish (one request, cached as
 * the English one), and each title carries its Turkish name for matching. Ported from elembi-mobile 1c326f2,
 * which does the same for the director's films.
 */

/** The language panels name their titles in. */
export const CATALOGUE_LANG = 'tr-TR'

/** Whether TMDB is already asked in the panel's language, so its titles are the names the catalogue uses. */
export function speaksCatalogueLanguage(tmdbLang: string): boolean {
  return tmdbLang.slice(0, 2).toLowerCase() === CATALOGUE_LANG.slice(0, 2)
}

/** A list row as TMDB sends it: only what tells the title apart and names it. */
export interface RawTitled {
  id: number
  media_type?: string
  title?: string
  name?: string
}

/**
 * The items with the Turkish title from the same list read in Turkish, matched by kind and id (a film and a
 * series share id numbers). An item whose Turkish title is the one it already has, or which the Turkish list
 * lacks, is left as it was.
 */
export function withCatalogueTitles<T extends TmdbItem>(
  items: T[],
  catalogue: readonly RawTitled[] | null | undefined,
  kindHint: MediaKind
): T[] {
  if (!catalogue?.length) return items
  const titles = new Map<string, string>()
  for (const row of catalogue) {
    const kind = row.media_type === 'movie' || row.media_type === 'tv' ? row.media_type : kindHint
    const title = (row.title || row.name || '').trim()
    if (title) titles.set(`${kind}:${row.id}`, title)
  }
  return items.map((item) => {
    const title = titles.get(`${item.kind}:${item.id}`)
    if (!title || title === item.title || title === item.originalTitle) return item
    return { ...item, catalogueTitle: title }
  })
}

/** The Turkish title among a title's translations (same request as its page), or null when TMDB has none. */
export function catalogueTitleOf(translations: readonly RawTranslation[] | null | undefined): string | null {
  const language = CATALOGUE_LANG.slice(0, 2)
  const turkish = (translations ?? []).find((row) => row.iso_639_1 === language && (row.data?.title || row.data?.name)?.trim())
  return (turkish?.data?.title || turkish?.data?.name)?.trim() || null
}
