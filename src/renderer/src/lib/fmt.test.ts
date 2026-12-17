import { describe, expect, it } from 'vitest'
import { makeT } from '@shared/i18n'
import { countdown, dur } from './fmt'

describe('countdown', () => {
  it('shows minutes and padded seconds', () => {
    expect(countdown(15 * 60_000)).toBe('15:00')
    expect(countdown(14 * 60_000 + 32_000)).toBe('14:32')
    expect(countdown(9_000)).toBe('0:09')
  })

  it('rounds a part second up, so it never reads 0:00 while the pause lasts', () => {
    expect(countdown(400)).toBe('0:01')
    expect(countdown(60_001)).toBe('1:01')
  })

  it('stops at zero and adds hours past an hour', () => {
    expect(countdown(-5_000)).toBe('0:00')
    expect(countdown(3_600_000 + 65_000)).toBe('1:01:05')
  })
})

describe('dur', () => {
  it('writes minutes alone as a word in English and Turkish', () => {
    expect(dur(8, makeT('en'))).toBe('8 min')
    expect(dur(8, makeT('tr'))).toBe('8 dk')
  })

  it('keeps the packed form past an hour', () => {
    expect(dur(125, makeT('en'))).toBe('2h 05m')
    expect(dur(125, makeT('tr'))).toBe('2s 05dk')
  })

  it('shows nothing without a runtime', () => {
    expect(dur(null, makeT('en'))).toBeNull()
    expect(dur(0, makeT('en'))).toBeNull()
  })
})
