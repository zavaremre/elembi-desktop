import { describe, expect, it } from 'vitest'
import type { VodItem } from '@shared/types'
import { searchCatalogue, searchableNames } from './catalogueSearch'

const entry = (id: number, name: string): VodItem => ({
  id,
  kind: 'vod',
  name,
  cover: null,
  rating: null,
  group: 'Filmler',
  country: null,
  audio: null,
  added: 0
})

const NAMES = searchableNames([
  entry(1, 'Karakomik Filmler: Emanet'),
  entry(2, 'Komik Bir Aşk Hikayesi'),
  entry(3, 'Aile Arasında'),
  entry(4, 'Komiser Rex'),
  entry(5, 'İçerde')
])

const ids = (query: string): number[] => searchCatalogue(NAMES, query).map((item) => item.id)

describe('searchCatalogue', () => {
  it('lists names with a word starting with the text before names holding it inside a word', () => {
    expect(ids('komik')).toEqual([2, 1])
  })

  it('matches only word starts for one or two letters', () => {
    expect(ids('ko')).toEqual([2, 4])
  })

  it('folds case, accents and the Turkish dotted I', () => {
    expect(ids('icerde')).toEqual([5])
    expect(ids('ARASINDA')).toEqual([3])
  })

  it('finds nothing for an empty text', () => {
    expect(ids('  ')).toEqual([])
  })
})
