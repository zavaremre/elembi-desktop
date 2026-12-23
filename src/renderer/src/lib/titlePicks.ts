import type { RelatedCard, RelatedRowKind } from './relatedRows'

/**
 * The four titles beside the cast: the director's films or the creator's series, topped up with similar titles when
 * the provider has fewer than four of them, so that the card is the same on every page. What it takes from a row is
 * not in the rails under it again.
 */

export const PICKS = 4

interface PickableRow {
  kind: RelatedRowKind
  cards: RelatedCard[]
}

export interface TitlePicks<Row extends PickableRow> {
  /** The row they all come from; null when they come from two, and the card needs a heading true of both. */
  row: Row | null
  cards: RelatedCard[]
}

export interface PickedRows<Row extends PickableRow> {
  picks: TitlePicks<Row> | null
  /** The rows left for the rails. */
  rails: Row[]
}

/** The rows that can fill the card by themselves when the person's and the similar titles cannot. */
const STAND_INS: readonly RelatedRowKind[] = ['collection', 'franchise']

export function titlePicks<Row extends PickableRow>(rows: readonly Row[], hasCast: boolean): PickedRows<Row> {
  if (!hasCast) return { picks: null, rails: [...rows] }
  const person = rows.find((row) => row.kind === 'person')
  /* The rest of a full row is behind the card's "Tümünü gör": the person's own page. */
  if (person && person.cards.length >= PICKS) {
    return { picks: { row: person, cards: person.cards.slice(0, PICKS) }, rails: rows.filter((row) => row !== person) }
  }

  const own = person?.cards ?? []
  const similar = rows.find((row) => row.kind === 'similar')
  const missing = PICKS - own.length
  if (similar && similar.cards.length >= missing) {
    const rest = similar.cards.slice(missing)
    return {
      picks: { row: null, cards: [...own, ...similar.cards.slice(0, missing)] },
      rails: rows.flatMap((row) => {
        if (row === person) return []
        if (row !== similar) return [row]
        return rest.length ? [{ ...row, cards: rest }] : []
      })
    }
  }

  const standIn = STAND_INS.map((kind) => rows.find((row) => row.kind === kind)).find((row) => row && row.cards.length >= PICKS)
  if (!standIn) return { picks: null, rails: [...rows] }
  const rest = standIn.cards.slice(PICKS)
  return {
    picks: { row: standIn, cards: standIn.cards.slice(0, PICKS) },
    rails: rows.flatMap((row) => (row !== standIn ? [row] : rest.length ? [{ ...row, cards: rest }] : []))
  }
}
