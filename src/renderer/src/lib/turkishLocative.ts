/**
 * "beIN SPORTS 1'de izle": the ending Turkish puts after a channel's name for "on", which follows how the name is
 * said: de or da after its last vowel, te or ta after a voiceless consonant. A name's last word decides.
 */
export type Locative = 'de' | 'da' | 'te' | 'ta'

const BACK_VOWEL = /[aâáàãåıoóòôõuúùû]/
const FRONT_VOWEL = /[eéèêëiíìîïöü]/
const VOICELESS = /[çcfhkpqsştx]/
const TURKISH_LETTER = /[çğışöüİ]/i

/** One, two… nine as they are said, then ten, twenty… ninety; a hundred and a thousand end in front vowels too. */
const DIGITS: Locative[] = ['da', 'de', 'de', 'te', 'te', 'te', 'da', 'de', 'de', 'da']
const TENS: Locative[] = ['de', 'da', 'de', 'da', 'ta', 'de', 'ta', 'te', 'de', 'da']

function ofNumber(digits: string): Locative {
  const last = Number(digits.at(-1))
  if (last !== 0 || digits.length === 1) return DIGITS[last] ?? 'de'
  return TENS[Number(digits.at(-2))] ?? 'de'
}

/** "TRT", "NTV", "ATV": said letter by letter, and every Turkish consonant's name ends in e. */
function isSpelledOut(word: string): boolean {
  if (word !== word.toUpperCase()) return false
  const lower = word.toLowerCase()
  const hasVowel = BACK_VOWEL.test(lower) || FRONT_VOWEL.test(lower)
  return !hasVowel || /^[aeiou][^aeiou]{2}$/.test(lower)
}

export function turkishLocative(name: string): Locative {
  const word = name.match(/[\p{L}\p{N}+]+(?=[^\p{L}\p{N}+]*$)/u)?.[0] ?? ''
  if (word.endsWith('+')) return 'ta' // "plus"
  const digits = word.match(/\d+$/)?.[0]
  if (digits) return ofNumber(digits)
  if (word === '' || isSpelledOut(word)) return 'de'
  /* A capital I is the Turkish dotless one only in a Turkish word: "beIN" is said "bein". */
  const lower = TURKISH_LETTER.test(word) ? word.toLocaleLowerCase('tr') : word.toLowerCase()
  const vowel = [...lower].findLast((letter) => BACK_VOWEL.test(letter) || FRONT_VOWEL.test(letter)) ?? 'e'
  const isHard = VOICELESS.test(lower.at(-1) ?? '')
  if (BACK_VOWEL.test(vowel)) return isHard ? 'ta' : 'da'
  return isHard ? 'te' : 'de'
}
