import { describe, expect, it } from 'vitest'
import type { TmdbItem } from '@shared/types'
import { collectionPartNames, collectionRow, collectionTitle, orderCollection, seriesFilm, type WatchState } from './collectionRow'

const part = (id: number, releaseDate: string | null, year: string | null = releaseDate?.slice(0, 4) ?? null): TmdbItem => ({
  id,
  kind: 'movie',
  title: `Film ${id}`,
  overview: '',
  poster: '/p.jpg',
  backdrop: null,
  rating: 7,
  year,
  releaseDate,
  genres: []
})

/* Spider-Man (2002), 2 (2004), 3 (2007), as TMDB lists the series (not in release order). */
const spiderMan = [part(559, '2007-05-01'), part(557, '2002-05-01'), part(558, '2004-06-25')]
const all = (): boolean => true
const none = (): WatchState => 'none'
const states = (map: Record<number, WatchState>) => (item: TmdbItem): WatchState => map[item.id] ?? 'none'

describe('collectionTitle', () => {
  it('names a series "… Serisi" in Turkish whatever TMDB calls it', () => {
    expect(collectionTitle('Örümcek Adam [Seri]', 'tr')).toBe('Örümcek Adam Serisi')
    expect(collectionTitle('Oyuncak Hikayesi Koleksiyonu', 'tr')).toBe('Oyuncak Hikayesi Serisi')
    expect(collectionTitle('Spider-Man Collection', 'tr')).toBe('Spider-Man Serisi')
    expect(collectionTitle('Örümcek Adam (Yenilmezler) [Seri]', 'tr')).toBe('Örümcek Adam (Yenilmezler) Serisi')
    expect(collectionTitle('Harry Potter Serisi', 'tr')).toBe('Harry Potter Serisi')
  })

  it('keeps TMDB’s name in English', () => {
    expect(collectionTitle('Spider-Man Collection', 'en')).toBe('Spider-Man Collection')
  })
})

describe('orderCollection', () => {
  it('orders by release date, a film not out yet last, ties in TMDB’s order', () => {
    const list = [part(4, null, null), part(3, '2004-06-25'), part(1, '2002-05-01'), part(2, '2002-05-01'), part(5, null, '2003')]
    expect(orderCollection(list).map((item) => item.id)).toEqual([1, 2, 5, 3, 4])
  })
})

describe('collectionRow', () => {
  it('lists the series’ other films the provider has, in release order, without the page’s own', () => {
    const row = collectionRow(spiderMan, 558, all, none)
    expect(row.items.map((item) => item.id)).toEqual([557, 559])
    expect(row.nextId).toBeNull()
  })

  it('leaves out what the provider does not have', () => {
    const row = collectionRow(spiderMan, 557, (item) => item.id !== 558, none)
    expect(row.items.map((item) => item.id)).toEqual([559])
  })

  it('puts the next film first, marked, once the page’s film is watched (Spider-Man → Spider-Man 2)', () => {
    const row = collectionRow(spiderMan, 557, all, states({ 557: 'finished' }))
    expect(row.items.map((item) => item.id)).toEqual([558, 559])
    expect(row.nextId).toBe(558)
  })

  it('does the same when the page’s film was left half way', () => {
    expect(collectionRow(spiderMan, 557, all, states({ 557: 'started' })).nextId).toBe(558)
  })

  it('skips a next film already watched, and one the provider does not have', () => {
    expect(collectionRow(spiderMan, 557, all, states({ 557: 'finished', 558: 'finished' })).nextId).toBe(559)
    expect(collectionRow(spiderMan, 557, (item) => item.id !== 558, states({ 557: 'finished' })).nextId).toBe(559)
  })

  it('has no next film for the last of the series, a film not started, or a film outside the list', () => {
    expect(collectionRow(spiderMan, 559, all, states({ 559: 'finished' })).nextId).toBeNull()
    expect(collectionRow(spiderMan, 557, all, states({ 558: 'started' })).nextId).toBeNull()
    expect(collectionRow(spiderMan, 1, all, states({ 1: 'finished' })).items).toHaveLength(3)
  })
})

describe('collectionPartNames', () => {
  /* TMDB names the Hangover sequels on their own; the provider numbers them ("Felekten Bir Gece 2 (2011)"). */
  const hangover: TmdbItem[] = [
    { ...part(109439, '2013-05-23'), title: 'Hangover 3: Felekten Bir Gece', originalTitle: 'The Hangover Part III' },
    { ...part(45243, '2011-05-25'), title: 'Felekten Bir Gece Daha', originalTitle: 'The Hangover Part II' },
    { ...part(18785, '2009-06-02'), title: 'Felekten Bir Gece', originalTitle: 'The Hangover' }
  ]

  it('names each sequel by its number after the first film\'s names', () => {
    const names = collectionPartNames(hangover)
    expect(names.has(18785)).toBe(false)
    expect(names.get(45243)).toEqual(
      expect.arrayContaining(['Felekten Bir Gece 2', 'Felekten Bir Gece II', 'The Hangover 2', 'The Hangover Part II'])
    )
    expect(names.get(109439)).toEqual(expect.arrayContaining(['Felekten Bir Gece 3', 'The Hangover III']))
  })

  it('takes the Turkish name of the first film in another interface language', () => {
    const english = hangover.map((item) =>
      item.id === 18785 ? { ...item, title: 'The Hangover', catalogueTitle: 'Felekten Bir Gece' } : item
    )
    expect(collectionPartNames(english).get(45243)).toContain('Felekten Bir Gece 2')
  })
})

describe('seriesFilm', () => {
  it('is the first film of the series for a later one', () => {
    expect(seriesFilm(spiderMan, 559, all, none)).toEqual({ item: spiderMan[1], role: 'first' })
    expect(seriesFilm(spiderMan, 558, all, none)).toEqual({ item: spiderMan[1], role: 'first' })
  })

  it('steps over a finished film and one the provider lacks, and says it is not the first', () => {
    expect(seriesFilm(spiderMan, 559, all, states({ 557: 'finished' }))).toEqual({ item: spiderMan[2], role: 'earlier' })
    expect(seriesFilm(spiderMan, 559, (item) => item.id !== 557, none)).toEqual({ item: spiderMan[2], role: 'earlier' })
  })

  it('is the next film for the first of the series', () => {
    expect(seriesFilm(spiderMan, 557, all, none)).toEqual({ item: spiderMan[2], role: 'next' })
    expect(seriesFilm(spiderMan, 557, (item) => item.id !== 558, none)).toEqual({ item: spiderMan[0], role: 'next' })
    expect(seriesFilm(spiderMan, 557, all, states({ 558: 'finished' }))).toEqual({ item: spiderMan[0], role: 'next' })
  })

  it('looks ahead once the page’s film is started, or the ones before it are watched', () => {
    expect(seriesFilm(spiderMan, 558, all, states({ 557: 'started' }))?.role).toBe('first')
    expect(seriesFilm(spiderMan, 558, all, states({ 558: 'started' }))).toEqual({ item: spiderMan[0], role: 'next' })
    expect(seriesFilm(spiderMan, 558, all, states({ 557: 'finished' }))).toEqual({ item: spiderMan[0], role: 'next' })
  })

  it('still shows a film of the series when there is nothing left to watch', () => {
    const watched = states({ 557: 'finished', 558: 'finished', 559: 'finished' })
    expect(seriesFilm(spiderMan, 559, all, watched)).toEqual({ item: spiderMan[2], role: 'previous' })
    expect(seriesFilm(spiderMan, 557, all, watched)).toEqual({ item: spiderMan[2], role: 'next' })
  })

  it('is none for a film outside the series, and when the provider has no other', () => {
    expect(seriesFilm(spiderMan, 1, all, none)).toBeNull()
    expect(seriesFilm([], 557, all, none)).toBeNull()
    expect(seriesFilm(spiderMan, 557, () => false, none)).toBeNull()
  })
})
