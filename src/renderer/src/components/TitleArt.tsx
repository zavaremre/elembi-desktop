import { useT } from '@/i18n'
import { titleArtBackground, type TitleArtKind } from '@/lib/titleArt'
import { splitTitleYear } from '@shared/title'
import { fitTitleSize, titleArtScale } from '@shared/titleArt'

interface TitleArtProps {
  /** The provider's name, cleaned here for display. */
  name: string
  kind?: TitleArtKind | null
  /** A year to print when the name carries none (TMDB's, for a card that has it apart). */
  year?: string | number | null
  /** One more word for the caption (the card's dub or subtitle badge, which would cover the title). */
  note?: string | null
  /** The card's heart sits on the top right corner: the caption keeps clear of it. */
  hasCornerButton?: boolean
  /** A thumbnail too small for the caption, with its name beside it (a search row, continue watching): the title alone. */
  compact?: boolean
}

/*
 * Sizes as shares of the card's shorter side (the width of a poster, the height of a wide still), in container
 * units (cqmin) so a card of any size lays out the same: elembi-mobile apps/native/src/components/TitleArt.tsx
 * works them out from the measured width, which gives the same proportions.
 */
const PADDING = 10
const ACCENT_LENGTH = 12
const ACCENT_THICKNESS = 1.8
const CAPTION_SCALE = 6.8
const CORNER_BUTTON = 18
const TITLE_LINES = 4
/** fitTitleSize is scale free (its wrap estimate divides width by size), so a card 100 wide gives cqmin. */
const CARD_WIDTH = 100

/**
 * A title the provider has no artwork for, set as a typographic poster: its cleaned name large at the foot
 * on a dark tone of its own (the same on every device), the kind and year small at the top, a short rule of
 * Canlı Kırmızı between. Plain elements over the card: no image, no request. Fills its parent.
 */
export function TitleArt({ name, kind, year: givenYear, note, hasCornerButton = false, compact = false }: TitleArtProps): React.JSX.Element {
  const t = useT()
  const { title, year } = splitTitleYear(name)
  const fontSize = fitTitleSize(
    title,
    CARD_WIDTH * titleArtScale(title) * (compact ? 1.25 : 1),
    CARD_WIDTH - PADDING * 2,
    TITLE_LINES
  )
  const kindLabel = kind ? t(kind === 'series' || kind === 'tv' ? 'hero.kind.tv' : 'hero.kind.movie') : null
  const caption = [kindLabel, year ?? givenYear, note].filter(Boolean).join(' · ')

  return (
    /* Compact art sits beside its name (a search row, continue watching), so it says nothing of its own. */
    <div
      role={compact ? undefined : 'img'}
      aria-label={compact ? undefined : title}
      aria-hidden={compact || undefined}
      className="pointer-events-none absolute inset-0 z-1 [container-type:size]"
    >
      <div
        className="flex h-full flex-col"
        style={{ backgroundImage: titleArtBackground(title), padding: `${PADDING}cqmin` }}
      >
        {compact || !caption ? null : (
          <span
            aria-hidden="true"
            className="line-clamp-2 leading-tight font-semibold text-on-art uppercase"
            style={{ fontSize: `${CAPTION_SCALE}cqmin`, letterSpacing: `${CAPTION_SCALE * 0.12}cqmin`, paddingRight: hasCornerButton ? `${CORNER_BUTTON}cqmin` : undefined }}
          >
            {caption}
          </span>
        )}
        <span aria-hidden="true" className="flex flex-1 flex-col justify-end">
          {compact ? null : (
            <span
              className="block rounded-full bg-live"
              style={{ width: `${ACCENT_LENGTH}cqmin`, height: `max(1px, ${ACCENT_THICKNESS}cqmin)`, marginBottom: `${PADDING * 0.8}cqmin` }}
            />
          )}
          <span
            className="font-medium break-words text-tx [overflow-wrap:anywhere] [text-wrap:balance]"
            style={{
              fontSize: `${fontSize}cqmin`,
              lineHeight: 1.14,
              letterSpacing: `${fontSize * -0.015}cqmin`,
              display: '-webkit-box',
              WebkitLineClamp: TITLE_LINES,
              WebkitBoxOrient: 'vertical',
              overflow: 'hidden'
            }}
          >
            {title}
          </span>
        </span>
      </div>
    </div>
  )
}
