import { describe, expect, it } from 'vitest'
import { makeT } from '@shared/i18n'
import type { ProviderStatus } from '@shared/types'
import { connectionLead } from './connectionLead'

const t = makeT('tr')
const NOW = new Date(2026, 5, 10, 18, 0).getTime()
const MINUTE = 60_000

const user: NonNullable<ProviderStatus['user']> = { status: 'Active', expires: '12 Mart 2027', expiresAt: NOW + 1000 * MINUTE, maxConnections: '1', activeConnections: '0' }
const status: ProviderStatus = { ok: true, message: '', user }
type State = Parameters<typeof connectionLead>[0]
const base: State = { status, isLoading: false, line: { state: 'ok' }, isOnline: true }
const withUser = (change: Partial<NonNullable<ProviderStatus['user']>>): State => ({ ...base, status: { ...status, user: { ...user, ...change } } })

describe('connectionLead', () => {
  it('says the subscription works, and until when', () => {
    expect(connectionLead(base, NOW, t)).toEqual({ isOk: true, title: 'Bağlantı çalışıyor', note: '12 Mart 2027 tarihine kadar geçerli', action: null })
    expect(connectionLead(withUser({ expires: null }), NOW, t)?.note).toBe('Bitiş tarihi yok')
  })

  it('says nothing while the first login is on its way', () => {
    expect(connectionLead({ ...base, status: null, isLoading: true }, NOW, t)).toBeNull()
  })

  it('names the lost network before anything that follows from it', () => {
    const offline = connectionLead({ ...base, isOnline: false, line: { state: 'unreachable', until: NOW + MINUTE } }, NOW, t)
    expect(offline).toEqual({ isOk: false, title: 'İnternet bağlantısı yok', note: null, action: null })
  })

  it('leads to the setup screen when the details are refused or look changed', () => {
    expect(connectionLead({ ...base, line: { state: 'badCredentials' } }, NOW, t)).toMatchObject({ isOk: false, title: 'Şifren kabul edilmedi', action: 'update' })
    expect(connectionLead({ ...base, line: { state: 'ok', hint: 'credentials' } }, NOW, t)).toMatchObject({ isOk: false, action: 'update' })
    const held: State = { ...base, line: { state: 'unreachable', until: NOW + 5 * MINUTE, hint: 'credentials' } }
    expect(connectionLead(held, NOW, t)).toMatchObject({ title: 'Şifren değişmiş olabilir', note: '5 dk sonra yeniden deneyebilirsin', action: 'update' })
  })

  it('offers no retry during the pause, which would send nothing, and one after it', () => {
    const line = { state: 'blocked', until: NOW + 12.5 * MINUTE } as const
    expect(connectionLead({ ...base, line }, NOW, t)).toMatchObject({ note: 'Sağlayıcı geçici olarak engelledi, ~13 dk', action: null })
    expect(connectionLead({ ...base, line: { ...line, state: 'unreachable' } }, NOW, t)).toMatchObject({ note: '13 dk sonra yeniden deneyebilirsin', action: null })
    expect(connectionLead({ ...base, line }, line.until, t)).toMatchObject({ title: 'Sağlayıcına ulaşılamıyor', note: null, action: 'retry' })
  })

  it('offers a retry after a failed login', () => {
    expect(connectionLead({ ...base, status: null }, NOW, t)).toMatchObject({ isOk: false, action: 'retry' })
    expect(connectionLead({ ...base, status: { ok: false, message: 'Sunucu yanıt vermedi' } }, NOW, t)).toMatchObject({ note: 'Sunucu yanıt vermedi', action: 'retry' })
  })

  it('does not call an ended or closed subscription working, though its login is accepted', () => {
    expect(connectionLead(withUser({ status: 'Expired' }), NOW, t)).toMatchObject({ isOk: false, title: 'Aboneliğinin süresi dolmuş', note: '12 Mart 2027 tarihinde bitti' })
    expect(connectionLead(withUser({ expiresAt: NOW }), NOW, t)).toMatchObject({ isOk: false, title: 'Aboneliğinin süresi dolmuş' })
    expect(connectionLead(withUser({ status: 'Banned' }), NOW, t)).toMatchObject({ isOk: false, title: 'Sağlayıcı aboneliğini engellemiş' })
    expect(connectionLead(withUser({ status: 'Disabled' }), NOW, t)).toMatchObject({ isOk: false, title: 'Sağlayıcı aboneliğini kapatmış' })
  })
})
