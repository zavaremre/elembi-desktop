import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { devProfilePath } from './migrate'

vi.mock('electron', () => ({ app: { getPath: () => '' } }))

describe('devProfilePath', () => {
  const base = { packaged: false, explicitDir: false, shared: false, appData: '/AppData', name: 'Elembi IPTV' }

  it('gives a development build its own profile', () => {
    expect(devProfilePath(base)).toBe(join('/AppData', 'Elembi IPTV (dev)'))
  })

  it('keeps the installed profile for a packaged build', () => {
    expect(devProfilePath({ ...base, packaged: true })).toBeNull()
  })

  it('keeps an explicit --user-data-dir or a shared profile asked for', () => {
    expect(devProfilePath({ ...base, explicitDir: true })).toBeNull()
    expect(devProfilePath({ ...base, shared: true })).toBeNull()
  })
})
