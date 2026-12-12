import type { AudioVariant, FixtureTag, Sport } from '../shared/types'

const ENTITIES: Record<string, string> = {
  '&amp;': '&',
  '&apos;': "'",
  '&quot;': '"',
  '&lt;': '<',
  '&gt;': '>',
  '&nbsp;': ' '
}

export function decodeXmlText(value: string): string {
  return value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)))
    .replace(/&[a-z]+;/gi, (entity) => ENTITIES[entity.toLowerCase()] ?? entity)
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * Tape-delay and highlight markers used by Turkish sport channels.
 * The boundaries are letter-class lookarounds, not \b: Turkish "Canlı" ends in
 * a dotless i, which ASCII word boundaries and case folding both get wrong.
 */
const LIVE_MARKER = /(?<!\p{L})(CANL[Iı]|LIVE)(?!\p{L})/iu
const MARKERS: { re: RegExp; tag: FixtureTag }[] = [
  { re: LIVE_MARKER, tag: 'live' },
  { re: /(?<!\p{L})(BANT|TEKRA?R|TKR)(?!\p{L})/iu, tag: 'replay' },
  { re: /(?<!\p{L})(GEN[İIı]Ş?\s*[ÖO]ZET|[ÖO]ZET|HIGHLIGHTS)(?!\p{L})/iu, tag: 'highlights' }
]

/**
 * Whether a guide entry says it is live. A channel whose guide says so of some
 * entries is one that marks its live broadcasts, so on it an unmarked fixture
 * is a rerun; a channel that never says so is taken at its word.
 */
export function marksLive(rawTitle: string): boolean {
  return LIVE_MARKER.test(decodeXmlText(rawTitle))
}

/** "SUPER LIG (26-27) 3. HAFTA" style prefixes carry the competition name. */
const LEAGUE_PREFIX = /^(.{3,44}?)\s*\((?:\d{2}-\d{2}|\d{4})\)\s*(?:\d+\s*\.?\s*(?:HAFTA|TUR|HFT|HAFTASI)\s*)?/iu
const SEPARATOR = /\s+(?:-|–|—|vs\.?)\s+/i
/** "UEFA Avrupa Ligi: Hoffenheim - Anderlecht": the competition before a colon, when the two sides follow it. */
const COLON_PREFIX = /^([^:]{3,44}):\s+(?=\S)/u
const NOISE = /(?<!\p{L})(BANT|TEKRA?R|TKR|CANL[Iı]|LIVE|GEN[İIı]Ş?\s*[ÖO]ZET|[ÖO]ZET|HIGHLIGHTS|MAÇ\s*ÖNÜ|ST[ÜU]DYO)(?!\p{L})/giu
/** Sides that name a session rather than a competitor. */
const NOT_A_TEAM =
  /^(yarış|race|tur|seans|antrenman|sıralama|qualifying|free practice|fp\d|heat|etap|stage|und |campeonato|clausura|apertura|serie [a-d]|bundesliga|premier|gulf cup|eredivisie)/iu
/** Whole sides that name a sport or a motorsport class rather than a competitor ("Fußball Live", "Moto 3"). */
const SPORT_NAME = /^(fu(ß|ss)ball|football|futbol|soccer|moto ?(gp|\d))$/iu
/** A matchday ("11. Spieltag", "3. Hafta"), which some guides put where a team would be. */
const MATCHDAY = /^\d+\s*\.\s*(spieltag|hafta(s[ıi])?|matchday|round|tur)(?!\p{L})/iu
/** Everything up to a matchday glued to the next word: "... Karşılaşması 15.haftabodrum Fk". */
const GLUED_MATCHDAY = /^.*\d+\s*\.\s*hafta(s[ıi])?(?=\p{L})/iu
/**
 * A lower-case word of three letters or more, which team names do not have but episode titles do: sport
 * channels also air shows ("Hausmeister Krause - Ordnung muss sein"). The particles real clubs carry are
 * let through ("Brighton and Hove Albion", "Rayo Vallecano", "Las Palmas" stay capitalised anyway).
 */
const SENTENCE_WORD = /(?<!\p{L})(?!(?:and|del|los|las|van)(?!\p{L}))\p{Ll}\p{L}{2,}/u
/** Shows sport channels fill their day with, titled like a match: "4x4 - Das Allrad Magazin". */
const MAGAZINE = /(?<!\p{L})(magazin|magazine|dergi|talk ?show|show|belgesel|documentary|dokumentation)(?!\p{L})/iu
/** A generic heading glued to the home side: "Futbol KarşılaşmasıInter - Genoa". */
const GLUED_HEADING = /^.*?(?:karşılaşması|karsilasmasi|müsabakası|musabakasi)\s*[:\-]?\s*(?=\p{L})/iu
/** "90in30": a whole game cut to half an hour, shown after it was played. */
const CONDENSED = /^\s*90\s*in\s*30\s*:\s*/i
const TEAM_MAX = 26

export interface ParsedFixture {
  league: string | null
  home: string
  away: string
  tag: FixtureTag
}

const tidy = (value: string): string =>
  value
    .replace(/\([^)]*\)/g, ' ')
    .replace(NOISE, ' ')
    .replace(/['"‘’“”]{2,}/g, ' ')
    .replace(/[/|]+/g, ' ')
    .replace(/\s*-\s*$/, '')
    .replace(/^\s*-\s*/, '')
    .replace(/\s+/g, ' ')
    .trim()

/** Upper-cases a side's first letter, the Turkish way for i, after a cut left it starting mid-title. */
const capitalise = (side: string): string => (side.startsWith('i') ? `İ${side.slice(1)}` : side.charAt(0).toUpperCase() + side.slice(1))

/** Keeps the last words of an over-long side, which is where the team name sits. */
const trimSide = (side: string): string => {
  const clean = tidy(side.split(',')[0])
  if (clean.length <= TEAM_MAX) return clean
  const words = clean.split(' ')
  return words.slice(-2).join(' ')
}

/**
 * Pulls a fixture out of an EPG title. Returns null when the programme is not a
 * match, so news and studio shows never leak into the sports rail.
 */
export function parseFixture(rawTitle: string): ParsedFixture | null {
  const title = decodeXmlText(rawTitle)
  if (!title || /haber|bülten|bulten|gündem|gundem|basın|program rehberi/i.test(title)) return null
  if (MAGAZINE.test(title)) return null

  let tag: FixtureTag = 'scheduled'
  for (const marker of MARKERS) {
    if (marker.re.test(title)) {
      tag = marker.tag
      break
    }
  }
  if (CONDENSED.test(title)) tag = 'replay'

  const leagueMatch = LEAGUE_PREFIX.exec(title)
  let league = leagueMatch ? tidy(leagueMatch[1]) : null
  let body = (leagueMatch ? title.slice(leagueMatch[0].length) : title).replace(CONDENSED, '')
  /* Left in a side, the competition became part of the team's name ("Ligi: Hoffenheim"). */
  const colon = leagueMatch ? null : COLON_PREFIX.exec(body)
  if (colon && !SEPARATOR.test(colon[1]) && SEPARATOR.test(body.slice(colon[0].length))) {
    league = tidy(colon[1]) || null
    body = body.slice(colon[0].length)
  }

  let parts = tidy(body).split(SEPARATOR).filter(Boolean)
  /* "Club TV - 11. Spieltag, Home - Away": the match is what follows the matchday. */
  const afterMatchday = parts[1] && MATCHDAY.test(parts[1]) ? parts.slice(1).join(' - ') : null
  if (afterMatchday?.includes(',')) {
    parts = afterMatchday
      .slice(afterMatchday.indexOf(',') + 1)
      .split(SEPARATOR)
      .filter(Boolean)
  }
  if (parts.length < 2) return null

  const home = capitalise(trimSide(parts[0].replace(GLUED_MATCHDAY, '').replace(GLUED_HEADING, '')))
  const away = trimSide(parts[1])
  if (!home || !away) return null
  if (home.length < 2 || away.length < 2) return null
  if (home.length > TEAM_MAX || away.length > TEAM_MAX) return null
  if (/^\d+$/.test(home) || /^\d+$/.test(away)) return null
  if (NOT_A_TEAM.test(home) || NOT_A_TEAM.test(away)) return null
  if (SPORT_NAME.test(home) || SPORT_NAME.test(away)) return null
  if (MATCHDAY.test(home) || MATCHDAY.test(away)) return null
  if (SENTENCE_WORD.test(home) || SENTENCE_WORD.test(away)) return null

  return { league: league && league.length <= 44 ? league : null, home, away, tag }
}

/*
 * Tried on each text in turn (league, title, description, channel), the first that names a sport deciding,
 * since a guide entry seldom names its sport: "BSL (26-27) 10.Hafta Tofaş - Galatasaray" is basketball only
 * because of the league. The specific sports come first, as "Şampiyonlar Ligi" is volleyball's or
 * basketball's too, and every word is matched whole: "lig" or "cup" inside a German sentence ("möglich",
 * "Cupcake") names no sport. After the mobile app's sport.ts; combat sports and "other" (darts, snooker)
 * are the desktop's own.
 */
const SPORT_WORDS: { sport: Sport; re: RegExp }[] = [
  { sport: 'volleyball', re: /voley|volley|(?<!\p{L})(cev|fivb|vnl)(?!\p{L})|sultanlar ligi|efeler ligi/u },
  {
    sport: 'basketball',
    re: /basket|(?<!\p{L})(nba|wnba|bsl|kbsl|tbl|bcl|acb|fiba|ncaa|thy)(?!\p{L})|euroleague|eurocup|euroliga|turkish airlines/u
  },
  { sport: 'tennis', re: /tenis|tennis|(?<!\p{L})(atp|wta)(?!\p{L})|wimbledon|roland garros|davis cup|billie jean king/u },
  { sport: 'handball', re: /hentbol|handball|handbal|starligue|(?<!\p{L})ehf(?!\p{L})/u },
  {
    sport: 'motorsport',
    re: /formula|(?<!\p{L})(f1|f2|f3|wrc|wec|dtm|nascar|indycar)(?!\p{L})|moto ?gp|moto ?[23](?!\p{N})|grand prix|ralli|rally|superbike/u
  },
  /* Before football, whose pattern "football" alone would take it. */
  { sport: 'americanFootball', re: /amerikan futbol|american football|(?<!\p{L})(nfl|ncaaf)(?!\p{L})|super bowl/u },
  { sport: 'hockey', re: /hokey|hockey|(?<!\p{L})(nhl|khl|iihf)(?!\p{L})|stanley cup/u },
  { sport: 'baseball', re: /beyzbol|baseball|(?<!\p{L})mlb(?!\p{L})|world series/u },
  { sport: 'combat', re: /(?<!\p{L})(ufc|mma|boks|boxing|boxen|kickboks|güreş|wrestling|wwe)(?!\p{L})/u },
  { sport: 'other', re: /darts|snooker|golf|bilardo|billiard|tuning|(?<!\p{L})ps(?!\p{L})/u },
  {
    sport: 'football',
    re: /futbol|fu(ß|ss)ball|soccer|football|(?<!\p{L})(lig|ligi|liga|laliga|league|ligue|serie a|bundesliga|eredivisie|uefa|fifa|conmebol|copa|coppa|coupe|pokal|kupa|kupasi|cup|mls|spieltag|hafta)(?!\p{L})|premier|şampiyonlar|champions|hazirlik maçi/u
  }
]

/** Lower case with both of Turkish's i's as one: guides write "SUPER LIG" as often as "Süper Lig", and "Türkiye Kupası". */
const foldSport = (text: string): string => text.replace(/İ/g, 'i').toLowerCase().replace(/ı/g, 'i')

/**
 * The sport an entry names, or null when nothing in it does. Kept apart from
 * "other", which is a sport named (darts, snooker): the fixture feed's check
 * drops a guide match of unknown sport it does not know, and must not take a
 * darts final with it.
 */
export function detectSport(...texts: string[]): Sport | null {
  for (const text of texts) {
    const folded = foldSport(text)
    const found = SPORT_WORDS.find((entry) => entry.re.test(folded))
    if (found) return found.sport
  }
  return null
}

/** The sport a fixture is played at; "other" when nothing in its entry says. */
export function sportOf(...texts: string[]): Sport {
  return detectSport(...texts) ?? 'other'
}

/** XMLTV stamps look like "20261004210000 +0300". */
export function parseXmltvTime(value: string): number {
  const m = /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})(?:\s*([+-]\d{2})(\d{2}))?/.exec(value.trim())
  if (!m) return 0
  const [, y, mo, d, h, mi, s, tzh, tzm] = m
  const base = Date.UTC(Number(y), Number(mo) - 1, Number(d), Number(h), Number(mi), Number(s))
  if (tzh === undefined) return base
  const offset = (Number(tzh) * 60 + Math.sign(Number(tzh)) * Number(tzm)) * 60_000
  return base - offset
}

/** Channel names arrive as "TR:STAR TV ᴴᴰ"; strip the country tag and quality glyphs. */
export function cleanChannelName(name: string): string {
  return name
    .replace(/^[A-Z]{2,4}\s*[:|]\s*/, '')
    .replace(/[ᴴᴰᵁᶠᴾᴷᴬᵂᴿᴸᵛᴹᴱ⁴⁺ᵏ]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Category names arrive as "[TR] Spor". */
export function cleanGroupName(group: string): string {
  return group
    .replace(/^\[[^\]]*\]\s*/, '')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Categories arrive as "[TR] Spor" and names as "TR:STAR TV" or "DE.Some Movie". */
export function countryFromGroup(group: string): string | null {
  const m = /^\s*\[([A-Za-z]{2,4})\]/.exec(group)
  return m ? m[1].toUpperCase() : null
}

export function countryFromName(name: string): string | null {
  const m = /^([A-Z]{2,3})\s*[:.|]\s*\p{L}/u.exec(name)
  return m ? m[1].toUpperCase() : null
}

/* A title beginning "ONI: ..." looks exactly like a country prefix, so a code is
   only believed once enough entries share it. Measured on this catalogue: real
   codes appear on dozens to thousands of entries, the false ones on one. */
const COUNTRY_MIN_ENTRIES = 5

interface Grouped {
  group: string
  country: string | null
}

/**
 * Fills in the country for entries that do not announce one, taking it from the
 * rest of their category.
 *
 * Derived from the catalogue rather than from a list of names: the provider's
 * own prefixes only reach part of the entries — 61% of series carried one — and
 * a hand-written map would go stale the moment a category is added.
 *
 * Three readings, most specific first: the entries in the same category that do
 * declare a country, then any country code the category names, then whatever the
 * catalogue is mostly made of. Measured across this provider, that takes series
 * from 61% to 100% and films from 95% to 100% without inventing a code the data
 * has never seen.
 */
export function fillCountries<T extends Grouped>(items: T[]): T[] {
  const seen = new Map<string, number>()
  for (const item of items) {
    if (item.country) seen.set(item.country, (seen.get(item.country) ?? 0) + 1)
  }
  const real = new Set([...seen].filter(([, n]) => n >= COUNTRY_MIN_ENTRIES).map(([code]) => code))

  const votes = new Map<string, Map<string, number>>()
  for (const item of items) {
    if (!item.country || !real.has(item.country)) continue
    const tally = votes.get(item.group) ?? new Map<string, number>()
    tally.set(item.country, (tally.get(item.country) ?? 0) + 1)
    votes.set(item.group, tally)
  }

  /*
   * The plurality of the category, with no threshold: even a split category is a
   * better guide for its own silent entries than anything from outside it.
   */
  const winner = new Map<string, string>()
  for (const [group, tally] of votes) {
    winner.set(group, [...tally].sort((a, b) => b[1] - a[1])[0][0])
  }

  /*
   * Some categories name their languages instead — "NETFLIX SERIES (TR-DE-EN)",
   * "MOVIES TR-DE-EN". The codes in the name are only believed when the rest of
   * the catalogue uses them too, so the data validates the reading.
   */
  const fromGroupName = (group: string): string | null => {
    for (const token of group.toUpperCase().split(/[^A-Z]+/)) {
      if (token.length >= 2 && token.length <= 3 && real.has(token)) return token
    }
    return null
  }

  /*
   * A category that gives no clue at all — this provider's largest series group
   * carries no prefix on any of its 729 entries — falls back to whatever the
   * catalogue is mostly made of. Still read from the data, so it follows the
   * subscription rather than an assumption baked into the code, and only when
   * one country clearly dominates.
   */
  const ranked = [...seen].filter(([code]) => real.has(code)).sort((a, b) => b[1] - a[1])
  const declared = ranked.reduce((sum, [, n]) => sum + n, 0)
  const dominant = ranked.length > 0 && ranked[0][1] / declared >= 0.5 ? ranked[0][0] : null

  return items.map((item) => {
    /* A code nothing else shares was a false read, so the group decides instead. */
    const kept = item.country && real.has(item.country) ? item.country : null
    if (kept !== null && kept === item.country) return item
    const country = kept ?? winner.get(item.group) ?? fromGroupName(item.group) ?? dominant
    return { ...item, country: country ?? null }
  })
}

/** Strips the provider's country prefix from a VOD or series title. */
export function cleanTitle(name: string): string {
  return name
    .replace(/^[A-Z]{2,3}\s*[:.|]\s*(?=\p{L})/u, '')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Turkish catalogues sometimes mark the audio variant in the name or category. */
const DUB_RE = /(?<!\p{L})(dublaj|dublajl[ıi]|t[uü]rk[cç]e\s*dub|tr\s*dub|dub)(?!\p{L})/iu
const SUB_RE = /(?<!\p{L})(altyaz[ıi]l?[ıi]?|alt\s*yaz[ıi]|subtitle[sd]?|tr\s*alt|orijinal\s*dil|sub)(?!\p{L})/iu

export function audioVariant(name: string, group: string): AudioVariant {
  const haystack = `${name} ${group}`
  /* Dub wins when both appear, because a dubbed release is the stronger claim. */
  if (DUB_RE.test(haystack)) return 'dub'
  if (SUB_RE.test(haystack)) return 'sub'
  return null
}
