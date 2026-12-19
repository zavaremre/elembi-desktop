import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'

const appData = mkdtempSync(join(tmpdir(), 'elembi-migrate-'))
const electron = vi.hoisted(() => ({ app: { isPackaged: false, getPath: (): string => '' } }))
vi.mock('electron', () => electron)

const { devProfilePath, migrateUserData } = await import('./migrate')

describe('migrateUserData', () => {
  it('never copies an old profile into a development build', () => {
    const legacy = join(appData, 'akis')
    mkdirSync(legacy, { recursive: true })
    writeFileSync(join(legacy, 'config.json'), '{}')
    const dev = join(appData, 'Elembi IPTV (dev)')
    electron.app.getPath = () => dev
    electron.app.isPackaged = false
    migrateUserData()
    expect(existsSync(join(dev, 'config.json'))).toBe(false)
  })

  it('still carries an old profile over in the installed app', () => {
    const installed = join(appData, 'Elembi IPTV')
    electron.app.getPath = () => installed
    electron.app.isPackaged = true
    migrateUserData()
    expect(existsSync(join(installed, 'config.json'))).toBe(true)
  })
})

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
