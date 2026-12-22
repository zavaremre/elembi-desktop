import { describe, expect, it } from 'vitest'
import { makeT } from '@shared/i18n'
import { budget, countdown, dur } from './fmt'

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

describe('budget', () => {
  const both = (dollars: number): string[] => [budget(dollars, makeT('tr')), budget(dollars, makeT('en'))]

  it('is short in both languages', () => {
    expect(both(60_000)).toEqual(['60 bin $', '$60K'])
    expect(both(1_200_000)).toEqual(['1,2 mn $', '$1.2M'])
    expect(both(1_500)).toEqual(['1,5 bin $', '$1.5K'])
    expect(both(1_100_000_000)).toEqual(['1,1 mr $', '$1.1B'])
  })

  it('drops the decimal once the number is long', () => {
    expect(both(185_400_000)).toEqual(['185 mn $', '$185M'])
    expect(both(12_500_000)).toEqual(['12,5 mn $', '$12.5M'])
  })

  it('goes over to the next unit rather than write a thousand of one', () => {
    expect(both(999_499)).toEqual(['999 bin $', '$999K'])
    expect(both(999_500)).toEqual(['1 mn $', '$1M'])
    expect(both(999_999_999)).toEqual(['1 mr $', '$1B'])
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
