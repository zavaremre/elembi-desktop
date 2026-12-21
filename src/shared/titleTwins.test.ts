import { describe, expect, it } from 'vitest'

/* The same cases as elembi-mobile packages/core titleTwins.test.ts. */
import {
  catalogueLanguage,
  entriesLanguage,
  titleTwins,
  type TwinEntry
} from './titleTwins'

const entry = (name: string, group: string, cover: string | null = null, coverUses = 1): TwinEntry => ({
  name,
  group,
  cover,
  coverUses
})

describe('catalogueLanguage', () => {
  it('reads a language word or a country label', () => {
    expect(catalogueLanguage('SPIELFILME DEUTSCH')).toBe('de-DE')
    expect(catalogueLanguage('DE | KINO')).toBe('de-DE')
    expect(catalogueLanguage('[FR] Films')).toBe('fr-FR')
    expect(catalogueLanguage('Fransız Filmleri')).toBe('fr-FR')
  })

  it('says nothing for a category without one', () => {
    expect(catalogueLanguage('Adventure-Music-Sport')).toBeNull()
    expect(catalogueLanguage('4K UHD')).toBeNull()
    expect(catalogueLanguage('CINE DE TERROR')).toBeNull()
  })
})

describe('entriesLanguage', () => {
  it("takes a category's language first, then a name's own mark", () => {
    expect(entriesLanguage([entry('Film (2020)', 'Action'), entry('Film (2020)', 'SPIELFILME DEUTSCH')])).toBe(
      'de-DE'
    )
    expect(entriesLanguage([entry('(de) Tidewalker (2018)', 'Action')])).toBe('de-DE')
    expect(entriesLanguage([entry('(500) Days of Summer (2009)', 'Drama')])).toBeNull()
  })
})

describe('titleTwins', () => {
  it('finds the same film under another name in another category', () => {
    const own = [entry('Glasmond (2022) DE', 'SPIELFILME DEUTSCH')]
    expect(titleTwins(own, [entry('Glasmond (2022)', 'Family-Music-Sport')])).toEqual(['Glasmond (2022)'])
    expect(
      titleTwins(
        [entry('Kara Turna (Black Crane) (2018)', 'SPIELFILME DEUTSCH')],
        [entry('Black Crane (2018)', 'Action')]
      )
    ).toEqual(['Black Crane (2018)'])
    expect(titleTwins([entry('Harbour - 2021', 'SPIELFILME DEUTSCH')], [entry('Harbour (2021)', 'Drama')])).toEqual([
      'Harbour (2021)'
    ])
  })

  it('finds a twin by a cover few entries share, when the years agree', () => {
    const own = [entry('Das Ruderboot meiner Tante (2022)', 'SPIELFILME DEUTSCH', 'http://x/kayik.jpg', 2)]
    const pool = [
      entry('Halamın Kayığı (2022)', 'Yerli Filmler', 'http://x/kayik.jpg', 2),
      entry('Başka Film (2019)', 'Yerli Filmler', 'http://x/kayik.jpg', 2)
    ]
    expect(titleTwins(own, pool)).toEqual(['Halamın Kayığı (2022)'])
  })

  it("leaves a provider's placeholder cover, another year, and a bare one-word name alone", () => {
    expect(
      titleTwins(
        [entry('Ferryman (2024)', 'Sci Fi', 'http://x/none.jpg', 30)],
        [
          entry('Snowdrift (2023)', 'Animasyon', 'http://x/none.jpg', 30),
          entry('Orchard (2024)', 'Animasyon', 'http://x/none.jpg', 30)
        ]
      )
    ).toEqual([])
    expect(titleTwins([entry('Dune (2021)', 'A')], [entry('Dune (1984)', 'B')])).toEqual([])
    expect(titleTwins([entry('Harbour', 'A')], [entry('Harbour (2021)', 'B')])).toEqual([])
  })

  it('names each twin once, never one of the own names, at most the limit', () => {
    const own = [entry('Uzak Bir Liman 2 (A Distant Harbour Part II)', 'SPIELFILME DEUTSCH')]
    const pool = [
      entry('Uzak Bir Liman 2 (2021)', '4K UHD'),
      entry('Uzak Bir Liman 2 (2021)', 'Thriller'),
      entry('uzak bir liman 2 (a distant harbour part ii)', 'Thriller'),
      entry('A Distant Harbour Part II (2021)', 'Thriller')
    ]
    expect(titleTwins(own, pool)).toEqual(['Uzak Bir Liman 2 (2021)', 'A Distant Harbour Part II (2021)'])
    expect(titleTwins(own, pool, 1)).toEqual(['Uzak Bir Liman 2 (2021)'])
  })
})
