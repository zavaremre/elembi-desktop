import { describe, expect, it } from 'vitest'
import type { RelatedCard, RelatedRowKind } from './relatedRows'
import { titlePicks } from './titlePicks'

interface Row {
  kind: RelatedRowKind
  cards: RelatedCard[]
}

let made = 0
const row = (kind: RelatedRowKind, count: number): Row => ({
  kind,
  cards: Array.from({ length: count }, (): RelatedCard => {
    made += 1
    const item = { id: made, kind: 'movie', title: `Örnek ${made}`, overview: '', poster: null, backdrop: null, year: null, rating: 0, genres: [] } as const
    return { source: 'tmdb', item: { ...item, genres: [] }, next: false }
  })
})
/* "similar8 collection3" */
const said = (rows: readonly Row[]): string => rows.map(({ kind, cards }) => `${kind}${cards.length}`).join(' ')

describe('titlePicks', () => {
  it('shows four of the person’s titles; the rest are on the person’s page, not in a rail', () => {
    const person = row('person', 9)
    const { picks, rails } = titlePicks([row('collection', 3), person, row('similar', 12)], true)
    expect(picks).toEqual({ row: person, cards: person.cards.slice(0, 4) })
    expect(said(rails)).toBe('collection3 similar12')
  })

  it('tops up a person with fewer, and takes those titles out of the similar rail', () => {
    const person = row('person', 1)
    const similar = row('similar', 12)
    const { picks, rails } = titlePicks([person, similar], true)
    expect(picks).toEqual({ row: null, cards: [...person.cards, ...similar.cards.slice(0, 3)] })
    expect(said(rails)).toBe('similar9')
    expect(rails[0].cards[0]).toBe(similar.cards[3])
  })

  it('has similar titles alone where the person made nothing else', () => {
    const { picks, rails } = titlePicks([row('similar', 4)], true)
    expect(picks?.cards).toHaveLength(4)
    expect(rails).toEqual([])
  })

  it('takes the film series or the studio when those are too few', () => {
    expect(titlePicks([row('collection', 6), row('person', 1), row('similar', 2)], true).picks?.row?.kind).toBe('collection')
    expect(said(titlePicks([row('collection', 6), row('person', 1), row('similar', 2)], true).rails)).toBe('collection2 person1 similar2')
    expect(titlePicks([row('franchise', 5)], true).picks?.row?.kind).toBe('franchise')
  })

  it('leaves every row to the rails without a cast, or with too few titles for a card', () => {
    const rows = [row('person', 9), row('similar', 12)]
    expect(titlePicks(rows, false)).toEqual({ picks: null, rails: rows })
    expect(titlePicks([row('similar', 3)], true).picks).toBeNull()
  })

  it('never shows a title twice or loses one but the person’s own', () => {
    for (const person of [0, 1, 2, 3, 4, 9]) {
      for (const similar of [0, 1, 2, 3, 4, 12]) {
        for (const collection of [0, 2, 5]) {
          const rows = [row('collection', collection), row('person', person), row('similar', similar)].filter((one) => one.cards.length > 0)
          const { picks, rails } = titlePicks(rows, true)
          const shown = [...(picks?.cards ?? []), ...rails.flatMap((one) => one.cards)]
          expect(new Set(shown).size).toBe(shown.length)
          const hidden = picks?.row?.kind === 'person' ? person - 4 : 0
          expect(shown).toHaveLength(collection + person + similar - hidden)
        }
      }
    }
  })
})
