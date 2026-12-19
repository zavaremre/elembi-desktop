import { describe, expect, it } from 'vitest'

import { TITLE_ART_TONES, estimatedLines, fitTitleSize, titleArtScale, titleArtTone, titleHash } from './titleArt'

/** WCAG relative luminance of a #RRGGBB colour. */
function luminance(hex: string): number {
  const channels = [1, 3, 5].map((start) => Number.parseInt(hex.slice(start, start + 2), 16) / 255)
  const [r = 0, g = 0, b = 0] = channels.map((value) =>
    value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
  )
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

describe('titleArtTone', () => {
  it('gives a title the same tone whatever its case', () => {
    expect(titleArtTone('Night Train')).toBe(titleArtTone('NIGHT TRAIN'))
  })

  it('spreads titles over the tones', () => {
    const names = Array.from({ length: 200 }, (_, index) => `Title ${index}`)
    expect(new Set(names.map(titleArtTone)).size).toBe(TITLE_ART_TONES.length)
  })

  it('keeps white and the caption grey above 4.5:1 on every tone', () => {
    for (const tone of TITLE_ART_TONES)
      for (const background of [tone.top, tone.bottom]) {
        expect((luminance('#F5F5F7') + 0.05) / (luminance(background) + 0.05)).toBeGreaterThan(4.5)
        expect((luminance('#D4D4D9') + 0.05) / (luminance(background) + 0.05)).toBeGreaterThan(4.5)
      }
  })

  it('hashes like the Kotlin twin (FNV-1a, 32-bit)', () => {
    expect(titleHash('')).toBe(0x811c9dc5)
    expect(titleHash('a')).toBe(0xe40c292c)
    expect(titleHash('night train')).toBe(titleHash('night train'))
  })
})

describe('titleArtScale', () => {
  it('sets short names larger than long ones', () => {
    expect(titleArtScale('Up')).toBeGreaterThan(titleArtScale('A day at the pool with mom and Grace'))
  })
})

describe('fitTitleSize', () => {
  it('keeps the starting size when the title fits', () => {
    expect(fitTitleSize('Zeytin Hasadi', 30, 180, 4)).toBe(30)
  })

  it('shrinks a long title until it fits, never below 55 %', () => {
    const title = 'Grandmother and the Lighthouse Keeper of Bozcaada'
    const size = fitTitleSize(title, 30, 180, 4)
    expect(size).toBeLessThan(30)
    expect(size).toBeGreaterThanOrEqual(30 * 0.55)
    expect(estimatedLines(title, size, 180)).toBeLessThanOrEqual(4)
    expect(fitTitleSize('x'.repeat(400), 30, 180, 4)).toBeCloseTo(30 * 0.55)
  })
})
