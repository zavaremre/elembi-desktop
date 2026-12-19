/*
 * Adult content from the provider: kept available, but held behind the "18 yaşından büyük müsünüz?" question
 * (decision 2026-12-19). A provider marks it in its category names ("Erotik", "XXX", "Adult", "+18",
 * "Yetişkin", "For Adults", "Porn") and some panels with an `is_adult` field on each stream. Names are folded
 * as search folds them and matched as whole words, so "Adultes" in a French kids' category or "U18" in a
 * youth league's are not read as adult. A port of elembi-mobile packages/core/src/adultContent.ts (0a333d8);
 * keep the lists in step with it and its Kotlin twin AdultContent.kt.
 */

/** As core's normalizeForSearch: Turkish i's folded first, marks dropped, everything but letters and digits a space. */
function foldForSearch(text: string): string {
  return text
    .replace(/[İIı]/g, 'i')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
}

/** Whole words that alone make a category adult. */
const ADULT_WORDS = new Set([
  'erotik',
  'erotic',
  'erotica',
  'erotique',
  'erotico',
  'erotisch',
  'xxx',
  'adult',
  'adults',
  'porn',
  'porno',
  'pornografi',
  'yetiskin',
  'yetiskinler'
])

/*
 * Words after "adult"/"yetişkin" that turn the category into grown-up cartoons (Adult Swim, "Yetişkin
 * Animasyon"), which are not adult content.
 */
const NOT_ADULT_AFTER = new Set(['swim', 'animasyon', 'animation', 'animations', 'cartoon', 'cartoons', 'cizgi', 'anime'])

/* "18+", "+18", "(18+)", "[+18]": the number set apart, so "U18+", "2018+" and "18+1" are not it. */
const EIGHTEEN_PLUS = /(?:^|[^\p{L}\p{N}])(?:\+\s?18|18\s?\+)(?![\p{N}])/u

/* French providers write "Pour adultes"; "Adultes" alone is left out (it can name a grown-ups' film shelf). */
const POUR_ADULTES = /\bpour (?:les )?adultes\b/

/** Whether a provider's category (film, series or live group) holds adult content, by its name. */
export function isAdultCategory(name: string): boolean {
  if (EIGHTEEN_PLUS.test(name)) return true
  const folded = foldForSearch(name)
  if (POUR_ADULTES.test(folded)) return true
  const words = folded.split(' ')
  return words.some((word, index) => {
    if (!ADULT_WORDS.has(word)) return false
    const next = words[index + 1]
    return !(next && NOT_ADULT_AFTER.has(next))
  })
}

/*
 * Channel brands that only carry adult programmes, for channels a provider files under a general group.
 * Two words where one alone would catch other channels ("Private", "Vivid", "Hustler" are kept as the
 * brands' channel names).
 */
const ADULT_CHANNEL_NAMES = [
  'playboy tv',
  'hustler tv',
  'hustler hd',
  'blue hustler',
  'brazzers',
  'dorcel',
  'penthouse',
  'redlight',
  'vivid tv',
  'vivid red',
  'private tv',
  'babestation',
  'xxx'
]

/** Whether a live channel is adult by its own name (a brand above, or "XXX"/"18+" in it). */
export function isAdultChannelName(name: string): boolean {
  if (EIGHTEEN_PLUS.test(name)) return true
  const folded = ` ${foldForSearch(name)} `
  return ADULT_CHANNEL_NAMES.some((brand) => folded.includes(` ${brand} `))
}

/** The panel's own `is_adult` field: "1", 1 or true mark the stream adult; anything else does not. */
export function isAdultFlag(value: unknown): boolean {
  return value === 1 || value === '1' || value === true || value === 'true'
}
