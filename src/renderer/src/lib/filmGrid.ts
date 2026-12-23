/**
 * The column beside a film's backdrop, top to bottom and always in this order: the trailer, the film of its series to
 * watch first or next, the provider's copies. The rows under it are those of every title (lib/cardGrid.ts).
 */

/** `still`: a picture that only keeps the trailer's place. */
export type SideCard = 'trailer' | 'still' | 'series' | 'versions'

const ORDER: readonly SideCard[] = ['trailer', 'still', 'series', 'versions']

export const isPicture = (card: SideCard): boolean => card !== 'versions'

/** What stands there of what the film has; none, and the backdrop takes the whole row. */
export function sideColumn(has: ReadonlySet<SideCard>): SideCard[] {
  const hasPicture = has.has('trailer') || has.has('series')
  return ORDER.filter((card) => has.has(card) && (card !== 'still' || !hasPicture))
}
