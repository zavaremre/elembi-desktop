/** What a club or side is, not which one: left out of its letters ("FC Barcelona" BAR, "Türkiye U21" TÜR). */
const KIND_WORD = /^(?:afc|ac|as|bk|cd|cf|fc|fk|if|sc|sk|sv|ud|u\d{2}|\d+)$/iu
/** "(K)", "(W)" and the like after a name. */
const BRACKETED = /\([^)]*\)|\[[^\]]*\]/gu
const TURKISH_LETTER = /[çğıİöşüÇĞÖŞÜ]/

/**
 * A side's letters where there is no crest: "Real Madrid" RM, "Galatasaray" GAL, "Miami" MIA. At most [limit], so
 * they stay readable in a small crest. Empty for a name without a letter or digit.
 */
export function teamInitials(name: string, limit = 3): string {
  const words = name
    .replace(BRACKETED, ' ')
    .replace(/[^\p{L}\p{N} ]+/gu, ' ')
    .split(/\s+/)
    .filter(Boolean)
  const named = words.filter((word) => !KIND_WORD.test(word))
  const used = named.length ? named : words
  const letters = used.length > 1 ? used.slice(0, limit).map((word) => [...word][0] ?? '') : [...(used[0] ?? '')].slice(0, limit)
  // Turkish capitals only for a Turkish name: "Miami" is MIA, "Kasımpaşa" KAS, "İstanbulspor" İST.
  return letters.join('').toLocaleUpperCase(TURKISH_LETTER.test(name) ? 'tr' : 'en')
}
