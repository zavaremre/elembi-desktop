import { describe, expect, it } from 'vitest'
import type { EpgEntry, VodItem } from '@shared/types'
import { programmeFilm } from './programmeFilm'
import { buildProviderIndex } from './providerIndex'

const item = (id: number, name: string, kind: VodItem['kind'] = 'vod', adult = false): VodItem => ({
  id,
  kind,
  name,
  cover: null,
  rating: null,
  group: 'Paket A',
  country: null,
  audio: null,
  added: 0,
  ...(adult ? { adult } : {})
})

const index = buildProviderIndex([
  item(1, 'Uzak Kıyı - Far Shore (2019)'),
  item(2, 'Uzak Kıyı (2019) 4K'),
  item(3, 'Gece Treni (1998)'),
  item(4, 'Gece Treni (2021)'),
  item(5, 'Dalga (2008)'),
  item(6, 'Kayıp Ada (2016)'),
  item(7, 'Kayıp Ada', 'series'),
  item(8, 'Yılsız Bir Film'),
  item(9, 'Kapalı Kapı (2015)', 'vod', true)
])

const programme = (title: string, { minutes = 120, description = '' } = {}): EpgEntry => ({
  title,
  description,
  start: 0,
  stop: minutes * 60_000
})
const found = (entry: EpgEntry): number | null => programmeFilm(entry, index)?.id ?? null

describe('programmeFilm', () => {
  it('finds the one film a programme names, by either of its names', () => {
    expect(found(programme('Uzak Kıyı'))).toBe(1)
    expect(found(programme('Far Shore'))).toBe(1)
  })

  it('lets the year in the name choose between two films', () => {
    expect(found(programme('Gece Treni (2021)'))).toBe(4)
    expect(found(programme('Gece Treni (2020)'))).toBe(4)
    expect(found(programme('Gece Treni (1960)'))).toBeNull()
    expect(found(programme('Gece Treni'))).toBeNull()
  })

  it('takes a one-word name only when the description says the film’s year', () => {
    expect(found(programme('Dalga'))).toBeNull()
    expect(found(programme('Dalga', { description: '2008 yapımı gerilim filmi.' }))).toBe(5)
    expect(found(programme('Dalga', { description: '1994 yapımı.' }))).toBeNull()
  })

  it('is no film when it is short, shares a series’ name, or the catalogue does not say the year', () => {
    expect(found(programme('Uzak Kıyı', { minutes: 45 }))).toBeNull()
    expect(found(programme('Kayıp Ada'))).toBeNull()
    expect(found(programme('Yılsız Bir Film'))).toBeNull()
    expect(found(programme('Ana Haber Bülteni'))).toBeNull()
  })

  it('never finds an adult film', () => {
    expect(found(programme('Kapalı Kapı'))).toBeNull()
  })
})
