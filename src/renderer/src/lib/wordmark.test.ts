import { describe, expect, it } from 'vitest'
import { wordmarkFor, wordmarkHeight } from './wordmark'

describe('wordmarkFor', () => {
  it('reads the service from the leading words, ignoring filler', () => {
    expect(wordmarkFor(['Netflix Dizileri'])?.ratio).toBe(3.7)
    expect(wordmarkFor(['TR: Disney+ Yeni'])?.ratio).toBe(1.83)
    expect(wordmarkFor(['BluTV Diziler'])).toEqual(wordmarkFor(['HBO Max Filmleri']))
    expect(wordmarkFor(['TV + SERIES'])?.ratio).toBe(1.63)
  })

  it('keeps other services and genres unmatched', () => {
    expect(wordmarkFor(['APPLE TV +'])).toBeNull()
    expect(wordmarkFor(['Yerli Filmler', 'Komedi'])).toBeNull()
    expect(wordmarkFor([])).toBeNull()
  })

  it('uses the first category that matches', () => {
    expect(wordmarkFor(['Komedi', 'GAIN'])?.ratio).toBe(2.0)
  })
})

describe('wordmarkHeight', () => {
  it('gives a square or stacked mark the whole height', () => {
    expect(wordmarkHeight(1, 56)).toBe(56)
    expect(wordmarkHeight(2.9, 56)).toBe(56)
  })

  it('brings a wide mark down by the square root of its ratio', () => {
    expect(wordmarkHeight(3.7, 56)).toBeCloseTo(56 * Math.sqrt(2.9 / 3.7))
    expect(Math.round(wordmarkHeight(3.7, 40))).toBe(35)
  })

  it('never takes a very wide mark below about half the height', () => {
    expect(wordmarkHeight(40, 56)).toBeCloseTo(56 * 0.52)
  })
})
