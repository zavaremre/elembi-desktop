import { describe, expect, it } from 'vitest'
import { fill } from './index'

describe('filling a text', () => {
  it('says one in the singular and any other count in the plural', () => {
    expect(fill('{n} {n|season|seasons}', { n: 1 })).toBe('1 season')
    expect(fill('{n} {n|season|seasons}', { n: 2 })).toBe('2 seasons')
    expect(fill('{n} {n|season|seasons}', { n: 0 })).toBe('0 seasons')
  })

  it('reads a formatted count as more than one', () => {
    expect(fill('{n} {n|channel|channels}', { n: '1.234' })).toBe('1.234 channels')
  })

  it('leaves a name it was not given visible', () => {
    expect(fill('{n} {n|title|titles}', {})).toBe('{n} {n|title|titles}')
  })
})
