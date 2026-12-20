/**
 * Ported from elembi-mobile packages/core episodes.ts (isGenericEpisodeTitle, episodeName), so every app names an
 * episode the same way: a panel's title that only repeats the number ("Simpsonlar S01E01", "1. Bölüm") is no name.
 */
import { cleanReleaseName, displayTitle } from './title'

/** Words panels and TMDB use for "episode", "season" and "part" in the languages Elembi meets. */
const NUMBER_WORDS = new Set([
  'bolum',
  'b',
  'episode',
  'episodio',
  'folge',
  'ep',
  'e',
  'sezon',
  'season',
  's',
  'part',
  'kisim',
  'temporada',
  'staffel',
  'saison',
  'no',
  'nr'
])

/** As core's normalizeForSearch: Turkish i's folded first, marks dropped, everything but letters and digits a space. */
function normalizeForSearch(text: string): string {
  return text
    .replace(/[İIı]/g, 'i')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
}

/**
 * Whether an episode's title says nothing but its number ("1. Bölüm", "Episode 1", "S01E01", "Bölüm 1"),
 * optionally after the series' own name ("Kuruluş Osman S05E03"), so it would only repeat the "B1" caption
 * above it. Any other word makes it a real title ("Pilot", "Bölüm 1: Başlangıç").
 */
export function isGenericEpisodeTitle(title: string, seriesTitle?: string): boolean {
  // The series' own words may come along in any form the panel writes it ("Kuruluş Osman (2019) S05E03").
  const seriesWords = new Set(seriesTitle ? normalizeForSearch(seriesTitle).split(' ') : [])
  // "S01E03", "1x03", "E3" and "3." split into their words and numbers.
  const words = normalizeForSearch(title)
    .replace(/(\d)(?=\p{L})|(\p{L})(?=\d)/gu, '$1$2 ')
    .split(/\s+/)
    .filter(Boolean)
  return words.every((word) => /^\d+$/.test(word) || word === 'x' || NUMBER_WORDS.has(word) || seriesWords.has(word))
}

/**
 * The name an episode is shown under: TMDB's name, else the panel's title, whichever says more than the number.
 * The panel's title is read as a release name first ("Coastal.Kitchens.S01.1080p.WEB-DL S01E01" is the series and
 * a number, so nothing; "Show.S01E01.Pilot" is "Pilot"). Null when neither says more.
 */
export function episodeName(episode: { title: string }, tmdbName?: string | null, seriesTitle?: string): string | null {
  const tmdb = tmdbName?.trim()
  if (tmdb && !isGenericEpisodeTitle(tmdb, seriesTitle)) return tmdb
  const panel = episode.title.trim()
  if (!panel) return null
  const cleaned = withoutSeriesName(cleanReleaseName(panel), seriesTitle)
  return cleaned && !isGenericEpisodeTitle(cleaned, seriesTitle) ? cleaned : null
}

/* The series' own name at the start of an episode's ("Breaking Bad Pilot" is "Pilot"), when more follows. */
function withoutSeriesName(name: string, seriesTitle?: string): string {
  if (!seriesTitle) return name
  const series = normalizeForSearch(displayTitle(seriesTitle).title).split(' ').filter(Boolean)
  const words = name.split(' ')
  if (series.length === 0 || words.length <= series.length) return name
  const lead = normalizeForSearch(words.slice(0, series.length).join(' ')).split(' ')
  if (lead.join(' ') !== series.join(' ')) return name
  return (
    words
      .slice(series.length)
      .join(' ')
      .replace(/^[\s\-–—|,:;/]+/, '') || name
  )
}
