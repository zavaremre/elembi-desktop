import { describe, expect, it } from 'vitest'
import type { Translate } from '@/i18n'
import { timeLeft } from './timeLeft'

const t = ((key: string, vars: Record<string, number>) => `${key} ${Object.values(vars).join(':')}`) as Translate
const MINUTE = 60_000

describe('timeLeft', () => {
  it('names hours and minutes only where there are any', () => {
    expect(timeLeft(8 * MINUTE, t)).toBe('time.leftM 8')
    expect(timeLeft(120 * MINUTE, t)).toBe('live.leftH 2')
    expect(timeLeft(128 * MINUTE, t)).toBe('live.leftHm 2:8')
  })

  it('counts a started minute, and never says none is left', () => {
    expect(timeLeft(61_000, t)).toBe('time.leftM 2')
    expect(timeLeft(0, t)).toBe('time.leftM 1')
  })
})
