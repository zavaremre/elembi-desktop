import { describe, expect, it } from 'vitest'
import { originOf, tellsOrigins } from './origin'

describe('originOf', () => {
  it('goes by the language a title was made in', () => {
    expect(originOf('tr')).toBe('domestic')
    expect(originOf('en')).toBe('foreign')
  })
  it('says nothing of a title without one', () => {
    expect([null, undefined, ''].map(originOf)).toEqual([null, null, null])
  })
})

describe('tellsOrigins', () => {
  it('is for the Turkish interface alone, however its language is written', () => {
    expect(['tr', 'tr-TR', 'en', 'en-US'].map(tellsOrigins)).toEqual([true, true, false, false])
  })
})
