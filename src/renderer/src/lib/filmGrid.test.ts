import { describe, expect, it } from 'vitest'
import { GRID_COLUMNS, castRowsBeside, filmGrid, gridHas, type FilmCard, type FilmGrid } from './filmGrid'

const ALL: FilmCard[] = ['trailer', 'versions', 'plot', 'credits', 'series', 'cast', 'director']
const grid = (...cards: FilmCard[]): FilmGrid => filmGrid(new Set(cards))
const without = (...cards: FilmCard[]): FilmGrid => grid(...ALL.filter((card) => !cards.includes(card)))
/* "plot5 credits4 series3 | cast5 director7" */
const said = ({ rows }: FilmGrid): string => rows.map((row) => row.map(({ card, span }) => `${card}${span}`).join(' ')).join(' | ')

/** Every set of cards a film can have. */
const everySet = Array.from({ length: 2 ** ALL.length }, (_, bits) => ALL.filter((_card, at) => bits & (1 << at)))

describe('filmGrid', () => {
  it('is the board when a film has everything', () => {
    expect(grid(...ALL).side).toEqual(['trailer', 'versions'])
    expect(said(grid(...ALL))).toBe('plot5 credits4 series3 | cast5 director7')
  })

  it('widens the plot when the film is of no series', () => {
    expect(said(without('series'))).toBe('plot8 credits4 | cast5 director7')
  })

  it('fills the side column when the provider has one copy', () => {
    expect(without('versions').side).toEqual(['trailer', 'series'])
    expect(said(without('versions'))).toBe('plot8 credits4 | cast5 director7')
    expect(without('versions', 'series').side).toEqual(['trailer', 'credits'])
    expect(said(without('versions', 'series'))).toBe('plot5 cast7')
  })

  it('fills the side column when there is no trailer, the picture over the list', () => {
    expect(without('trailer').side).toEqual(['series', 'versions'])
    expect(without('trailer', 'series').side).toEqual(['versions', 'credits'])
  })

  it('gives the backdrop the whole row when nothing stands beside it', () => {
    expect(without('trailer', 'versions').side).toEqual([])
    expect(said(without('trailer', 'versions', 'series'))).toBe('plot8 credits4 | cast5 director7')
  })

  it('gives the cast the whole row without the director’s films, and leaves those to a rail without a cast', () => {
    expect(said(without('director'))).toBe('plot5 credits4 series3 | cast12')
    expect(said(without('cast'))).toBe('plot5 credits4 series3')
    expect(gridHas(without('cast'), 'director')).toBe(false)
  })

  it('has nothing but the backdrop for a film TMDB does not know', () => {
    expect(grid()).toEqual({ side: [], rows: [] })
    expect(grid('versions')).toEqual({ side: ['versions'], rows: [] })
  })

  it('never leaves a hole, repeats a card or loses one, whatever a film has', () => {
    for (const cards of everySet) {
      const drawn = grid(...cards)
      const placed = [...drawn.side, ...drawn.rows.flat().map((cell) => cell.card)]
      expect(new Set(placed).size, cards.join()).toBe(placed.length)
      expect(placed.every((card) => cards.includes(card)), cards.join()).toBe(true)
      for (const card of cards) if (card !== 'director') expect(placed, cards.join()).toContain(card)
      for (const row of drawn.rows) expect(row.reduce((sum, cell) => sum + cell.span, 0), cards.join()).toBe(GRID_COLUMNS)
    }
  })
})

describe('castRowsBeside', () => {
  it('stands as high as the plot, from two rows of people to four', () => {
    expect(castRowsBeside('')).toBe(2)
    expect(castRowsBeside('a'.repeat(110))).toBe(2)
    expect(castRowsBeside('a'.repeat(400))).toBe(3)
    expect(castRowsBeside('a'.repeat(560))).toBe(4)
    expect(castRowsBeside('a'.repeat(2000))).toBe(4)
  })
})
