/** A language by its name in the interface's language ("de" → "Almanca"), or null for a code that is none. */
export function languageName(code: string, locale: string): string | null {
  try {
    const name = new Intl.DisplayNames(locale, { type: 'language' }).of(code)
    /* A code Intl does not know comes back as it went in. */
    return name && name !== code ? name.charAt(0).toLocaleUpperCase(locale) + name.slice(1) : null
  } catch {
    /* TMDB's "xx" and the like are no language tags; Intl refuses them. */
    return null
  }
}
