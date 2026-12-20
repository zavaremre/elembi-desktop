import { displayTitle } from '@shared/title'
import type { VodItem } from '@shared/types'

/**
 * One title at the provider whichever copy it is: the shown name in lower case and the year, "dune|2021". A
 * provider files a film once per version (the main one, 4K, dubbed) under the same name and year, so the copies
 * share this key; related rows use it so a title is never shown twice, and a film's progress is read from all
 * of its copies. displayTitle drops release tags ("1080p", "TR Dublaj"), so "Dune 4K (2021)" joins too.
 */
export function copyKey(item: Pick<VodItem, 'kind' | 'name'>): string {
  const { title, year } = displayTitle(item.name)
  return `${item.kind}:${title.toLocaleLowerCase('tr').trim()}|${year ?? ''}`
}

/** The provider's copies of each title, keyed by copyKey, in the pool's order. */
export function groupCopies(pool: readonly VodItem[]): Map<string, VodItem[]> {
  const copies = new Map<string, VodItem[]>()
  for (const item of pool) {
    const key = copyKey(item)
    const list = copies.get(key)
    if (list) list.push(item)
    else copies.set(key, [item])
  }
  return copies
}
