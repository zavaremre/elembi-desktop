import { describe, expect, it } from 'vitest'
import { GRID_COLUMNS, cardRows, type RowCard } from './cardGrid'

const ALL: RowCard[] = ['plot', 'credits', 'cast', 'picks']
/* "plot8 credits4 | cast5 picks7" */
const said = (...cards: RowCard[]): string =>
  cardRows(new Set(cards))
    .map((row) => row.map(({ card, span }) => `${card}${span}`).join(' '))
    .join(' | ')

const everySet = Array.from({ length: 2 ** ALL.length }, (_, bits) => ALL.filter((_card, at) => bits & (1 << at)))

describe('cardRows', () => {
  it('stands the plot beside the credits and the cast beside the other titles', () => {
    expect(said(...ALL)).toBe('plot8 credits4 | cast5 picks7')
  })

  it('moves nothing else when a card is missing', () => {
    expect(said('plot', 'cast', 'picks')).toBe('plot12 | cast5 picks7')
    expect(said('credits', 'cast', 'picks')).toBe('credits12 | cast5 picks7')
    expect(said('plot', 'credits', 'cast')).toBe('plot8 credits4 | cast12')
    expect(said('plot', 'credits')).toBe('plot8 credits4')
  })

  it('has no cards for a title TMDB does not know', () => {
    expect(cardRows(new Set())).toEqual([])
  })

  it('never leaves a hole, repeats a card or loses one, whatever a title has', () => {
    for (const cards of everySet) {
      const rows = cardRows(new Set(cards))
      const placed = rows.flat().map((cell) => cell.card)
      const of = cards.join()
      expect(new Set(placed).size, of).toBe(placed.length)
      expect([...placed].sort(), of).toEqual(cards.filter((card) => card !== 'picks' || cards.includes('cast')).sort())
      for (const row of rows) expect(row.reduce((sum, cell) => sum + cell.span, 0), of).toBe(GRID_COLUMNS)
    }
  })
})
