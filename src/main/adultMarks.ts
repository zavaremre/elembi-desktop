import { isAdultCategory, isAdultChannelName } from '../shared/adultContent'

type Entry = { name: string; group: string; adult?: boolean }

/**
 * Marks entries of a catalogue saved before entries carried `adult` (mobile's "older catalogue marked once from
 * names"): by its category's name, and a channel also by its own name. The saved copy holds the cleaned category
 * name, which keeps the words the check reads. Entries already marked are left as the panel's answer said, and the
 * same array comes back when nothing was missing, so a fresh catalogue costs one pass.
 */
export function withAdultMarks<T extends Entry>(items: T[], channels: boolean): T[] {
  if (items.every((item) => item.adult !== undefined)) return items
  const groups = new Map<string, boolean>()
  const adultGroup = (group: string): boolean => {
    let adult = groups.get(group)
    if (adult === undefined) {
      adult = isAdultCategory(group)
      groups.set(group, adult)
    }
    return adult
  }
  return items.map((item) =>
    item.adult !== undefined ? item : { ...item, adult: adultGroup(item.group) || (channels && isAdultChannelName(item.name)) }
  )
}
