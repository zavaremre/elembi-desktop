/** Window maths for a list whose rows all have one height, so that a thousand channels cost a dozen rows. */

interface RowWindow {
  scrollTop: number
  /** The height of the part that shows. */
  height: number
  rowHeight: number
  count: number
}

/** The rows that show, [from, to), and as many more on each side as [overscan] says. */
export function rowsInView({ scrollTop, height, rowHeight, count }: RowWindow, overscan = 0): [number, number] {
  const first = Math.floor(Math.max(0, scrollTop) / rowHeight)
  const end = Math.ceil((Math.max(0, scrollTop) + Math.max(0, height)) / rowHeight)
  const to = Math.min(count, end + overscan)
  return [Math.min(Math.max(0, first - overscan), to), to]
}

/** Where to scroll so that a row shows whole, as little as possible; the place it is at when it already does. */
export function scrollToShow(index: number, { scrollTop, height, rowHeight }: Omit<RowWindow, 'count'>): number {
  const top = index * rowHeight
  if (top < scrollTop) return top
  const bottom = top + rowHeight
  return bottom > scrollTop + height ? bottom - height : scrollTop
}

/** Where to scroll so that a row stands in the middle, as far as the list's ends allow. */
export function scrollToCentre(index: number, { height, rowHeight, count }: Omit<RowWindow, 'scrollTop'>): number {
  const furthest = Math.max(0, count * rowHeight - height)
  return Math.min(furthest, Math.max(0, index * rowHeight - (height - rowHeight) / 2))
}
