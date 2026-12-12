import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const userData = mkdtempSync(join(tmpdir(), 'elembi-catalog-'))
let account = 'http://one.example:8080|demo'

vi.mock('electron', () => ({ app: { getPath: () => userData } }))
vi.mock('./config', () => ({ savedAccount: () => account }))

const { catalog, clearCatalog } = await import('./catalog')

const HOUR = 3600_000

describe('the saved catalogue', () => {
  beforeEach(() => {
    account = 'http://one.example:8080|demo'
    clearCatalog()
  })

  it('serves the saved copy to the subscription that saved it', async () => {
    await catalog('channels', HOUR, async () => ['one'])
    const load = vi.fn(async () => ['again'])
    expect(await catalog('channels', HOUR, load)).toEqual(['one'])
    expect(load).not.toHaveBeenCalled()
  })

  it("never serves another subscription's copy, not even when the panel cannot be reached", async () => {
    await catalog('channels', HOUR, async () => ['one'])
    account = 'http://two.example:8080|other'
    expect(await catalog('channels', HOUR, async () => ['two'])).toEqual(['two'])

    account = 'http://three.example:8080|third'
    await expect(
      catalog('channels', HOUR, async () => {
        throw new Error('unreachable')
      })
    ).rejects.toThrow('unreachable')
  })
})
