import type { CSSProperties, ReactNode } from 'react'
import { CardPulse } from './CardPulse'
import { GRID_COLUMNS, type GridCell, type GridRow } from '@/lib/cardGrid'

interface CardRowsProps {
  rows: readonly GridRow[]
  /** One of the rows' cards, told how many columns it has; null while its words are still being read. */
  drawCard: (cell: GridCell) => ReactNode
}

const units = (value: number): string => `calc(var(--u) * ${value})`

const WORDS_HEIGHT = 426.67
const PEOPLE_HEIGHT = 546.67
/** The cast alone over the whole row: two lines of people. */
const CAST_HEIGHT = 293.33

/** The height a row will have, while a card of it is still being read. */
function pendingHeight(cells: GridRow): CSSProperties {
  if (cells.some(({ card }) => card === 'picks')) return { minHeight: units(PEOPLE_HEIGHT) }
  return { minHeight: units(cells.some(({ card, span }) => card === 'cast' && span === GRID_COLUMNS) ? CAST_HEIGHT : WORDS_HEIGHT) }
}

/** The rows of cards of a title's page; the cards of one row are all as high as the highest of them. */
export function CardRows({ rows, drawCard }: CardRowsProps): React.JSX.Element {
  return (
    <>
      {rows.map((cells) => {
        const drawn = cells.map((cell) => ({ cell, content: drawCard(cell) }))
        return (
          <div
            key={cells.map(({ card }) => card).join('-')}
            className="grid grid-cols-12 gap-[var(--rail-gap)]"
            style={drawn.some(({ content }) => !content) ? pendingHeight(cells) : undefined}
          >
            {drawn.map(({ cell, content }) => (
              <div key={cell.card} className="grid min-w-0" style={{ gridColumn: `span ${cell.span}` }}>
                {content ?? <CardPulse />}
              </div>
            ))}
          </div>
        )
      })}
    </>
  )
}
