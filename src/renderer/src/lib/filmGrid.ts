/**
 * The column beside a film's backdrop, top to bottom and always in this order: the trailer, the film of its series to
 * watch first or next, the provider's copies. The rows under it are those of every title (lib/cardGrid.ts).
 */

/** `still`: a picture that only keeps the trailer's place. `maker`: the director. */
export type SideCard = 'trailer' | 'still' | 'series' | 'versions' | 'gallery' | 'maker'

const ORDER: readonly SideCard[] = ['trailer', 'still', 'series', 'versions']

/** What stands under a picture that would have the column to itself, the first of them the film has. */
const UNDER_A_LONE_PICTURE: readonly SideCard[] = ['gallery', 'maker']

const PICTURES: ReadonlySet<SideCard> = new Set(['trailer', 'still', 'series'])

/** A card that is one picture from edge to edge and takes whatever height the others leave. */
export const isPicture = (card: SideCard): boolean => PICTURES.has(card)

/** What stands there of what the film has; none, and the backdrop takes the whole row. */
export function sideColumn(has: ReadonlySet<SideCard>): SideCard[] {
  const hasPicture = has.has('trailer') || has.has('series')
  const column = ORDER.filter((card) => has.has(card) && (card !== 'still' || !hasPicture))
  /* Alone it is stretched higher than it is wide, a crop out of the middle of a wide still. */
  const isLonePicture = column.length === 1 && isPicture(column[0])
  const under = isLonePicture ? UNDER_A_LONE_PICTURE.find((card) => has.has(card)) : undefined
  return under ? [...column, under] : column
}
