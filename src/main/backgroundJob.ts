/** Taken from the job's list at a time; between batches the list is read again, so new work joins in its place. */
const BATCH = 48
/** Worked on at once. */
const WORKERS = 6
/** How long a job rests after a failure: once, twice, and every time after that until something succeeds. */
const RETRY_WAITS_MS = [60_000, 5 * 60_000, 15 * 60_000] as const

export interface BackgroundJob {
  /** Begins after the delay; does nothing while the job runs, is about to, or rests after a failure. */
  start: (delayMs?: number) => void
  /** Resting after a failure. */
  isPaused: () => boolean
}

/**
 * Works through a list in small batches until nothing is left. The first failure ends the run at once (a network that is
 * down, or a service that refuses, is not asked thousands of times more), and one try after a rest picks up where it was:
 * `next` lists only what is still missing.
 */
export function createBackgroundJob<T>({
  next,
  run,
  onState
}: {
  /** The next items still to do, most wanted first. */
  next: (count: number) => T[]
  /** Does one and keeps its result; throws when it could not be done. */
  run: (item: T) => Promise<void>
  onState: () => void
}): BackgroundJob {
  let running = false
  let isPaused = false
  let failures = 0
  let timer: ReturnType<typeof setTimeout> | null = null

  const setPaused = (value: boolean): void => {
    if (isPaused === value) return
    isPaused = value
    onState()
  }

  const runBatch = async (batch: T[]): Promise<void> => {
    let index = 0
    let hasFailed = false
    const work = async (): Promise<void> => {
      while (!hasFailed && index < batch.length) {
        const item = batch[index++]
        try {
          await run(item)
          failures = 0
        } catch (error) {
          hasFailed = true
          throw error
        }
      }
    }
    const results = await Promise.allSettled(Array.from({ length: Math.min(WORKERS, batch.length) }, work))
    const failed = results.find((result) => result.status === 'rejected')
    if (failed) throw failed.reason
  }

  const runAll = async (): Promise<void> => {
    running = true
    try {
      for (let batch = next(BATCH); batch.length > 0; batch = next(BATCH)) {
        await runBatch(batch)
        setPaused(false)
      }
      setPaused(false)
    } catch (error) {
      const wait = RETRY_WAITS_MS[Math.min(failures, RETRY_WAITS_MS.length - 1)]
      failures += 1
      console.warn(`[facts] stopped, next try in ${wait / 60_000} min:`, error instanceof Error ? error.message : error)
      setPaused(true)
      schedule(wait)
    } finally {
      running = false
    }
  }

  const schedule = (delayMs: number): void => {
    if (timer) return
    timer = setTimeout(() => {
      timer = null
      if (!running) void runAll()
    }, delayMs)
    /* A rest must not keep the process alive on its own. */
    timer.unref()
  }

  return {
    start: (delayMs = 0) => {
      if (!running) schedule(delayMs)
    },
    isPaused: () => isPaused
  }
}
