import { wordmarkHeight, type Wordmark } from '@/lib/wordmark'

interface BrowseTitleProps {
  title: string
  /** A streaming service's own logo, drawn in place of the title and read out as it. */
  mark: Pick<Wordmark, 'src' | 'ratio'> | null
  /** How many titles the page holds, written out ("44 içerik"); null while it loads. */
  count: string | null
}

/*
 * The logo in place of the 40-unit title: 56 for a square-ish mark as on the TV (TvBrowseHeader), wider marks
 * sized down to the same weight, so it sits inside the title's own 60-unit line. Its floor follows the title's
 * 26 px floor (.page-title) in the same proportion.
 */
const MARK_HEIGHT = 56
const MARK_FLOOR = 36

/**
 * A browsing page's top (the TV's TitleBrowserPage.kt): the title at 40 with the count beside it. A streaming
 * service's page wears the service's own logo instead, the one its card on Home shows, with the count on the
 * logo's foot; the heading still reads the service's name.
 */
export function BrowseTitle({ title, mark, count }: BrowseTitleProps): React.JSX.Element {
  if (!mark) {
    return (
      <div className="flex items-end gap-[calc(var(--u)*16)] px-[var(--pad)]">
        <h1 className="page-title">{title}</h1>
        {count === null ? null : (
          <span className="mb-[calc(var(--u)*6)] text-[max(13px,calc(var(--u)*18))] font-medium text-white/55 tabular-nums">{count}</span>
        )}
      </div>
    )
  }

  const height = `max(${Math.round(wordmarkHeight(mark.ratio, MARK_FLOOR))}px, calc(var(--u) * ${Math.round(wordmarkHeight(mark.ratio, MARK_HEIGHT))}))`

  return (
    /* On the baseline: a heading holding only a picture lines up by the picture's foot. */
    <div className="flex items-baseline gap-[calc(var(--u)*16)] px-[var(--pad)]">
      <h1 className="flex-none">
        <img src={mark.src} alt={title} draggable={false} className="block w-auto object-contain" style={{ height }} />
      </h1>
      {count === null ? null : (
        <span className="text-[max(13px,calc(var(--u)*18))] font-medium text-white/55 tabular-nums">{count}</span>
      )}
    </div>
  )
}
