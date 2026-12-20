import { useLocale, useT, type Key } from '@/i18n'
import type { Match, Sport } from '@shared/types'

export const SPORT_LABEL: Record<Sport, Key> = {
  football: 'sport.football',
  basketball: 'sport.basketball',
  volleyball: 'sport.volleyball',
  tennis: 'sport.tennis',
  handball: 'sport.handball',
  motorsport: 'sport.motorsport',
  americanFootball: 'sport.americanFootball',
  hockey: 'sport.hockey',
  baseball: 'sport.baseball',
  combat: 'sport.combat',
  other: 'sport.other'
}

/** The home nations, which play apart and have no name of their own in Intl.DisplayNames. */
const HOME_NATIONS: Record<string, Key> = {
  'gb-eng': 'region.gbEng',
  'gb-sct': 'region.gbSct',
  'gb-wls': 'region.gbWls',
  'gb-nir': 'region.gbNir'
}

/** The country names in the interface's language, where the runtime has them. */
function regionNames(locale: string): Intl.DisplayNames | null {
  try {
    return new Intl.DisplayNames([locale], { type: 'region' })
  } catch {
    return null
  }
}

/** A two-letter country code as its name; "uk"/"en" are Britain's, anything else unknown is left out. */
function regionName(names: Intl.DisplayNames | null, code: string): string | null {
  const region = code === 'uk' || code === 'en' ? 'GB' : code.toUpperCase()
  if (!names || !/^[A-Z]{2}$/.test(region)) return null
  try {
    const name = names.of(region)
    return name && name !== region ? name : null
  } catch {
    return null
  }
}

type Competitive = Pick<Match, 'league' | 'sport'> & { leagueCountry?: string | null }

/** Letters and words only a Turkish competition's name has ("Süper Lig", "2. Lig", "Türkiye Kupası"). */
const TURKISH_NAME = /[çğıİöşüÇĞÖŞÜ]|(?<!\p{L})(lig|ligi|kupa|kupas[ıi])(?!\p{L})/iu

/**
 * The language to upper-case a competition's name in: Turkish for a Turkish name, else English, whatever the
 * interface's language, so "Premier League" never reads "PREMİER LEAGUE" and "Süper Lig" reads "SÜPER LİG".
 */
export const competitionLocale = (league: string): string => (TURKISH_NAME.test(league) ? 'tr' : 'en')

/**
 * A match's competition as a card or a notice names it: "FA Cup · Tayland" with the country where the feed gives it,
 * as a competition's name is often another country's too, left out when the name already says it ("Suudi Arabistan
 * Pro Lig"). The league is already a competition (main sportDay.ts withCompetitions: never a channel's category);
 * with none, the sport's name. [upper] writes it in capitals, each part in its own language's.
 */
export function useCompetitionLabel(): (match: Competitive, options?: { upper?: boolean }) => string {
  const t = useT()
  const locale = useLocale()
  const regions = regionNames(locale)
  return (match, options) => {
    const named = match.league.trim()
    const league = named || t(SPORT_LABEL[match.sport])
    const code = match.leagueCountry ?? null
    const nation = code ? HOME_NATIONS[code] : undefined
    const country = nation ? t(nation) : code ? regionName(regions, code.slice(0, 2)) : null
    const said = country !== null && league.toLocaleLowerCase(locale).includes(country.toLocaleLowerCase(locale))
    const parts = country && !said ? [league, country] : [league]
    if (!options?.upper) return parts.join(' · ')
    const [first, ...rest] = parts
    return [(first ?? '').toLocaleUpperCase(named ? competitionLocale(named) : locale), ...rest.map((part) => part.toLocaleUpperCase(locale))].join(' · ')
  }
}
