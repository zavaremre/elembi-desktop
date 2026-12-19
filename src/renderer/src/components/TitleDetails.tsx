import { useT, type Key } from '@/i18n'
import { dur } from '@/lib/fmt'
import { SideSheet } from './SideSheet'
import type { TmdbDetail } from '@shared/types'

interface TitleDetailsProps {
  open: boolean
  detail: TmdbDetail
  onClose: () => void
  /** A cast or crew name opens that person's page. */
  onPerson: (person: { id: number; name: string }) => void
}

/** The crew's jobs as TMDB names them, in the order the rows list them (the phones' TitleFacts.tsx, and more). */
const JOBS: [string, Key][] = [
  ['Creator', 'detail.job.creator'],
  ['Director', 'detail.job.director'],
  ['Screenplay', 'detail.job.screenplay'],
  ['Writer', 'detail.job.writer'],
  ['Novel', 'detail.job.novel'],
  ['Story', 'detail.job.story'],
  ['Producer', 'detail.job.producer'],
  ['Original Music Composer', 'detail.job.music'],
  ['Director of Photography', 'detail.job.photography']
]

/** At most this many names in one crew row; the producers alone can run to a dozen. */
const NAMES_PER_JOB = 4

type Fact = { label: string; value: string }

/** "2014-11-05" in the interface's words; TMDB sends a bare year-month-day. */
function releaseLabel(date: string | null, locale: string): string | null {
  if (!date) return null
  const parsed = new Date(`${date}T12:00:00`)
  if (Number.isNaN(parsed.getTime())) return null
  return parsed.toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' })
}

/**
 * Everything the phones keep behind "Devamını gör" (TitleFacts.tsx and the cast under it), for the desktop's
 * "Detayları gör": who made it, when it came out, how long it runs, where it was made and in which language,
 * the companies, and the whole cast with their parts. All from the TMDB answer the page already holds; the
 * panel is never asked.
 */
export function TitleDetails({ open, detail, onClose, onPerson }: TitleDetailsProps): React.JSX.Element | null {
  const t = useT()
  const tv = detail.kind === 'tv'
  /* Read defensively: a detail kept from before these fields existed must not take the page down. */
  const people = detail.crew ?? []
  const cast = detail.fullCast ?? []
  const crew = JOBS.flatMap(([job, label]): Fact[] => {
    const names = [...new Set(people.filter((person) => person.job === job).map((person) => person.name))]
    return names.length ? [{ label: t(label), value: names.slice(0, NAMES_PER_JOB).join(', ') }] : []
  })
  const runtime = dur(tv ? detail.episodeRuntime : detail.runtime, t)
  const facts = [
    detail.originalTitle && detail.originalTitle !== detail.title ? { label: t('detail.originalName').replace(/:$/, ''), value: detail.originalTitle } : null,
    ...crew,
    { label: t(tv ? 'detail.firstAired' : 'detail.released'), value: releaseLabel(detail.releaseDate ?? null, t('locale')) ?? '' },
    { label: t(tv ? 'detail.episodeRuntime' : 'detail.runtime'), value: runtime ?? '' },
    { label: t('detail.genres'), value: detail.genres.join(', ') },
    { label: t('detail.country'), value: detail.countries.join(', ') },
    { label: t('detail.language'), value: (detail.languages ?? []).join(', ') },
    { label: t(tv ? 'detail.channel' : 'detail.studios'), value: ((tv ? detail.networks : detail.studios) ?? []).join(', ') }
  ].filter((fact): fact is Fact => fact !== null && fact.value !== '')

  return (
    <SideSheet open={open} title={t('detail.about')} note={detail.title} onClose={onClose}>
      <dl className="flex flex-col">
        {facts.map((fact, index) => (
          <div key={fact.label} className={`grid grid-cols-[minmax(110px,40%)_1fr] gap-3 py-3 ${index > 0 ? 'border-t border-white/8' : ''}`}>
            <dt className="text-[13.5px] font-medium text-tx3">{fact.label}</dt>
            <dd className="text-[13.5px] leading-snug font-semibold text-tx">{fact.value}</dd>
          </div>
        ))}
      </dl>

      {cast.length > 0 ? (
        <section aria-labelledby="title-details-cast">
          <h3 id="title-details-cast" className="flex items-baseline gap-2 text-[17px] font-bold tracking-[-0.01em]">
            {t('detail.castTitle')}
            <span className="text-[12.5px] font-medium text-tx3">{t('detail.cast', { n: cast.length })}</span>
          </h3>
          <ul className="mt-2 flex flex-col">
            {cast.map((person, index) => (
              <li key={`${person.id}-${person.character}`} className={index > 0 ? 'border-t border-white/8' : ''}>
                <button
                  type="button"
                  onClick={() => onPerson({ id: person.id, name: person.name })}
                  className="flex min-h-[44px] w-full items-baseline justify-between gap-3 rounded-[10px] py-2.5 text-left hover:text-white focus-visible:outline-2 focus-visible:outline-white"
                >
                  <span className="text-[13.5px] font-semibold">{person.name}</span>
                  {person.character ? <span className="truncate text-right text-[12.5px] font-medium text-tx3">{person.character}</span> : null}
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </SideSheet>
  )
}
