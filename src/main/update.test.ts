import { describe, expect, it, vi } from 'vitest'

vi.mock('electron', () => ({ app: { getName: () => 'Elembi IPTV' }, BrowserWindow: { getAllWindows: () => [] } }))
vi.mock('electron-updater', () => ({ default: { autoUpdater: {} } }))
vi.mock('./config', () => ({ config: () => ({}) }))

const { isNewer } = await import('./update')

describe('which version is newer', () => {
  it('compares the numbers, not the text', () => {
    expect(isNewer('0.10.0', '0.9.0')).toBe(true)
    expect(isNewer('v0.12.1', '0.12.0')).toBe(true)
    expect(isNewer('0.12.0', '0.12.0')).toBe(false)
    expect(isNewer('0.11.9', '0.12.0')).toBe(false)
  })

  it('puts a beta after the release before it and before its own release', () => {
    expect(isNewer('0.13.0-beta.1', '0.12.1')).toBe(true)
    expect(isNewer('0.12.1', '0.13.0-beta.1')).toBe(false)
    expect(isNewer('0.13.0', '0.13.0-beta.1')).toBe(true)
    expect(isNewer('0.13.0-beta.1', '0.13.0')).toBe(false)
  })

  it('orders betas by their number', () => {
    expect(isNewer('0.13.0-beta.2', '0.13.0-beta.1')).toBe(true)
    expect(isNewer('0.13.0-beta.10', '0.13.0-beta.9')).toBe(true)
    expect(isNewer('0.13.0-beta.1', '0.13.0-beta.1')).toBe(false)
    expect(isNewer('0.13.0-rc.1', '0.13.0-beta.3')).toBe(true)
  })
})
