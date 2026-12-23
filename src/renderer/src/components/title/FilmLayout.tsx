import type { CSSProperties, ReactNode } from 'react'
import { CardPulse } from './CardPulse'
import { GRID_COLUMNS, type FilmCard, type FilmCell, type FilmGrid } from '@/lib/filmGrid'

interface FilmLayoutProps {
  grid: FilmGrid
  stage: ReactNode
  /** One of the grid's cards, told how many columns it has; null while its words are still being read. */
  drawCard: (cell: FilmCell) => ReactNode
  /** Under the picture's row: where a film the provider lacks can be watched. */
  notice?: ReactNode
  /** The rails under the cards. */
  children?: ReactNode
}

const units = (value: number): string => `calc(var(--u) * ${value})`

const STAGE_HEIGHT = 746.67
/** The least a picture beside the backdrop is drawn with; it takes what the card under it leaves. */
const PICTURE_HEIGHT = 314.67
/** What is left of the row beside such a picture: a longer list of versions scrolls inside its card. */
const LIST_HEIGHT = 405.33
const WORDS_HEIGHT = 426.67
const PEOPLE_HEIGHT = 546.67
const SIDE_SPAN = 4

const isPicture = (card: FilmCard): boolean => card === 'trailer' || card === 'series'

function sideStyle(card: FilmCard, side: readonly FilmCard[]): CSSProperties {
  if (isPicture(card)) return { flex: `1 1 ${units(PICTURE_HEIGHT)}`, minHeight: units(PICTURE_HEIGHT) }
  const isLast = card === side[side.length - 1]
  /* Words stand at their own height beside a picture; without one the last card fills the column. */
  const flex = !side.some(isPicture) && isLast ? '1 1 auto' : '0 1 auto'
  if (card !== 'versions') return { flex }
  return { flex, minHeight: 0, maxHeight: units(side.length > 1 ? LIST_HEIGHT : STAGE_HEIGHT) }
}

/** A film's page (board "Film 5 · Bento"): the picture and its side column, two rows of cards, then the rails. */
export function FilmLayout({ grid, stage, drawCard, notice, children }: FilmLayoutProps): React.JSX.Element {
  const hasSide = grid.side.length > 0

  const rowStyle = (cells: readonly FilmCell[], isPending: boolean): CSSProperties => {
    const isPeople = cells.every(({ card }) => card === 'cast' || card === 'director')
    if (isPending) return { minHeight: units(isPeople ? PEOPLE_HEIGHT : WORDS_HEIGHT) }
    /* A picture has no height of its own. */
    return cells.some(({ card }) => isPicture(card)) ? { minHeight: units(WORDS_HEIGHT) } : {}
  }

  return (
    <main className="pb-[calc(var(--u)*96)]">
      <div className="flex flex-col gap-[var(--rail-gap)] px-[var(--pad)]">
        <div className="grid grid-cols-12 gap-[var(--rail-gap)]" style={{ minHeight: units(STAGE_HEIGHT) }}>
          <div className="grid" style={{ gridColumn: `span ${hasSide ? GRID_COLUMNS - SIDE_SPAN : GRID_COLUMNS}` }}>
            {stage}
          </div>
          {hasSide ? (
            <div className="flex min-w-0 flex-col gap-[var(--rail-gap)]" style={{ gridColumn: `span ${SIDE_SPAN}` }}>
              {grid.side.map((card) => (
                <div key={card} className="grid min-w-0 grid-rows-[minmax(0,1fr)]" style={sideStyle(card, grid.side)}>
                  {drawCard({ card, span: SIDE_SPAN }) ?? <CardPulse />}
                </div>
              ))}
            </div>
          ) : null}
        </div>

        {notice}

        {grid.rows.map((cells) => {
          const drawn = cells.map((cell) => ({ cell, content: drawCard(cell) }))
          return (
            <div
              key={cells.map(({ card }) => card).join('-')}
              className="grid grid-cols-12 gap-[var(--rail-gap)]"
              style={rowStyle(cells, drawn.some(({ content }) => !content))}
            >
              {drawn.map(({ cell, content }) => (
                <div key={cell.card} className="grid min-w-0" style={{ gridColumn: `span ${cell.span}` }}>
                  {content ?? <CardPulse />}
                </div>
              ))}
            </div>
          )
        })}
      </div>
      <div className="pt-[var(--section-gap)]">{children}</div>
    </main>
  )
}
