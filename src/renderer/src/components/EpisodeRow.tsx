import { Art } from './Art'
import { EpisodeArt } from './EpisodeArt'
import { useT } from '@/i18n'
import type { EpisodeRowSize } from '@/lib/episodeRows'

export type ListEpisode = {
  key: string
  number: number
  /** "B1 · 24 dk" */
  code: string
  /** TMDB's name or the panel's; null when there is none, so the caption stands alone. */
  title: string | null
  /** TMDB's plot, or a line on where the viewer is; empty for none. */
  note: string
  /** TMDB's still, else the panel's (seriesArt episodeStill); null draws the typographic still. */
  still: string | null
  /** How much was watched, 0 to 1. */
  share: number
  watched: boolean
  /** Null when the provider does not carry this episode. */
  onPlay: (() => void) | null
}

interface EpisodeRowProps {
  episode: ListEpisode
  /** For the typographic still of an episode without a picture. */
  seriesTitle: string
  size: EpisodeRowSize
  /** TMDB's season is still on the way: the still's place stays a plain box, so no picture flashes before TMDB's. */
  stillPending?: boolean
}

/**
 * One episode as the phones list it (elembi-mobile apps/native/src/components/series/EpisodeRow.tsx): the 16:9 still
 * on the left with how far it was watched along its foot, then "B1 · 24 dk", its name and three lines of its plot. The
 * whole row is one button that plays the episode; pointed at or focused the still shows a play disc and the plot reads
 * brighter. No ground lights up behind the row: it would run past the page's margins (Emre, 2026-12-22).
 */
export function EpisodeRow({ episode, seriesTitle, size, stillPending = false }: EpisodeRowProps): React.JSX.Element {
  const t = useT()
  const started = episode.share > 0 && !episode.watched
  const label = [episode.code, episode.title, episode.watched ? t('episode.watched') : started ? t('season.resumeNote') : null]
    .filter(Boolean)
    .join(', ')

  return (
    <button
      type="button"
      disabled={!episode.onPlay}
      onClick={episode.onPlay ?? undefined}
      aria-label={label}
      className="group/episode flex h-full w-full items-center gap-[max(14px,calc(var(--u)*28))] rounded-[var(--radius-card)] text-left disabled:opacity-50"
      style={{ paddingBlock: size.pad }}
    >
      <span
        className="relative flex-none overflow-hidden rounded-[calc(var(--u)*16)] bg-surf shadow-[inset_0_0_0_1px_rgb(255_255_255/.08)]"
        style={{ width: size.stillWidth, height: size.stillHeight }}
      >
        <Art
          src={stillPending ? null : episode.still}
          alt=""
          shape="fill"
          flat
          fallback={stillPending ? null : <EpisodeArt seriesTitle={seriesTitle} number={episode.number} />}
        />
        {episode.onPlay ? (
          <span
            aria-hidden="true"
            className="absolute inset-0 z-3 grid place-items-center opacity-0 transition-opacity duration-150 group-hover/episode:opacity-100 group-focus-visible/episode:opacity-100"
          >
            <span className="grid h-[max(34px,calc(var(--u)*52))] w-[max(34px,calc(var(--u)*52))] place-items-center rounded-full border border-white/30 bg-[rgb(28_32_38/.92)]">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M7 4.5v15l12-7.5z" />
              </svg>
            </span>
          </span>
        ) : null}
        {started ? (
          /* Inset from the still's rounded corners, on a shade so it reads over a bright frame. */
          <span aria-hidden="true" className="absolute inset-x-0 bottom-0 z-3 flex h-[45%] items-end bg-[linear-gradient(to_top,rgb(8_9_11/.7),rgb(8_9_11/0))] p-[max(8px,calc(var(--u)*14))]">
            <span className="flex h-[max(4px,calc(var(--u)*6))] w-full overflow-hidden rounded-full bg-white/30">
              <span className="rounded-full bg-live" style={{ width: `${Math.round(Math.min(episode.share, 1) * 100)}%` }} />
            </span>
          </span>
        ) : null}
      </span>

      <span className="flex max-h-full max-w-[max(420px,calc(var(--u)*1040))] min-w-0 flex-1 flex-col overflow-hidden">
        <span className="flex min-w-0 items-center gap-[calc(var(--u)*12)] text-12 leading-[1.3] font-semibold text-white/55 tabular-nums">
          <span className="truncate">{episode.code}</span>
          {episode.watched ? (
            <span className="flex flex-none items-center gap-[calc(var(--u)*6)] text-score">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="m5 12.5 4.5 4.5L19 7.5" />
              </svg>
              {t('episode.watched')}
            </span>
          ) : null}
        </span>
        {episode.title ? (
          <span className="mt-[max(4px,calc(var(--u)*6))] truncate text-18 leading-[1.25] font-semibold">{episode.title}</span>
        ) : null}
        {episode.note ? (
          <span className="mt-[max(4px,calc(var(--u)*8))] line-clamp-3 text-14 leading-[1.4] font-medium text-white/60 transition-colors duration-150 group-enabled/episode:group-hover/episode:text-white/85 group-focus-visible/episode:text-white/85">{episode.note}</span>
        ) : null}
      </span>
    </button>
  )
}
