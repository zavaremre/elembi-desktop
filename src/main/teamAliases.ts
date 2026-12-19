import { foldName, isWeak } from './teamNames'

/**
 * The other names guides give a team, beside the words of the feed's own names (teamNames.ts): a short form
 * no word of the full name gives ("Man Utd" for Manchester United, "Spurs" for Tottenham), and a place the
 * guide names in its own language ("Sporting Lissabon" for Sporting CP). Each entry is the folded words a
 * feed name must carry and the words it is then also known by; a guide's two-word short form is matched as
 * one word ("manutd"), as textWords joins neighbours (pairedWords).
 */
const ALIASES: readonly [readonly string[], readonly string[]][] = [
  [
    ['manchester', 'united'],
    ['manutd', 'manunited', 'manu']
  ],
  [
    ['manchester', 'utd'],
    ['manutd', 'manunited', 'manu']
  ],
  [['manchester', 'city'], ['mancity']],
  [['tottenham'], ['spurs']],
  [['wolverhampton'], ['wolves']],
  [
    ['nottingham', 'forest'],
    ['nottm', 'nottmforest']
  ],
  [['queens', 'park', 'rangers'], ['qpr']],
  [['brighton', 'hove'], ['brighton']],
  [['besiktas'], ['bjk']],
  [['juventus'], ['juve']],
  [['monchengladbach'], ['gladbach', 'mgladbach']],
  [['dortmund'], ['bvb']],
  [['atletico', 'madrid'], ['atleti']],
  [['olympique', 'lyonnais'], ['lyon']],
  [
    ['sporting', 'cp'],
    ['lissabon', 'lizbon', 'lisbon']
  ],
  [
    ['sporting', 'lisbon'],
    ['lissabon', 'lizbon']
  ],
  [['wien'], ['viyana', 'vienna']],
  [['vienna'], ['viyana', 'wien']]
]

/** The words of a team's names together with the other names guides give it. */
export function withAliases(words: ReadonlySet<string>, names: readonly string[]): Set<string> {
  const all = new Set(words)
  const folded = names.map((name) => new Set(foldName(name).split(' ')))
  for (const [needs, aliases] of ALIASES)
    if (folded.some((name) => needs.every((word) => name.has(word))))
      for (const alias of aliases) all.add(alias)
  return all
}

/** Shorter than this, two words that differ by a letter are often two names ("Bari", "Bra"). */
const FUZZY_MIN = 6
/** From this length two letters may differ ("moenchengladbach", "monchengladbach"). */
const FUZZY_TWO = 9
const PREFIX = 2

/** The feed's words by their first letters, for finding the one a guide spelled differently. */
export type NearIndex = Map<string, string[]>

export function nearIndex(words: Iterable<string>): NearIndex {
  const index: NearIndex = new Map()
  for (const word of words) {
    if (word.length < FUZZY_MIN || isWeak(word) || /\d/.test(word)) continue
    const key = word.slice(0, PREFIX)
    const list = index.get(key)
    if (list) list.push(word)
    else index.set(key, [word])
  }
  return index
}

/** Whether [a] and [b] are at most [most] edits apart (insert, delete, change, or swap two neighbours). */
function within(a: string, b: string, most: number): boolean {
  if (Math.abs(a.length - b.length) > most) return false
  let previous: number[] = []
  let row = Array.from({ length: b.length + 1 }, (_, index) => index)
  for (let i = 1; i <= a.length; i++) {
    const next = [i]
    let best = i
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      let value = Math.min((row[j] ?? 0) + 1, (next[j - 1] ?? 0) + 1, (row[j - 1] ?? 0) + cost)
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1])
        value = Math.min(value, (previous[j - 2] ?? 0) + 1)
      next.push(value)
      best = Math.min(best, value)
    }
    if (best > most) return false
    previous = row
    row = next
  }
  return (row[b.length] ?? most + 1) <= most
}

/**
 * The feed word a guide's word is a spelling of ("olympiakos", "fejenoord", "moenchengladbach"), or null:
 * a long word, the same first letters, one letter apart (two in a word of nine or more), and only one
 * feed word that close, so "Leverkusen" never stands for two clubs.
 */
export function nearWord(word: string, index: NearIndex): string | null {
  if (word.length < FUZZY_MIN || /\d/.test(word)) return null
  const most = word.length >= FUZZY_TWO ? 2 : 1
  const close = (index.get(word.slice(0, PREFIX)) ?? []).filter(
    (candidate) => candidate !== word && within(word, candidate, most)
  )
  return close.length === 1 ? (close[0] ?? null) : null
}

/**
 * A text's words with the feed's spelling added for each the feed does not know but writes one letter
 * apart: the guide's "Fenerbahce" and the feed's "Fenerbahçe" already fold alike, a guide's typo does not.
 */
export function withNearWords(
  words: ReadonlySet<string>,
  known: ReadonlySet<string>,
  index: NearIndex,
  seen: Map<string, string | null> = new Map()
) {
  const all = new Set(words)
  for (const word of words) {
    if (known.has(word)) continue
    // A guide repeats its words over thousands of programmes: each is looked up once.
    let near = seen.get(word)
    if (near === undefined) {
      near = nearWord(word, index)
      seen.set(word, near)
    }
    if (near) all.add(near)
  }
  return all
}

/**
 * Two neighbouring words of a text as one, beside the words themselves: "Kızıl Yıldız" is the feed's
 * "kizilyildiz" (Crvena Zvezda's Turkish name), "Man Utd" its "manutd".
 */
export function pairedWords(text: string): Set<string> {
  const words = foldName(text).split(' ').filter(Boolean)
  const all = new Set(words)
  for (let index = 1; index < words.length; index++) {
    const pair = `${words[index - 1]}${words[index]}`
    if ((words[index - 1]?.length ?? 0) >= 2 && pair.length >= 5) all.add(pair)
  }
  return all
}
