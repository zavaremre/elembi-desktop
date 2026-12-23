import type { Key, Translate } from '@/i18n'
import type { NamedRef, TmdbDetail } from '@shared/types'
import { languageName } from './languageName'
import { formatPersonDate } from './person'

/**
 * What a film's or series' page says about a title in figures and names: the line under its logo and its "Künye".
 * Every row is left out when TMDB has nothing for it. Pure, so both pages and their tests read the same words.
 */

/** One line of the credits. */
export interface CreditRow {
  id: string
  label: string
  value: string
  /** Everything the value stands for, when it names only the first few. */
  full: string
}

/** Names on one line before it stops being readable at a card's width. */
const MAX_NAMES = 2
const MAX_GENRES = 3

/** "2 sa 45 dk". */
export function runtimeText(minutes: number | null | undefined, t: Translate): string | null {
  if (!minutes || minutes < 1) return null
  const h = Math.floor(minutes / 60)
  const m = Math.round(minutes % 60)
  if (!h) return t('title.runtime.minutes', { m })
  return m ? t('title.runtime.hoursMinutes', { h, m }) : t('title.runtime.hours', { h })
}

/** "1 sa 27 dk kaldı", in the words of the length beside it; the last minute is still a minute. */
export function leftText(position: number, duration: number, t: Translate): string {
  const minutes = Math.max(1, Math.round((duration - position) / 60))
  return t('title.left', { time: runtimeText(minutes, t) ?? '' })
}

const MONEY_UNITS: readonly { size: number; key: Key }[] = [
  { size: 1e9, key: 'title.money.billion' },
  { size: 1e6, key: 'title.money.million' },
  { size: 1e3, key: 'title.money.thousand' }
]
/** From here on a figure rounds up into the next unit: 999,960 dollars is a million, not "1000 bin". */
const ROUNDS_UP = 0.99995

/** "714,8 milyon $". Null for the few dollars TMDB's readers type in where the real figure is not known. */
export function moneyText(dollars: number | null | undefined, t: Translate): string | null {
  const unit = dollars ? MONEY_UNITS.find(({ size }) => dollars >= size * ROUNDS_UP) : undefined
  if (!dollars || !unit) return null
  return t(unit.key, { n: (dollars / unit.size).toLocaleString(t('locale'), { maximumFractionDigits: 1 }) })
}

export function genreText(genres: readonly string[]): string | null {
  return genres.slice(0, MAX_GENRES).join(', ') || null
}

/** TMDB's word for a series' state, for the ones a viewer can use; "Pilot" and anything new say nothing. */
const STATUS: Readonly<Record<string, Key>> = {
  Ended: 'title.status.ended',
  'Returning Series': 'title.status.returning',
  Canceled: 'title.status.canceled',
  Cancelled: 'title.status.canceled',
  'In Production': 'title.status.production',
  Planned: 'title.status.planned'
}
const OVER = new Set(['Ended', 'Canceled', 'Cancelled'])

export function statusText(status: string | null | undefined, t: Translate): string | null {
  const key = STATUS[status ?? '']
  return key ? t(key) : null
}

/** "2008 – 2013" for a series that is over, "2008 –" for one that goes on. */
export function yearsText(series: Pick<TmdbDetail, 'year' | 'lastAirDate' | 'status'>, t: Translate): string | null {
  if (!series.year) return null
  if (!OVER.has(series.status ?? '')) return series.status === 'Returning Series' ? t('title.years.running', { from: series.year }) : series.year
  const last = series.lastAirDate?.slice(0, 4)
  return last && last !== series.year ? `${series.year} – ${last}` : series.year
}

function names(id: string, label: string, people: readonly string[]): CreditRow | null {
  const all = [...new Set(people)]
  return all.length ? { id, label, value: all.slice(0, MAX_NAMES).join(', '), full: all.join(', ') } : null
}

function fact(id: string, label: string, value: string | null | undefined): CreditRow | null {
  return value ? { id, label, value, full: value } : null
}

/** The language the title was made in, by its name in the interface's language. */
function languageText(detail: TmdbDetail, t: Translate): string | null {
  const spoken = detail.languages?.[0] ?? null
  return (detail.originalLanguage ? languageName(detail.originalLanguage, t('locale')) : null) ?? spoken
}

const isRow = (row: CreditRow | null): row is CreditRow => row !== null

/*
 * Lists are read with a fallback: a main process older than this page (npm run dev reloads the window but keeps the
 * main process running) answers without the newer fields, and the page must still open.
 */
const crewNames = (detail: TmdbDetail, ...jobs: string[]): string[] => {
  const crew = [...(detail.directors ?? []), ...(detail.crew ?? [])]
  /* The first job that anyone has: "Writer" only where nobody is credited with the screenplay. */
  const job = jobs.find((one) => crew.some((person) => person.job === one))
  return crew.filter((person) => person.job === job).map((person) => person.name)
}

/** Yönetmen, Senaryo, Müzik, Dil, Bütçe, Hasılat. */
export function filmCredits(detail: TmdbDetail, t: Translate): CreditRow[] {
  return [
    names('director', t('title.credit.director'), crewNames(detail, 'Director')),
    names('script', t('title.credit.script'), crewNames(detail, 'Screenplay', 'Writer')),
    names('music', t('title.credit.music'), crewNames(detail, 'Original Music Composer', 'Music')),
    fact('language', t('title.credit.language'), languageText(detail, t)),
    fact('budget', t('title.credit.budget'), moneyText(detail.budget, t)),
    fact('revenue', t('title.credit.revenue'), moneyText(detail.revenue, t))
  ].filter(isRow)
}

/** "5 sezon, 62 bölüm". */
function episodesText(seasons: number | null | undefined, episodes: number | null | undefined, t: Translate): string | null {
  const seasonText = seasons ? t('season.seasons', { n: seasons }) : null
  const episodeText = episodes ? t('season.episodeCount', { n: episodes }) : null
  if (seasonText && episodeText) return t('title.credit.seasonsAndEpisodes', { seasons: seasonText, episodes: episodeText })
  return seasonText ?? episodeText
}

/** Yaratıcı, Yayın, Durum, Bölümler, Kanal, Dil. */
export function seriesCredits(detail: TmdbDetail | null, provided: { seasons: number; episodes: number }, t: Translate): CreditRow[] {
  /* The count of seasons is all the provider tells, and the page has said it under the name. */
  if (!detail) return []
  const creators: readonly NamedRef[] = detail.creators ?? []
  return [
    names('creator', t('title.credit.creator'), creators.length ? creators.map((person) => person.name) : crewNames(detail, 'Creator')),
    fact('aired', t('title.credit.aired'), yearsText(detail, t)),
    fact('status', t('title.credit.status'), statusText(detail.status, t)),
    fact(
      'episodes',
      t('title.credit.episodes'),
      episodesText(detail.seasons, detail.episodeCount, t) ?? episodesText(provided.seasons, provided.episodes, t)
    ),
    names('channel', t('title.credit.channel'), detail.networks ?? []),
    fact('language', t('title.credit.language'), languageText(detail, t))
  ].filter(isRow)
}

/**
 * Everything the page can say in its "Künye": the card's rows, after the name the title was made under and before
 * what the card has no room for. All of it is in the answer the page already has.
 */
export function fullCredits(detail: TmdbDetail | null, rows: readonly CreditRow[], t: Translate): CreditRow[] {
  if (!detail) return [...rows]
  const isSeries = detail.kind === 'tv'
  const released = formatPersonDate(detail.releaseDate, t('locale'))
  return [
    fact('originalTitle', t('title.credit.originalTitle'), detail.originalTitle === detail.title ? null : detail.originalTitle),
    ...rows,
    names('novel', t('title.credit.novel'), crewNames(detail, 'Novel')),
    names('story', t('title.credit.story'), crewNames(detail, 'Story')),
    names('producer', t('title.credit.producer'), crewNames(detail, 'Producer')),
    names('camera', t('title.credit.camera'), crewNames(detail, 'Director of Photography')),
    fact('released', t(isSeries ? 'title.credit.firstAired' : 'title.credit.released'), released),
    fact('lastAired', t('title.credit.lastAired'), isSeries ? formatPersonDate(detail.lastAirDate, t('locale')) : null),
    fact('episodeRuntime', t('title.credit.episodeRuntime'), isSeries ? runtimeText(detail.episodeRuntime, t) : null),
    names('countries', t('title.credit.countries'), detail.countries ?? []),
    names('studios', t('title.credit.studios'), detail.studios ?? []),
    fact('certification', t('title.credit.certification'), detail.certification)
  ].filter(isRow)
}

/** Fewer lines than this look like a card that failed to load. */
const LEAST_CREDITS = 3

/**
 * The credits beside a plot: a line for each of the plot's own (null: not measured), so that a plot of two lines does
 * not stand in a card made for six. The lines left out are in the sheet.
 */
export function creditsBeside(rows: readonly CreditRow[], plotLines: number | null): readonly CreditRow[] {
  return plotLines === null ? rows : rows.slice(0, Math.max(LEAST_CREDITS, plotLines))
}

/** Whether the whole list says more than the card's rows do: another line, or names a line left out. */
export function hasMoreCredits(rows: readonly CreditRow[], full: readonly CreditRow[]): boolean {
  return full.length > rows.length || rows.some((row) => row.value !== row.full)
}
