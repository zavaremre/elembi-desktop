import { describe, expect, it } from 'vitest'
import { makeT } from '@shared/i18n'
import { filmCredits, genreText, leftText, moneyText, runtimeText, seriesCredits, yearsText } from './titleFacts'
import type { CrewMember, TmdbDetail } from '@shared/types'

const tr = makeT('tr')
const en = makeT('en')

const detail = (over: Partial<TmdbDetail>): TmdbDetail =>
  ({ id: 1, kind: 'movie', title: 'Film', year: '2024', status: 'Released', directors: [], crew: [], creators: [], networks: [], languages: [], ...over }) as TmdbDetail
const crew = (name: string, job: string, id = 1): CrewMember => ({ id, name, job })
const valuesOf = (rows: { id: string; value: string }[]): Record<string, string> => Object.fromEntries(rows.map((row) => [row.id, row.value]))

describe('runtimeText', () => {
  it('writes hours and minutes, and leaves out the part that is zero', () => {
    expect(runtimeText(165, tr)).toBe('2 sa 45 dk')
    expect(runtimeText(120, tr)).toBe('2 sa')
    expect(runtimeText(49, tr)).toBe('49 dk')
    expect(runtimeText(165, en)).toBe('2h 45m')
  })

  it('says nothing for a length TMDB does not have', () => {
    expect(runtimeText(0, tr)).toBeNull()
    expect(runtimeText(null, tr)).toBeNull()
  })
})

describe('leftText', () => {
  it('counts down in the same words as the length', () => {
    expect(leftText(5400, 10_620, tr)).toBe('1 sa 27 dk kaldı')
    expect(leftText(0, 7190, tr)).toBe('2 sa kaldı')
    expect(leftText(1200, 2880, en)).toBe('28 min left')
  })

  it('never says that nothing is left of what is not finished', () => {
    expect(leftText(2870, 2880, tr)).toBe('1 dk kaldı')
  })
})

describe('moneyText', () => {
  it('names the size of the figure in the interface language', () => {
    expect(moneyText(714_844_358, tr)).toBe('714,8 milyon $')
    expect(moneyText(190_000_000, tr)).toBe('190 milyon $')
    expect(moneyText(2_923_706_026, en)).toBe('$2.9 billion')
    expect(moneyText(60_000, tr)).toBe('60 bin $')
  })

  it('goes up a unit rather than say a thousand of the one below', () => {
    expect(moneyText(999_960_000, tr)).toBe('1 milyar $')
    expect(moneyText(999_900_000, tr)).toBe('999,9 milyon $')
  })

  it('shows neither an unknown sum nor the few dollars typed in for one', () => {
    expect(moneyText(0, tr)).toBeNull()
    expect(moneyText(null, tr)).toBeNull()
    expect(moneyText(12, tr)).toBeNull()
  })
})

describe('yearsText', () => {
  it('gives an ended series both years, once when they are the same', () => {
    expect(yearsText({ year: '2008', lastAirDate: '2013-09-29', status: 'Ended' }, tr)).toBe('2008 – 2013')
    expect(yearsText({ year: '2019', lastAirDate: '2019-06-03', status: 'Ended' }, tr)).toBe('2019')
  })

  it('leaves a running series open and never says when it stopped', () => {
    expect(yearsText({ year: '1989', lastAirDate: '2026-05-01', status: 'Returning Series' }, tr)).toBe('1989 –')
    expect(yearsText({ year: '2025', lastAirDate: null, status: 'In Production' }, tr)).toBe('2025')
    expect(yearsText({ year: null, lastAirDate: null, status: 'Ended' }, tr)).toBeNull()
  })
})

describe('genreText', () => {
  it('names three at most', () => {
    expect(genreText(['Dram', 'Suç', 'Gerilim', 'Gizem'])).toBe('Dram, Suç, Gerilim')
    expect(genreText([])).toBeNull()
  })
})

describe('filmCredits', () => {
  it('lists the rows in the order of the board', () => {
    const rows = filmCredits(
      detail({
        directors: [crew('Denis Villeneuve', 'Director')],
        crew: [crew('Jon Spaihts', 'Screenplay', 2), crew('Hans Zimmer', 'Original Music Composer', 3)],
        originalLanguage: 'en',
        budget: 190_000_000,
        revenue: 714_844_358
      }),
      tr
    )
    expect(rows.map((row) => [row.label, row.value])).toEqual([
      ['Yönetmen', 'Denis Villeneuve'],
      ['Senaryo', 'Jon Spaihts'],
      ['Müzik', 'Hans Zimmer'],
      ['Dil', 'İngilizce'],
      ['Bütçe', '190 milyon $'],
      ['Hasılat', '714,8 milyon $']
    ])
  })

  it('names two people on a line and keeps the rest for its hover text', () => {
    const [row] = filmCredits(detail({ directors: [crew('A', 'Director', 1), crew('B', 'Director', 2), crew('C', 'Director', 3)] }), tr)
    expect(row).toMatchObject({ value: 'A, B', full: 'A, B, C' })
  })

  it('takes the writers only where nobody is credited with the screenplay', () => {
    expect(valuesOf(filmCredits(detail({ crew: [crew('W', 'Writer'), crew('S', 'Screenplay', 2)] }), tr)).script).toBe('S')
    expect(valuesOf(filmCredits(detail({ crew: [crew('W', 'Writer')] }), tr)).script).toBe('W')
  })

  it('leaves out every row without a value, and reads an answer without the newer fields', () => {
    expect(filmCredits(detail({ budget: 0, revenue: null }), tr)).toEqual([])
    const old = { ...detail({}), crew: undefined, languages: undefined, budget: undefined } as unknown as TmdbDetail
    expect(filmCredits(old, tr)).toEqual([])
  })

  it('uses the spoken language where the code says nothing', () => {
    expect(valuesOf(filmCredits(detail({ originalLanguage: 'xx', languages: ['Klingon'] }), tr)).language).toBe('Klingon')
  })
})

describe('seriesCredits', () => {
  const provided = { seasons: 2, episodes: 20 }

  it('lists the rows in the order of the board, with the whole series\' episodes', () => {
    const rows = seriesCredits(
      detail({
        kind: 'tv',
        year: '2008',
        lastAirDate: '2013-09-29',
        status: 'Ended',
        creators: [{ id: 1, name: 'Vince Gilligan' }],
        seasons: 5,
        episodeCount: 62,
        networks: ['AMC'],
        originalLanguage: 'en'
      }),
      provided,
      tr
    )
    expect(rows.map((row) => [row.label, row.value])).toEqual([
      ['Yaratıcı', 'Vince Gilligan'],
      ['Yayın', '2008 – 2013'],
      ['Durum', 'Bitti'],
      ['Bölümler', '5 sezon, 62 bölüm'],
      ['Kanal', 'AMC'],
      ['Dil', 'İngilizce']
    ])
  })

  it('counts what the provider has when TMDB gives no numbers', () => {
    expect(valuesOf(seriesCredits(detail({ kind: 'tv' }), provided, tr)).episodes).toBe('2 sezon, 20 bölüm')
  })

  it('has no rows for a series TMDB does not know: the facts under the name say the count', () => {
    expect(seriesCredits(null, provided, tr)).toEqual([])
  })

  it('says nothing for a state it has no word for', () => {
    expect(valuesOf(seriesCredits(detail({ kind: 'tv', status: 'Pilot' }), provided, tr)).status).toBeUndefined()
  })
})
