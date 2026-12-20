import { titleArtBackground } from '@/lib/titleArt'
import { titleWithoutYear } from '@shared/title'

interface EpisodeArtProps {
  /** The series' name (the provider's or TMDB's): its tone and the caption. */
  seriesTitle: string
  number: number
}

/*
 * Sizes as shares of the still's height, in container units (cqh), so the 200 px still of a small window and the
 * 320 px one of a wide window read the same.
 */
const PADDING_CQH = 10
const CAPTION_CQH = 10
const NUMBER_CQH = 34
const ACCENT_LENGTH_CQH = 12
const ACCENT_THICKNESS_CQH = 1.8

/**
 * An episode with no still at TMDB or the panel, set as type rather than left an empty grey box: the series' tone (the
 * colour of its typographic poster, TitleArt), its name small at the top, the short Canlı Kırmızı rule, and the episode's
 * number large at the foot (the row beside it reads "B12" and the name). Plain elements, no image and no request.
 */
export function EpisodeArt({ seriesTitle, number }: EpisodeArtProps): React.JSX.Element {
  const title = titleWithoutYear(seriesTitle)

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-1 [container-type:size]">
      <div className="flex h-full flex-col" style={{ backgroundImage: titleArtBackground(title), padding: `${PADDING_CQH}cqh` }}>
        <span className="truncate leading-tight font-semibold text-on-art uppercase" style={{ fontSize: `${CAPTION_CQH}cqh`, letterSpacing: `${CAPTION_CQH * 0.12}cqh` }}>
          {title}
        </span>
        <span className="flex flex-1 flex-col justify-end">
          <span
            className="block rounded-full bg-live"
            style={{ width: `${ACCENT_LENGTH_CQH}cqh`, height: `max(1px, ${ACCENT_THICKNESS_CQH}cqh)`, marginBottom: `${PADDING_CQH * 0.7}cqh` }}
          />
          <span className="truncate leading-none font-medium text-tx tabular-nums" style={{ fontSize: `${NUMBER_CQH}cqh`, letterSpacing: `${NUMBER_CQH * -0.02}cqh` }}>
            {number}
          </span>
        </span>
      </div>
    </div>
  )
}
