import type { TitlePicture } from '../shared/types'
import { artworkLanguages, type RawArtwork } from './titleLogo'

/** Of each kind. A well known film has hundreds, most of them the same scene or poster in another cut. */
const MAX_PICTURES = 30

export interface GallerySource {
  /** The two the page itself shows: the gallery opens with them. */
  backdrop: string | null
  poster: string | null
  backdrops: RawArtwork[]
  posters: RawArtwork[]
}

/** In the order of `languages`; TMDB's own order within one, which is by votes. */
const byLanguage = (art: RawArtwork[], languages: readonly (string | null)[]): string[] =>
  languages.flatMap((language) => art.filter((item) => (item.iso_639_1 || null) === language).map((item) => item.file_path))

const firstOfEach = (first: string | null, rest: string[]): string[] =>
  [...new Set(first ? [first, ...rest] : rest)].slice(0, MAX_PICTURES)

/**
 * The scenes and the posters TMDB sent with a title. A scene is best without words on it, a poster in the viewer's own
 * language: each kind is sorted that way, scenes first.
 */
export function titleGallery({ backdrop, poster, backdrops, posters }: GallerySource, interfaceLanguage: string): TitlePicture[] {
  const languages = artworkLanguages(interfaceLanguage)
  return [
    ...firstOfEach(backdrop, byLanguage(backdrops, [null, ...languages])).map((path) => ({ path, kind: 'scene' as const })),
    ...firstOfEach(poster, byLanguage(posters, [...languages, null])).map((path) => ({ path, kind: 'poster' as const }))
  ]
}
