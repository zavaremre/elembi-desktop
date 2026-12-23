import { useT } from '@/i18n'
import { FavoriteButton } from '@/components/FavoriteButton'
import { clock } from '@/lib/fmt'
import { nowNextAt } from '@/lib/recent'
import { REPLAY_WORDS } from '@shared/replayWords'
import type { Channel, EpgEntry } from '@shared/types'

interface ProgrammeDetailsProps {
  channel: Channel
  /** The channel's guide; null while it is read, empty when the channel has none. */
  entries: EpgEntry[] | null
  now: number
  /** The year and genre of the film on now, where the provider's catalogue has it. */
  filmMeta: string | null
  isFavorite: boolean
  onToggleFavorite: () => void
  onWatch: () => void
  /** Opens the page of the film on now; left out unless the app is sure which film it is. */
  onOpenFilm: (() => void) | null
}

/** What the selected channel shows now, and what can be done with it. */
export function ProgrammeDetails(props: ProgrammeDetailsProps): React.JSX.Element {
  const { channel, entries, now, filmMeta, isFavorite, onToggleFavorite, onWatch, onOpenFilm } = props
  const t = useT()
  const { now: programme } = nowNextAt(entries ?? [], now)
  const facts = programme ? [channel.name, `${clock(programme.start)} – ${clock(programme.stop)}`, filmMeta].filter((fact) => fact !== null) : []
  /* "Arsenal - Chelsea / Tekrar" is on now, but not live. */
  const isReplay = programme !== null && REPLAY_WORDS.test(programme.title)
  const about = programme ? programme.description.trim() : entries?.length === 0 ? t('guide.none') : ''

  return (
    <section aria-label={programme?.title ?? channel.name} aria-busy={entries === null}>
      {entries === null ? (
        <>
          <span aria-hidden="true" className="live-bone h-9 w-1/2" />
          <span aria-hidden="true" className="live-bone mt-3 h-4 w-3/4" />
        </>
      ) : (
        <>
          <h2 className="live-heading line-clamp-2" title={programme?.title ?? channel.name}>
            {programme?.title ?? channel.name}
          </h2>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-14 font-semibold text-tx2">
            {isReplay ? null : (
              <span className="flex items-center gap-1.5 text-12 font-bold text-rec">
                <span aria-hidden="true" className="pulse" />
                {t('live.onAir')}
              </span>
            )}
            {facts.map((fact, index) => (
              <span key={fact} className="flex items-center gap-3 tabular-nums">
                {index > 0 || !isReplay ? <span aria-hidden="true" className="live-dot" /> : null}
                {fact}
              </span>
            ))}
          </p>
          {about ? <p className="mt-3 line-clamp-4 max-w-[68ch] text-14 leading-[22px] text-tx2">{about}</p> : null}
        </>
      )}
      <div className="mt-5 flex flex-wrap items-center gap-2.5">
        <button type="button" onClick={onWatch} aria-label={`${t('match.watch')}: ${channel.name}`} className="btn-primary">
          <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M7 4.5v15l12-7.5z" />
          </svg>
          {t('match.watch')}
        </button>
        {onOpenFilm ? (
          <button type="button" onClick={onOpenFilm} className="btn-glass">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" aria-hidden="true">
              <circle cx="12" cy="12" r="9" />
              <path d="M12 16v-4.5M12 8h.01" />
            </svg>
            {t('live.filmPage')}
          </button>
        ) : null}
        <FavoriteButton active={isFavorite} onToggle={onToggleFavorite} variant="bar" />
      </div>
    </section>
  )
}
