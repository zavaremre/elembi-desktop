import { describe, expect, it } from 'vitest'
import { overviewFallback } from './overview'

const row = (lang: string, region: string, overview: string) => ({ iso_639_1: lang, iso_3166_1: region, data: { overview } })

describe('overviewFallback', () => {
  it('keeps the plot in the interface language', () => {
    expect(overviewFallback('Dev bir tavşan.', [row('en', 'US', 'A giant rabbit.')])).toBe('Dev bir tavşan.')
  })

  it('takes US English, then any English, when the language has none', () => {
    const rows = [row('de', 'DE', 'Ein Hase.'), row('en', 'GB', 'A rabbit, GB.'), row('en', 'US', 'A giant rabbit.')]
    expect(overviewFallback('', rows)).toBe('A giant rabbit.')
    expect(overviewFallback('  ', rows.slice(0, 2))).toBe('A rabbit, GB.')
  })

  it("then the title's own language, then any, skipping empty ones", () => {
    const rows = [row('en', 'US', ''), row('de', 'DE', 'Ein Hase.'), row('nl', 'NL', 'Een konijn.')]
    expect(overviewFallback(null, rows, 'nl')).toBe('Een konijn.')
    expect(overviewFallback(null, rows)).toBe('Ein Hase.')
  })

  it('gives an empty plot when nobody wrote one', () => {
    expect(overviewFallback('', undefined)).toBe('')
    expect(overviewFallback(undefined, [row('en', 'US', '')])).toBe('')
  })
})
