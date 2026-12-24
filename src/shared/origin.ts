/** Made at home, or anywhere else. */
export type Origin = 'domestic' | 'foreign'

/** The language of a title made at home, as TMDB writes it. */
const HOME_LANGUAGE = 'tr'

/** Whether titles are told apart by origin: only for who reads the app in Turkish, as "domestic" means nothing to others. */
export const tellsOrigins = (interfaceLanguage: string): boolean => interfaceLanguage.slice(0, 2) === HOME_LANGUAGE

/** Where a title comes from, by the language it was made in; null while that is not known. */
export function originOf(originalLanguage: string | null | undefined): Origin | null {
  if (!originalLanguage) return null
  return originalLanguage === HOME_LANGUAGE ? 'domestic' : 'foreign'
}
