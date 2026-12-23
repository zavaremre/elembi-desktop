import { useT } from '@/i18n'

/** Widths of the names' bars, so the list reads as names rather than as a pattern. */
const NAME_WIDTHS = [58, 72, 44, 64, 52, 76, 48, 60]

/** The episodes' rows while the provider's list is read. */
export function EpisodesPending(): React.JSX.Element {
  const t = useT()
  return (
    /* The padding stands where the list's scroll bar will. */
    <div className="title-episodes overflow-hidden pr-3 [scrollbar-gutter:auto]">
      <span className="sr-only" role="status">
        {t('season.loading')}
      </span>
      {NAME_WIDTHS.map((width) => (
        <div key={width} aria-hidden="true" className="title-episode has-still">
          <span className="title-episode-number size-3 rounded-full bg-white/8 motion-safe:animate-pulse" />
          <span className="title-episode-still still bg-white/8 motion-safe:animate-pulse" />
          <span className="title-episode-name h-3 rounded-full bg-white/8 motion-safe:animate-pulse" style={{ width: `${width}%` }} />
          <span className="title-episode-side h-3 w-9 rounded-full bg-white/8 motion-safe:animate-pulse" />
        </div>
      ))}
    </div>
  )
}
