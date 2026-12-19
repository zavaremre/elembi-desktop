import { describe, expect, it } from 'vitest'

import { isAdultCategory, isAdultChannelName, isAdultFlag } from './adultContent'

describe('isAdultCategory', () => {
  it.each([
    'Erotik',
    'EROTİK FİLMLER',
    '[TR] Erotik (vod)',
    'XXX',
    'XXX | ADULT',
    'Adult',
    'FOR ADULTS',
    'For Adults Only',
    '+18',
    '18+',
    'TR | +18 Filmler',
    '[18+] Movies',
    '(18+) Yetişkin',
    'YETİŞKİN',
    'Yetişkinler İçin',
    'Porn',
    'PORNO HD',
    'DE: Erotisch',
    'FR: Films pour adultes',
    'IT | EROTICO'
  ])('reads %s as adult', (name) => {
    expect(isAdultCategory(name)).toBe(true)
  })

  it.each([
    'Adultes',
    'FR: Enfants & Adultes',
    'Adult Swim',
    'Yetişkin Animasyon',
    'ADULT ANIMATION',
    'Çocuk',
    'U18 Premier League',
    'Sinema 2018+',
    'Top 180+',
    'Dizi 18+1',
    'Ulusal',
    'NETFLIX DİZİLERİ',
    'Sport 4K',
    'Gerilim',
    'Exxen'
  ])('leaves %s alone', (name) => {
    expect(isAdultCategory(name)).toBe(false)
  })
})

describe('isAdultChannelName', () => {
  it.each([
    'Playboy TV',
    'BLUE HUSTLER HD',
    'Brazzers TV Europe',
    'Dorcel TV HD',
    'Private TV',
    'XXX 1',
    'Redlight HD',
    '18+ Kanal'
  ])('reads %s as adult', (name) => {
    expect(isAdultChannelName(name)).toBe(true)
  })

  it.each([
    'TRT 1',
    'Show TV',
    'beIN SPORTS 1 HD',
    'Private Practice',
    'Vivid Sport',
    'Playhouse Disney',
    'Sky Sport U18'
  ])('leaves %s alone', (name) => {
    expect(isAdultChannelName(name)).toBe(false)
  })
})

describe('isAdultFlag', () => {
  it('reads the panel field', () => {
    expect(isAdultFlag('1')).toBe(true)
    expect(isAdultFlag(1)).toBe(true)
    expect(isAdultFlag(true)).toBe(true)
    expect(isAdultFlag('0')).toBe(false)
    expect(isAdultFlag(0)).toBe(false)
    expect(isAdultFlag(undefined)).toBe(false)
    expect(isAdultFlag(null)).toBe(false)
  })
})
