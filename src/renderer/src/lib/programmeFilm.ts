import { displayTitle } from '@shared/title'
import type { EpgEntry, VodItem } from '@shared/types'
import type { ProviderIndex } from './providerIndex'

/** Shorter than this with its adverts is an episode or a show, not a feature film. */
const FILM_MIN_MS = 70 * 60_000
/** A film's year may differ by one between a guide and a catalogue. */
const YEAR_TOLERANCE = 1
const YEAR = /\b(?:19|20)\d{2}\b/g

const isSameYear = (a: number, b: number): boolean => Math.abs(a - b) <= YEAR_TOLERANCE

/**
 * The film in the provider's catalogue that a programme is, or null whenever that is not certain: the wrong film's
 * page is worse than none. It needs a feature's length, a name no series carries, and one film under that name. A
 * year in the programme's name settles which; without one every entry under the name must be of the same year, and a
 * name of a single word ("Dalga") counts only when the description says that year too.
 *
 * Read from the catalogue index alone: no request to the panel or to TMDB.
 */
export function programmeFilm(programme: EpgEntry, index: Pick<ProviderIndex, 'findAll'>): VodItem | null {
  if (programme.stop - programme.start < FILM_MIN_MS) return null
  const { title, year } = displayTitle(programme.title)
  if (!title || index.findAll(title, 'series').length > 0) return null

  const films = index.findAll(title, 'vod').filter((film) => !film.item.adult && film.year !== null)
  if (year !== null) return films.find((film) => film.year !== null && isSameYear(film.year, year))?.item ?? null

  const [first] = films
  if (!first || first.year === null) return null
  const filmYear = first.year
  if (!films.every((film) => film.year !== null && isSameYear(film.year, filmYear))) return null
  if (title.split(/\s+/).length > 1) return first.item
  const said = (programme.description.match(YEAR) ?? []).map(Number)
  return said.some((other) => isSameYear(other, filmYear)) ? first.item : null
}
