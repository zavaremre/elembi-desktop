import { foldName, withoutForm } from './teamNames'

/*
 * The crest search on TheSportsDB, after the mobile app's packages/core/src/teams.ts. "123" is its public key, good
 * for about thirty searches a minute; the old "3" is switched off and answers 403.
 */
const SEARCH_URL = 'https://www.thesportsdb.com/api/v1/json/123/searchteams.php'

/** TheSportsDB sometimes leaves raw control characters inside description fields. */
const CONTROL = new RegExp('[\\u0000-\\u001f]', 'g')

/** Turkish EPGs name national teams in Turkish; the database indexes them in English. */
const COUNTRY_ALIASES: Record<string, string> = {
  türkiye: 'Turkey', turkiye: 'Turkey', almanya: 'Germany', yunanistan: 'Greece',
  ispanya: 'Spain', 'i̇spanya': 'Spain', ingiltere: 'England', 'i̇ngiltere': 'England',
  fransa: 'France', italya: 'Italy', 'i̇talya': 'Italy', hollanda: 'Netherlands',
  portekiz: 'Portugal', belçika: 'Belgium', belcika: 'Belgium', hırvatistan: 'Croatia',
  hirvatistan: 'Croatia', avusturya: 'Austria', norveç: 'Norway', norvec: 'Norway',
  isveç: 'Sweden', 'i̇sveç': 'Sweden', isvec: 'Sweden', danimarka: 'Denmark',
  polonya: 'Poland', çekya: 'Czech Republic', cekya: 'Czech Republic', sırbistan: 'Serbia',
  sirbistan: 'Serbia', ukrayna: 'Ukraine', rusya: 'Russia', brezilya: 'Brazil',
  arjantin: 'Argentina', meksika: 'Mexico', japonya: 'Japan', 'güney kore': 'South Korea',
  'guney kore': 'South Korea', 'suudi arabistan': 'Saudi Arabia', katar: 'Qatar',
  fas: 'Morocco', mısır: 'Egypt', misir: 'Egypt', nijerya: 'Nigeria', senegal: 'Senegal',
  kamerun: 'Cameroon', abd: 'USA', kanada: 'Canada', avustralya: 'Australia',
  isviçre: 'Switzerland', 'i̇sviçre': 'Switzerland', isvicre: 'Switzerland',
  macaristan: 'Hungary', romanya: 'Romania', bulgaristan: 'Bulgaria', slovakya: 'Slovakia',
  slovenya: 'Slovenia', irlanda: 'Ireland', 'i̇rlanda': 'Ireland', iskoçya: 'Scotland',
  'i̇skoçya': 'Scotland', galler: 'Wales', izlanda: 'Iceland', 'i̇zlanda': 'Iceland',
  finlandiya: 'Finland', gürcistan: 'Georgia', gurcistan: 'Georgia',
  azerbaycan: 'Azerbaijan', kazakistan: 'Kazakhstan', 'i̇srail': 'Israel', israil: 'Israel',
  umman: 'Oman', 'birleşik arap emirlikleri': 'United Arab Emirates', bae: 'United Arab Emirates',
  kuveyt: 'Kuwait', bahreyn: 'Bahrain', ürdün: 'Jordan', tunus: 'Tunisia',
  cezayir: 'Algeria', kolombiya: 'Colombia', şili: 'Chile', sili: 'Chile', peru: 'Peru',
  uruguay: 'Uruguay', paraguay: 'Paraguay', ekvador: 'Ecuador', çin: 'China', cin: 'China'
}

/**
 * Clubs the listings abroad write in a way the database does not know (folded), and the name it knows.
 * Guimarães' club is here because its short name finds the Brazilian Vitória.
 */
const CLUB_ALIASES: Record<string, string> = {
  'vitoria sc': 'Vitória Guimarães',
  'inter mailand': 'Inter Milan',
  'juventus turin': 'Juventus',
  'as rom': 'Roma'
}

/** One key per team however the guide spaces or capitalises it. */
export const teamKey = (name: string): string => name.toLocaleLowerCase('tr').replace(/\s+/g, ' ').trim()

/** A team's name as the database is asked for it: a country's in English, a club's as it is filed there. */
const searchName = (name: string): string => COUNTRY_ALIASES[teamKey(name)] ?? CLUB_ALIASES[foldName(name)] ?? name.trim()

export const teamSearchUrl = (name: string): string => `${SEARCH_URL}?t=${encodeURIComponent(searchName(name))}`

interface TeamFields {
  strTeam?: string | null
  /** Its other names, with commas between. */
  strTeamAlternate?: string | null
  strTeamShort?: string | null
  strSport?: string | null
  strBadge?: string | null
  strTeamBadge?: string | null
}

/** Computer-game sides bear clubs' names and letters, and no channel's match is theirs. */
const ESPORTS = 'ESports'

const bearsName = (team: TeamFields, asked: string): boolean =>
  [team.strTeam, team.strTeamShort, ...(team.strTeamAlternate ?? '').split(',')].some((name) => withoutForm(name ?? '') === asked)

/**
 * The crest of the team that bears the name asked for, or null when the answer has none. The search answers with
 * whatever holds the letters ("PSG" the esports side PSG Talon, "Paris" the club Paris 15), and a wrong crest is
 * worse than the initials. Throws when the answer cannot be read.
 */
export function parseTeamBadge(body: string, name: string): string | null {
  const { teams } = JSON.parse(body.replace(CONTROL, ' ')) as { teams?: TeamFields[] | null }
  const asked = withoutForm(searchName(name))
  const team = asked ? teams?.find((entry) => entry.strSport !== ESPORTS && bearsName(entry, asked)) : undefined
  return team?.strBadge || team?.strTeamBadge || null
}
