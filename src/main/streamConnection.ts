import type { ChildProcess } from 'node:child_process'

/**
 * How long the line is left alone between two streams. The subscription allows one connection, and the panel needs a
 * moment to notice that the last one is gone: a stream opened in the same instant is counted as a second one and refused.
 */
export const REOPEN_PAUSE_MS = 400
/** A killed ffmpeg is gone within milliseconds; one that is not must not hold up the next stream for ever. */
const EXIT_WAIT_MS = 1000

let closing: Promise<void> = Promise.resolve()

export const pause = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms))

/** Ends an ffmpeg that reads from the provider, and remembers it for the stream that comes next. */
export function closeStream(child: ChildProcess): void {
  if (child.exitCode !== null || child.signalCode !== null) return
  const ended = new Promise<void>((resolve) => child.once('exit', () => resolve()))
  child.kill('SIGKILL')
  closing = Promise.race([ended, pause(EXIT_WAIT_MS)]).then(() => pause(REOPEN_PAUSE_MS))
}

/** Settles once the stream closed last has let go of the line. */
export const connectionFree = (): Promise<void> => closing
