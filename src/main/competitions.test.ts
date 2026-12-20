import { describe, expect, it } from 'vitest'
import { isUefaClubCup } from './competitions'

describe('isUefaClubCup', () => {
  it('knows the three cups in the names guides give them', () => {
    for (const league of [
      'UEFA Şampiyonlar Ligi Grup Maçları',
      'UEFA ŞAMPİYONLAR LİGİ',
      'UEFA Conference League 2026/2027',
      'UEFA LIGA ŠAMPIONA',
      'Champions League',
      'UEFA Avrupa Konferans Ligi Grup Maçları'
    ])
      expect(isUefaClubCup(league), league).toBe(true)
  })

  it('leaves out the cups of the same names that are not UEFA men’s club football', () => {
    for (const league of [
      'AFC Champions League',
      'CAF Champions League',
      'EHF Champions League',
      'CEV Champions League',
      'THY Avrupa Ligi',
      'UEFA Youth League',
      "UEFA Women's Champions League",
      'UEFA Nations League',
      'FIP World Cup Qatar 2026',
      'Süper Lig',
      ''
    ])
      expect(isUefaClubCup(league), league).toBe(false)
  })
})
