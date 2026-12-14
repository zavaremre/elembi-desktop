import { describe, expect, it } from 'vitest'
import { countdown } from './fmt'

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
