import { describe, expect, it } from 'vitest'
import { isClubName, isUncoveredFootball, looksLikeShow } from './unmarkedBroadcast'

const titled = (home: string, away: string, league = 'Spor', description: string | null = null): Parameters<typeof looksLikeShow>[0] => ({
  home,
  away,
  league,
  description
})

describe('what an unmarked broadcast is', () => {
  it('knows a club by its own name', () => {
    for (const name of ['Akçaovaspor', 'Yeşilova FK', 'Akbelen Belediyesi', 'Taşlıhan Bld']) expect(isClubName(name), name).toBe(true)
    for (const name of ['Akçaova', 'Spor', 'Vera Lindqvist', 'FK']) expect(isClubName(name), name).toBe(false)
  })

  it('knows a programme by its sides, its league or its short description', () => {
    expect(looksLikeShow(titled('Vera Lindqvist', 'From Stage to Track'))).toBe(true)
    expect(looksLikeShow(titled('Akçaova', 'Basın Toplantısı'))).toBe(true)
    expect(looksLikeShow(titled('İkon', 'Vera Lindqvist', 'Spor Programı'))).toBe(true)
    expect(looksLikeShow(titled('İkon', 'Vera Lindqvist', 'Spor', 'Spor Programı'))).toBe(true)
    expect(looksLikeShow(titled('Akçaova', 'Taşlıhan'))).toBe(false)
    expect(looksLikeShow(titled('Akçaova', 'Taşlıhan', 'Konferans Ligi'))).toBe(false)
  })

  it('takes no word of a match’s own long description for a programme', () => {
    expect(looksLikeShow(titled('Akçaova', 'Taşlıhan', 'Spor', 'İki takım, geçen haftanın özel gecesinden sonra bu kez deplasmanda buluşuyor.'))).toBe(false)
  })

  it('knows the football no day’s list holds in full', () => {
    expect(isUncoveredFootball('Hazırlık Maçı', null)).toBe(true)
    expect(isUncoveredFootball(null, 'Club Friendlies')).toBe(true)
    expect(isUncoveredFootball('Süper Lig', undefined)).toBe(false)
  })
})
