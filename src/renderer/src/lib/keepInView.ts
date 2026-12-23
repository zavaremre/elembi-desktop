/**
 * Scrolls a list to one of its rows and nothing else: scrollIntoView moves the page as well when the list is partly
 * out of the window. `nearest` moves only as far as it must (a menu walked with the arrow keys), `centre` puts the
 * row in the middle (a season opening at the episode the viewer is on).
 */
export function keepInView(list: HTMLElement, row: HTMLElement, place: 'nearest' | 'centre'): void {
  const view = list.getBoundingClientRect()
  const box = row.getBoundingClientRect()
  if (place === 'centre') {
    list.scrollTop += box.top - view.top - (view.height - box.height) / 2
    return
  }
  if (box.top < view.top) list.scrollTop -= view.top - box.top
  else if (box.bottom > view.bottom) list.scrollTop += box.bottom - view.bottom
}
