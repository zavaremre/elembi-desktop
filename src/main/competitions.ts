/*
 * Competitions told by name, used by the feed's check of the guide's matches (matchFixtures checkGuideMatches).
 * Port of elembi-mobile packages/core/src/competitions.ts.
 */

/** Continental cups of other confederations, which share the European cups' names. */
export const OTHER_CONTINENT = /^(afc|caf|concacaf|conmebol|ofc|asian|african|arab)|copa libertadores|copa sudamericana/i

/** UEFA's three men's club cups, in the names the guides and listings give them (Serbian "UEFA LIGA ŠAMPIONA" too). */
const UEFA_CLUB_CUP = /^uefa|champions league|şampiyonlar ligi|europa (conference )?league|avrupa ligi|konferans ligi|conference league/iu
/**
 * Cups of those names that are not UEFA's men's club football: handball's, volleyball's, basketball's ("THY
 * Avrupa Ligi" is the EuroLeague), the youth and women's.
 */
const NOT_UEFA_CLUB_CUP =
  /^(ehf|cev|fiba)|(?<!\p{L})(thy|turkish airlines|euroleague|eurocup|basketbol|basketball|voleybol|volleyball|hentbol|handball|youth|gençler|u-?\d{2}|women|woman|kad[ıi]nlar|futsal|nations|uluslar|super cup|süper kupa)(?!\p{L})/iu

/**
 * A competition named as the Champions League, the Europa League or the Conference League (or written as UEFA's),
 * not another continent's cup of the same name, nor a youth, women's or handball one.
 */
export const isUefaClubCup = (league: string | null | undefined): boolean =>
  !!league && UEFA_CLUB_CUP.test(league) && !OTHER_CONTINENT.test(league) && !NOT_UEFA_CLUB_CUP.test(league)
