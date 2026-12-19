import { describe, expect, it } from 'vitest'
import { makeT } from '@shared/i18n'
import type { LineAccount } from '@shared/lineUsage'
import { lineSummary } from './lineSummary'

const EXPIRES = Date.UTC(2027, 11, 19, 12)

function account(patch: Partial<LineAccount> = {}): LineAccount {
  return { activeCons: 1, maxConnections: 2, expiresAt: EXPIRES, status: 'Active', fetchedAt: 0, afterStreamFailure: false, ...patch }
}

const tr = makeT('tr')
const en = makeT('en')

describe('lineSummary', () => {
  it('reads the line in Turkish', () => {
    expect(lineSummary(account(), tr, 'tr-TR')).toBe('2 bağlantı · şu an 1 açık · bitiş 19.12.2027')
  })

  it('counts connections in English, one and many', () => {
    expect(lineSummary(account({ maxConnections: 1, activeCons: 0 }), en, 'en-GB')).toBe('1 connection · 0 open now · expires 19/12/2027')
    expect(lineSummary(account(), en, 'en-GB')).toBe('2 connections · 1 open now · expires 19/12/2027')
  })

  it('names a status that is not Active', () => {
    expect(lineSummary(account({ status: 'Expired' }), tr, 'tr-TR')).toBe('2 bağlantı · şu an 1 açık · bitiş 19.12.2027 · Süresi dolmuş')
    expect(lineSummary(account({ status: 'Paused' }), en, 'en-GB')).toBe('2 connections · 1 open now · expires 19/12/2027 · Paused')
  })

  it('leaves out what the panel did not send', () => {
    expect(lineSummary(account({ expiresAt: null, activeCons: null }), tr, 'tr-TR')).toBe('2 bağlantı')
  })

  it('has nothing to say without an answer or a limit', () => {
    expect(lineSummary(null, tr, 'tr-TR')).toBeNull()
    expect(lineSummary(account({ maxConnections: null }), tr, 'tr-TR')).toBeNull()
    expect(lineSummary(account({ maxConnections: 0 }), tr, 'tr-TR')).toBeNull()
  })
})
