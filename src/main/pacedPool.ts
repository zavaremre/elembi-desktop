/** Who waits for the answer: the posters on screen, one title's page or Home's hero, Home's genre rows while they fill, or nobody. */
export type Priority = 'screen' | 'title' | 'rows' | 'background'

/** The most urgent first. */
const PRIORITIES: readonly Priority[] = ['screen', 'title', 'rows', 'background']

/** One asker's place in the queue, for all the tasks it has to run. */
export interface Asker {
  run: <T>(task: () => Promise<T>) => Promise<T>
  /** Moves what it still waits for forward, when somebody more urgent turns out to want the same thing. */
  raise: (priority: Priority) => void
}

export interface PacedPool {
  asker: (priority: Priority) => Asker
}

/**
 * Runs tasks a few at a time and keeps their starts apart. TMDB refuses more than some forty requests a second, and
 * Home's rows and the catalogue's filler ask it for hundreds at once: they share one spacing, the rows first, and a
 * title's page goes ahead of both rather than behind hundreds. The posters
 * on screen, a few dozen at a time, wait for neither; the others make up for them, so the sum stays the same.
 */
export function createPacedPool({ concurrency, spacingMs }: { concurrency: number; spacingMs: number }): PacedPool {
  const waiting: { place: { priority: Priority }; begin: () => Promise<void> }[] = []
  const running = { screen: 0, paced: 0 }
  let nextStartAt = 0
  let timer: ReturnType<typeof setTimeout> | null = null

  const startNext = (priority: Priority): boolean => {
    const index = waiting.findIndex(({ place }) => place.priority === priority)
    if (index < 0) return false
    const [{ begin }] = waiting.splice(index, 1)
    const lane = priority === 'screen' ? 'screen' : 'paced'
    running[lane] += 1
    nextStartAt = Math.max(nextStartAt, Date.now()) + spacingMs
    void begin().finally(() => {
      running[lane] -= 1
      pump()
    })
    return true
  }

  const pump = (): void => {
    while (running.screen < concurrency) if (!startNext('screen')) break
    if (timer || waiting.length === 0 || running.paced >= concurrency) return
    const wait = nextStartAt - Date.now()
    if (wait > 0) {
      timer = setTimeout(() => {
        timer = null
        pump()
      }, wait)
      return
    }
    if (startNext('title') || startNext('rows') || startNext('background')) pump()
  }

  return {
    asker: (priority) => {
      const place = { priority }
      return {
        run: (task) =>
          new Promise((resolve, reject) => {
            waiting.push({ place, begin: () => task().then(resolve, reject) })
            pump()
          }),
        raise: (wanted) => {
          if (PRIORITIES.indexOf(wanted) >= PRIORITIES.indexOf(place.priority)) return
          place.priority = wanted
          pump()
        }
      }
    }
  }
}
