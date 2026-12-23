import type { VodItem } from '@shared/types'

interface WatchedMarkOptions {
  /** Every copy of the film: watching one counts for the film. */
  versions: readonly VodItem[]
  /** The copy the mark is kept on. */
  chosen: VodItem | null
  finished: ReadonlySet<string>
  image: string | null
  /** In minutes, when TMDB knows it. */
  runtime: number | null | undefined
  /** The mark was written: the lists that show it read again. */
  onChange: () => void
}

export interface WatchedMarkState {
  isWatched: boolean
  toggle: () => void
}

const keyOf = (film: VodItem): string => `vod:${film.id}`

/** The film's "İzledim": the same mark the card menu and the player leave, on or off for the film as a whole. */
export function useWatchedMark({ versions, chosen, finished, image, runtime, onChange }: WatchedMarkOptions): WatchedMarkState {
  const copies = versions.length ? versions : chosen ? [chosen] : []
  const marked = copies.filter((copy) => finished.has(keyOf(copy)))
  const isWatched = marked.length > 0

  const write = async (): Promise<void> => {
    if (isWatched) {
      await Promise.all(marked.map((copy) => window.elembi.store.unmarkWatched(keyOf(copy))))
      return
    }
    if (!chosen) return
    await window.elembi.store.markUnplayedWatched({
      key: keyOf(chosen),
      kind: 'vod',
      id: chosen.id,
      title: chosen.name,
      image,
      /* A mark needs a length to be a finished row; one second does where nobody knows the film's. */
      duration: runtime ? runtime * 60 : 1,
      adult: chosen.adult
    })
  }

  const toggle = (): void => {
    write()
      .then(onChange)
      .catch((error: unknown) => console.warn('[watched] could not write the mark:', error))
  }

  return { isWatched, toggle }
}
