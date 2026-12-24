import { createServer, type Socket } from 'node:net'
import { describe, expect, it, vi } from 'vitest'
import { acquireAccountLock, holdAccount, lockKey, lockPort, releaseAccount } from './instanceLock'

describe('account lock', () => {
  it('keys the account on host and user, not on how the address was typed', () => {
    expect(lockKey('http://Panel.example:8080/', 'demo')).toBe(lockKey('http://panel.example:8080', 'demo'))
    expect(lockKey('http://panel.example:8080', 'demo')).not.toBe(lockKey('http://panel.example:8080', 'other'))
    expect(lockKey('http://panel.example:8080', 'demo')).not.toBe(lockKey('http://127.0.0.1:8787', 'demo'))
  })

  it('puts the port below the ephemeral range', () => {
    const port = lockPort(lockKey('http://panel.example:8080', 'demo'))
    expect(port).toBeGreaterThanOrEqual(41_000)
    expect(port).toBeLessThan(49_000)
  })

  it('lets a second copy of the same account find the first, which is told to come forward', async () => {
    const key = lockKey('http://lock-test-a.example', 'demo')
    const told = vi.fn()
    const first = await acquireAccountLock(key, told)
    expect(first.held).toBe(false)
    const second = await acquireAccountLock(key, () => {})
    expect(second.held).toBe(true)
    expect(told).toHaveBeenCalledTimes(1)
    if (!first.held) await first.lock.release()
    const third = await acquireAccountLock(key, () => {})
    expect(third.held).toBe(false)
    if (!third.held) await third.lock.release()
  })

  it('lets copies on different panels run side by side', async () => {
    const a = await acquireAccountLock(lockKey('http://lock-test-b.example', 'demo'), () => {})
    const b = await acquireAccountLock(lockKey('http://lock-test-c.example', 'demo'), () => {})
    expect(a.held).toBe(false)
    expect(b.held).toBe(false)
    if (!a.held) await a.lock.release()
    if (!b.held) await b.lock.release()
  })

  it('is let go when the subscription is deleted, so another copy may use it', async () => {
    const key = lockKey('http://lock-test-e.example', 'demo')
    expect(await holdAccount('http://lock-test-e.example', 'demo')).toBe(true)
    expect((await acquireAccountLock(key, () => {})).held).toBe(true)
    await releaseAccount()
    const next = await acquireAccountLock(key, () => {})
    expect(next.held).toBe(false)
    if (!next.held) await next.lock.release()
  })

  it('does not refuse to start when something else sits on the port', async () => {
    const key = lockKey('http://lock-test-d.example', 'demo')
    const sockets: Socket[] = []
    const stranger = createServer((socket) => {
      sockets.push(socket)
      socket.end('hello\n')
    })
    await new Promise<void>((resolve) => stranger.listen(lockPort(key), '127.0.0.1', () => resolve()))
    const result = await acquireAccountLock(key, () => {})
    expect(result.held).toBe(false)
    for (const socket of sockets) socket.destroy()
    await new Promise<void>((resolve) => stranger.close(() => resolve()))
  })
})
