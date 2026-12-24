import type { ChildProcess } from 'node:child_process'
import { EventEmitter } from 'node:events'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { closeStream, connectionFree, REOPEN_PAUSE_MS } from './streamConnection'

/** An ffmpeg that takes a while to go after it is killed. */
function reader(exitsAfterMs: number, exitCode: number | null = null): ChildProcess & { kill: ReturnType<typeof vi.fn> } {
  const child = Object.assign(new EventEmitter(), {
    exitCode,
    signalCode: null,
    kill: vi.fn(() => {
      setTimeout(() => child.emit('exit', null, 'SIGKILL'), exitsAfterMs)
      return true
    })
  })
  return child as unknown as ChildProcess & { kill: ReturnType<typeof vi.fn> }
}

/** Says when the line became free, counted from now. */
function whenFree(): { at: number | null } {
  const from = Date.now()
  const free: { at: number | null } = { at: null }
  void connectionFree().then(() => (free.at = Date.now() - from))
  return free
}

beforeEach(() => vi.useFakeTimers())
afterEach(async () => {
  await vi.runAllTimersAsync()
  vi.useRealTimers()
})

describe('the one connection to the provider', () => {
  it('is free when nothing was open', async () => {
    const free = whenFree()
    await vi.advanceTimersByTimeAsync(0)
    expect(free.at).toBe(0)
  })

  it('is free a moment after the last reader has really gone', async () => {
    const child = reader(250)
    closeStream(child)
    expect(child.kill).toHaveBeenCalledWith('SIGKILL')
    const free = whenFree()
    await vi.advanceTimersByTimeAsync(250 + REOPEN_PAUSE_MS - 1)
    expect(free.at).toBeNull()
    await vi.advanceTimersByTimeAsync(1)
    expect(free.at).toBe(250 + REOPEN_PAUSE_MS)
  })

  it('does not wait for ever for a reader that will not go', async () => {
    closeStream(reader(60_000))
    const free = whenFree()
    await vi.advanceTimersByTimeAsync(1000 + REOPEN_PAUSE_MS)
    expect(free.at).toBe(1000 + REOPEN_PAUSE_MS)
  })

  it('leaves a reader alone that has ended by itself', async () => {
    const child = reader(0, 1)
    closeStream(child)
    expect(child.kill).not.toHaveBeenCalled()
    const free = whenFree()
    await vi.advanceTimersByTimeAsync(0)
    expect(free.at).toBe(0)
  })
})
