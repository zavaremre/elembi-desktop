/**
 * How a title page's rails stand (Emre, 2026-12-23: "bunlar yan yana olsun daha derli toplu olur"): a few titles take
 * the room of a few posters, and the next rail stands beside them instead of under them. Lines are filled from edge
 * to edge; a rail with more titles than its place scrolls inside it.
 */

export interface RailPlace {
  /** The rail's place in the list it came from. */
  at: number
  /** Posters beside each other. */
  slots: number
}

/** A single title is a picture two posters wide. */
export const SINGLE_SLOTS = 2
/** A rail with more titles than fit is not worth a narrower place than this. */
export const RAIL_MIN = 3

const used = (line: readonly RailPlace[]): number => line.reduce((sum, place) => sum + place.slots, 0)

/** Takes places from the line's last rail, as long as that one stays wide enough to scroll in. */
function yields(line: readonly RailPlace[], slots: number): boolean {
  const last = line.at(-1)
  if (!last || last.slots - slots < RAIL_MIN) return false
  last.slots -= slots
  return true
}

/** `counts`: how many titles each rail has, in the order they are drawn. `slots`: posters beside each other on the page. */
export function railLines(counts: readonly number[], slots: number): RailPlace[][] {
  const lines: RailPlace[][] = [[]]
  counts.forEach((count, at) => {
    const needs = Math.min(count === 1 ? SINGLE_SLOTS : count, slots)
    const least = Math.min(needs, RAIL_MIN)
    const line = lines[lines.length - 1]
    const free = slots - used(line)
    const fits = free >= least || (free > 0 && yields(line, least - free))
    if (fits) line.push({ at, slots: Math.min(needs, slots - used(line)) })
    else lines.push([{ at, slots: needs }])
  })

  /* A few titles left alone at the end stand beside the line over them. */
  const last = lines[lines.length - 1]
  const before = lines[lines.length - 2]
  if (before && used(last) < slots && yields(before, used(last) - (slots - used(before)))) before.push(...(lines.pop() ?? []))

  for (const line of lines) {
    const single = line.find(({ at }) => counts[at] === 1)
    if (single) single.slots += slots - used(line)
  }
  return lines.filter((line) => line.length > 0)
}
