import { describe, expect, it } from 'vitest'
import type { VodItem } from '@shared/types'
import { categoryLabel, categoryTitles, isMeaningfulCategory, pickCategory } from './categoryRow'
import { copyKey, groupCopies } from './titleCopies'

const vod = (id: number, name: string, group: string, rating: number | null = 7, added = 0, kind: VodItem['kind'] = 'vod'): VodItem => ({
  id,
  kind,
  name,
  cover: null,
  rating,
  group,
  country: null,
  audio: null,
  added
})

describe('isMeaningfulCategory', () => {
  it('keeps categories that say something about their titles', () => {
    for (const name of [
      'Netflix Filmleri',
      'Disney+ Filmleri',
      'HBO Max Dizileri',
      'BluTV - Exxen Dizileri',
      'Aksiyon',
      'Korku - Gerilim',
      'Çocuk - Animasyon',
      'Belgesel',
      'Marvel Filmleri',
      'Yerli Komedi',
      'TR | Aksiyon Filmleri',
      'IMDB Top 250',
      'Harry Potter Koleksiyonu',
      'Sci-Fi'
    ]) {
      expect(isMeaningfulCategory(name), name).toBe(true)
    }
  })

  it('drops format, language, date and catch-all categories', () => {
    for (const name of [
      'Yeni Eklenenler',
      '4K UHD',
      'Türkçe Dublaj',
      'Altyazılı Filmler',
      'Yerli Filmler',
      'Yabancı Diziler (Altyazılı)',
      'TR | 2024 Filmleri',
      'Vizyondakiler',
      'Son Eklenen Filmler',
      'Dolby Vision 4K',
      'TÜM FİLMLER',
      'VOD | Movies',
      '[TR] Dublaj',
      'Top 250',
      ''
    ]) {
      expect(isMeaningfulCategory(name), name).toBe(false)
    }
  })
})

describe('categoryLabel', () => {
  it('takes a country or catalogue code off the front, and nothing else', () => {
    expect(categoryLabel('TR | Disney+ Filmleri')).toBe('Disney+ Filmleri')
    expect(categoryLabel('TR: Aksiyon')).toBe('Aksiyon')
    expect(categoryLabel('[TR] Aksiyon')).toBe('Aksiyon')
    expect(categoryLabel('EN - Action')).toBe('Action')
    expect(categoryLabel('Suç - Gerilim')).toBe('Suç - Gerilim')
    expect(categoryLabel('Sci-Fi')).toBe('Sci-Fi')
  })
})

describe('pickCategory', () => {
  it('takes the first meaningful category among the title’s copies', () => {
    expect(pickCategory(['Yeni Eklenenler', '4K UHD', 'Disney+ Filmleri'])).toBe('Disney+ Filmleri')
    expect(pickCategory(['Altyazılı Filmler', '4K UHD', 'Türkçe Dublaj'])).toBeNull()
  })
})

describe('categoryTitles', () => {
  it('lists the category’s titles of the page’s kind, best rated then newest, one card per title', () => {
    const pool = [
      vod(1, 'Coco (2017)', 'Disney+ Filmleri', 8.2),
      vod(2, 'Moana (2016)', 'Disney+ Filmleri', 7.6, 5),
      vod(3, 'Frozen (2013)', 'Disney+ Filmleri', 7.6, 9),
      vod(4, 'Coco (2017)', 'Disney+ Filmleri', 8.2),
      vod(5, 'Loki (2021)', 'Disney+ Filmleri', 9, 0, 'series'),
      vod(6, 'Dune (2021)', 'Aksiyon', 9),
      vod(7, 'Bambi (1942)', 'Disney+ Filmleri', null)
    ]
    expect(categoryTitles(pool, 'Disney+ Filmleri', 'vod').map((item) => item.id)).toEqual([1, 3, 2, 7])
  })
})

describe('copyKey', () => {
  it('joins a film’s copies and keeps a remake apart', () => {
    expect(copyKey(vod(1, 'Dune 4K (2021)', ''))).toBe(copyKey(vod(2, 'Dune (2021)', '')))
    expect(copyKey(vod(1, 'Dune (1984)', ''))).not.toBe(copyKey(vod(2, 'Dune (2021)', '')))
    expect(copyKey(vod(1, 'Dune (2021)', '', 7, 0, 'series'))).not.toBe(copyKey(vod(2, 'Dune (2021)', '')))
    expect(groupCopies([vod(1, 'Dune (2021)', 'A'), vod(2, 'Dune 4K (2021)', 'B')]).get(copyKey(vod(0, 'Dune (2021)', '')))?.map((item) => item.id)).toEqual([1, 2])
  })
})

describe('film series categories', () => {
  it('makes no row for a category holding every film series', () => {
    for (const name of [
      'SERI FILMLER (BOXSET)',
      'TR | Seri Filmler',
      'Boxset Filmler',
      'Box Set',
      'Film Serileri',
      'Film Koleksiyonları',
      'Movie Collections',
      'Saga',
      'Trilogy',
      'Üçlemeler'
    ]) {
      expect(isMeaningfulCategory(name), name).toBe(false)
    }
    expect(pickCategory(['SERI FILMLER (BOXSET)', '4K UHD'])).toBeNull()
  })

  it('still keeps a named series or brand', () => {
    expect(isMeaningfulCategory('Marvel Serisi')).toBe(true)
    expect(isMeaningfulCategory('Harry Potter Koleksiyonu')).toBe(true)
  })
})
