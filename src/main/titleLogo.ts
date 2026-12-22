import { foldName } from './teamNames'

/** A logo or poster of TMDB's: language-neutral art carries no text. */
export interface RawArtwork {
  file_path: string
  iso_639_1: string | null
}

export interface LogoTitle {
  /** The title TMDB gives in the interface's language, which is the original one when nobody has translated it. */
  title: string
  originalTitle: string
  originalLanguage: string
  logos: RawArtwork[]
}

/** The interface's language, then the other one Elembi speaks. */
export function artworkLanguages(interfaceLanguage: string): [string, string] {
  const primary = interfaceLanguage.slice(0, 2)
  return [primary, primary === 'tr' ? 'en' : 'tr']
}

const letters = (title: string): string => foldName(title).replace(/ /g, '')

function isLatin(title: string): boolean {
  const found = title.match(/\p{L}/gu)
  return found !== null && found.every((letter) => /\p{Script=Latin}/u.test(letter))
}

const inLanguage = (logos: RawArtwork[], language: string | null): RawArtwork | undefined =>
  logos.find(({ iso_639_1 }) => (iso_639_1 || null) === language)

/**
 * The original language, when the title goes by its original name here and that name can be read: "La casa de papel" is
 * called so in Turkey, where the English logo ("Money Heist") names a series nobody knows. Null for a title with a
 * name of its own in this language, and for one written in another script.
 */
function logoLanguage({ title, originalTitle, originalLanguage }: Omit<LogoTitle, 'logos'>): string | null {
  if (!originalLanguage || !isLatin(originalTitle)) return null
  return letters(title) === letters(originalTitle) ? originalLanguage : null
}

/**
 * The logo a title is shown with: the interface's language; then the original one where the title keeps its original
 * name; then the other language; then art without text, and whatever is left. TMDB lists them in an order of its own.
 * `askOriginal` reads the logos of a language the title's own answer did not carry. It is called only when they are
 * needed, and when it fails the title goes on to the next choice. (elembi-mobile packages/core and the Kotlin shared
 * module keep the same order.)
 */
export async function chooseLogo(
  { logos, ...title }: LogoTitle,
  interfaceLanguage: string,
  askOriginal: (language: string) => Promise<RawArtwork[]>
): Promise<string | null> {
  const [primary, other] = artworkLanguages(interfaceLanguage)
  const own = inLanguage(logos, primary)
  if (own) return own.file_path

  const original = logoLanguage(title)
  if (original && original !== primary) {
    const answered = original === other ? logos : await askOriginal(original).catch(() => [])
    const kept = inLanguage(answered, original)
    if (kept) return kept.file_path
  }

  const next = inLanguage(logos, other) ?? inLanguage(logos, null) ?? inLanguage(logos, title.originalLanguage) ?? logos[0]
  return next?.file_path ?? null
}
