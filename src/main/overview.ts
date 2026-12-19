/** One entry of TMDB's `translations` (append_to_response=translations). */
export interface RawTranslation {
  iso_639_1?: string
  iso_3166_1?: string
  /* `title` for a film, `name` for a series; empty when that language has no title of its own. */
  data?: { overview?: string; title?: string; name?: string }
}

/**
 * The plot to show when TMDB has none in the interface language (many films have no Turkish overview): English
 * first, US English before the others, then the title's own language, then any. The translations come in the
 * same request as the detail, so this costs nothing more.
 */
export function overviewFallback(
  own: string | null | undefined,
  translations: readonly RawTranslation[] | null | undefined,
  originalLanguage?: string | null
): string {
  const text = own?.trim()
  if (text) return text
  const usable = (translations ?? []).filter((row) => row.data?.overview?.trim())
  const pick =
    usable.find((row) => row.iso_639_1 === 'en' && row.iso_3166_1 === 'US') ??
    usable.find((row) => row.iso_639_1 === 'en') ??
    (originalLanguage ? usable.find((row) => row.iso_639_1 === originalLanguage) : undefined) ??
    usable[0]
  return pick?.data?.overview?.trim() ?? ''
}
