import type { CSSProperties, ReactNode } from 'react'
import { CardPulse } from './CardPulse'
import { GRID_COLUMNS } from '@/lib/cardGrid'
import { isPicture, type SideCard } from '@/lib/filmGrid'

interface FilmLayoutProps {
  /** The cards beside the backdrop, top to bottom (lib/filmGrid.ts). */
  side: readonly SideCard[]
  stage: ReactNode
  /** One of the side cards; null while it is still being read. */
  drawSide: (card: SideCard) => ReactNode
  /** Under the picture's row: where a film the provider lacks can be watched. */
  notice?: ReactNode
  /** The cards and the rails (TitleCards). */
  children?: ReactNode
}

const units = (value: number): string => `calc(var(--u) * ${value})`

const STAGE_HEIGHT = 746.67
/** --rail-gap, in units. */
const GAP = 26.67
/** The least a picture beside the backdrop is drawn with; it takes what the card under it leaves. */
const PICTURE_HEIGHT = 314.67
/** The same with a second picture and the copies in the column: three copies are all seen under them. */
const SMALL_PICTURE_HEIGHT = 188
/** The gallery or the director under a picture: the same on every film, so the pages line up. */
const FIXED_CARD_HEIGHT = STAGE_HEIGHT - PICTURE_HEIGHT - GAP
const SIDE_SPAN = 4

function sideStyle(card: SideCard, side: readonly SideCard[]): CSSProperties {
  const pictures = side.filter(isPicture).length
  const pictureHeight = side.length > 2 ? SMALL_PICTURE_HEIGHT : PICTURE_HEIGHT
  if (isPicture(card)) return { flex: `1 1 ${units(pictureHeight)}`, minHeight: units(pictureHeight) }
  if (card !== 'versions') return { flex: '0 0 auto', height: units(FIXED_CARD_HEIGHT) }
  /* The copies stand at their own height under a picture, and a longer list scrolls inside its card; alone they fill the column. */
  return { flex: pictures ? '0 1 auto' : '1 1 auto', minHeight: 0, maxHeight: units(STAGE_HEIGHT - pictures * (pictureHeight + GAP)) }
}

/** A film's page: the picture and its side column, then the cards and the rails every title has. */
export function FilmLayout({ side, stage, drawSide, notice, children }: FilmLayoutProps): React.JSX.Element {
  const hasSide = side.length > 0

  return (
    <main className="pb-[calc(var(--u)*96)]">
      <div className="flex flex-col gap-[var(--rail-gap)] px-[var(--pad)]">
        <div className="grid grid-cols-12 gap-[var(--rail-gap)]" style={{ minHeight: units(STAGE_HEIGHT) }}>
          <div className="grid" style={{ gridColumn: `span ${hasSide ? GRID_COLUMNS - SIDE_SPAN : GRID_COLUMNS}` }}>
            {stage}
          </div>
          {hasSide ? (
            <div className="flex min-w-0 flex-col gap-[var(--rail-gap)]" style={{ gridColumn: `span ${SIDE_SPAN}` }}>
              {side.map((card) => (
                <div key={card} className="grid min-w-0 grid-rows-[minmax(0,1fr)]" style={sideStyle(card, side)}>
                  {drawSide(card) ?? <CardPulse />}
                </div>
              ))}
            </div>
          ) : null}
        </div>
        {notice}
      </div>
      {children}
    </main>
  )
}
