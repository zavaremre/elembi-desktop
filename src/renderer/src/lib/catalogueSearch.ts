import { norm } from './match'
import type { VodItem } from '@shared/types'

/** An entry with its name folded once, so a search does not fold thousands of names per key. */
export interface SearchableEntry {
  item: VodItem
  name: string
}

/** Below this a letter run inside a word matches half the catalogue; only word starts count then. */
const INSIDE_WORD_MIN = 3

export function searchableNames(items: readonly VodItem[]): SearchableEntry[] {
  return items.map((item) => ({ item, name: norm(item.name) }))
}

/**
 * The panel's own names matching a typed search, as the mobile app orders them:
 * names with a word starting with the text first, then, for three letters or
 * more, names that hold it inside a word ("komik" → "Karakomik Filmler").
 */
export function searchCatalogue(entries: readonly SearchableEntry[], query: string): VodItem[] {
  const text = norm(query)
  if (!text) return []
  const atWordStart: VodItem[] = []
  const insideWord: VodItem[] = []
  for (const { item, name } of entries) {
    if (` ${name}`.includes(` ${text}`)) atWordStart.push(item)
    else if (text.length >= INSIDE_WORD_MIN && name.includes(text)) insideWord.push(item)
  }
  return [...atWordStart, ...insideWord]
}
