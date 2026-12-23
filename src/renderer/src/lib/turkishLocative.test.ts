import { describe, expect, it } from 'vitest'
import { turkishLocative } from './turkishLocative'

describe('turkishLocative', () => {
  it.each([
    ['beIN SPORTS 1', 'de'],
    ['beIN SPORTS 3', 'te'],
    ['beIN SPORTS 4', 'te'],
    ['Kanal 6', 'da'],
    ['Kanal 9', 'da'],
    ['Kanal 10', 'da'],
    ['Kanal 20', 'de'],
    ['Kanal 24', 'te'],
    ['Kanal 40', 'ta'],
    ['Kanal 360', 'ta'],
    ['Sahne 100', 'de'],
    ['Kanal 0', 'da']
  ])('reads the number at the end of %s', (name, ending) => {
    expect(turkishLocative(name)).toBe(ending)
  })

  it.each([
    ['A Spor', 'da'],
    ['Eurosport', 'ta'],
    ['TRT Spor Yıldız', 'da'],
    ['beIN SPORTS', 'ta'],
    ['S Sport Plus', 'ta'],
    ['S Sport+', 'ta'],
    ['beIN', 'de'],
    ['CNN TÜRK', 'te'],
    ['Belgesel', 'de'],
    ['IŞIK', 'ta']
  ])('follows the last vowel and consonant of %s', (name, ending) => {
    expect(turkishLocative(name)).toBe(ending)
  })

  it.each([
    ['NTV', 'de'],
    ['ATV', 'de'],
    ['TRT', 'de'],
    ['Tivibu TV', 'de'],
    ['MAX', 'ta']
  ])('spells %s out where it is said so', (name, ending) => {
    expect(turkishLocative(name)).toBe(ending)
  })

  it('has an ending for a name it cannot read', () => {
    expect(turkishLocative('الرياضية')).toBe('de')
    expect(turkishLocative('')).toBe('de')
    expect(turkishLocative('Spor (yedek)')).toBe('te')
  })
})
