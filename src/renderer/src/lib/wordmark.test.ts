import { describe, expect, it } from 'vitest'
import { WORDMARK_GROUNDS, wordmarkFor, wordmarkGroundGradient, wordmarkHeight } from './wordmark'

describe('wordmarkFor', () => {
  it('reads the service from the leading words, ignoring filler', () => {
    expect(wordmarkFor(['Netflix Dizileri'])?.ratio).toBe(3.7)
    expect(wordmarkFor(['TR: Disney+ Yeni'])?.ratio).toBe(1.83)
    expect(wordmarkFor(['BluTV Diziler'])).toEqual(wordmarkFor(['HBO Max Filmleri']))
    expect(wordmarkFor(['TV + SERIES'])?.ratio).toBe(1.63)
  })

  it('reads the Turkish dotted and dotless i', () => {
    expect(wordmarkFor(['NETFLIX DİZİLERİ'])?.key).toBe('netflix')
    expect(wordmarkFor(['GAİN DİZİLERİ'])?.key).toBe('gain')
    expect(wordmarkFor(['TABİİ'])?.key).toBe('tabii')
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

describe('wordmarkGroundGradient', () => {
  it('has two real colours for every service', () => {
    for (const { light, dark } of Object.values(WORDMARK_GROUNDS)) {
      expect(light).toMatch(/^#[0-9A-F]{6}$/)
      expect(dark).toMatch(/^#[0-9A-F]{6}$/)
    }
  })

  it('runs from the light corner to the dark one', () => {
    expect(wordmarkGroundGradient('disney')).toBe('linear-gradient(135deg, #1F4FD8 0%, #04166B 100%)')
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
