/** What asks: the page on screen, or a job nobody is waiting on. */
export type Priority = 'viewer' | 'background'

export interface PacedPool {
  run: <T>(task: () => Promise<T>, priority: Priority) => Promise<T>
}

/**
 * Runs tasks a few at a time and never two starts closer than the spacing. TMDB refuses more than some forty requests
 * a second, and the page on screen, Home's rows and the catalogue's filler all ask it at once: one pool keeps their sum
 * under that, and what the viewer is looking at goes before the filler's work.
 */
export function createPacedPool({ concurrency, spacingMs }: { concurrency: number; spacingMs: number }): PacedPool {
  const waiting: Record<Priority, (() => void)[]> = { viewer: [], background: [] }
  let running = 0
  let nextStartAt = 0
  let timer: ReturnType<typeof setTimeout> | null = null

  const pump = (): void => {
    if (timer || running >= concurrency || waiting.viewer.length + waiting.background.length === 0) return
    const wait = nextStartAt - Date.now()
    if (wait > 0) {
      timer = setTimeout(() => {
        timer = null
        pump()
      }, wait)
      return
    }
    const start = waiting.viewer.shift() ?? waiting.background.shift()
    if (!start) return
    running += 1
    nextStartAt = Date.now() + spacingMs
    start()
    pump()
  }

  return {
    run: (task, priority) =>
      new Promise((resolve, reject) => {
        waiting[priority].push(() => {
          void task()
            .then(resolve, reject)
            .finally(() => {
              running -= 1
              pump()
            })
        })
        pump()
      })
  }
}
