import { useT, useLocale } from '@/i18n'
import { BlurredGround } from '@/components/BlurredGround'
import { PersonBiography } from '@/components/PersonBiography'
import { PersonPhotos } from '@/components/PersonPhotos'
import { PosterCard } from '@/components/PosterCard'
import { NoticeCard } from '@/components/NoticeCard'
import { Row } from '@/components/Row'
import { usePerson } from '@/hooks/usePerson'
import { poster } from '@/lib/img'
import { formatPersonDate, personAge } from '@/lib/person'
import type { TmdbItem } from '@shared/types'

/* Dark from the left, over the portraits' side too, so the dates and the biography keep their contrast. */
const SHADE = 'linear-gradient(to right, rgb(8 9 11 / .8), rgb(8 9 11 / .7))'

interface PersonPageProps {
  /** The name comes with the link, so the heading shows before TMDB answers. */
  person: { id: number; name: string }
  isPlayable: (item: TmdbItem) => boolean
  onOpenTmdb: (item: TmdbItem) => void
}

/**
 * Someone from a cast list or a search, as on the phone: their portraits, when
 * and where they were born (and died) with their age, their biography, then the
 * films and series they played in that the provider carries.
 */
export function PersonPage({ person, isPlayable, onOpenTmdb }: PersonPageProps): React.JSX.Element {
  const t = useT()
  const locale = useLocale()
  const state = usePerson(person.id)
  const data = state.data
  const films = (data?.films ?? []).filter(isPlayable)
  const series = (data?.series ?? []).filter(isPlayable)

  const age = data ? personAge(data.birthday, data.deathday) : null
  const ageLabel = age === null ? null : t('person.age', { n: age })
  const born = data ? formatPersonDate(data.birthday, locale) : null
  const died = data ? formatPersonDate(data.deathday, locale) : null
  /* The age goes with the last date: their age now, or the age they died at. */
  const lines = [
    born ? { label: t('person.born'), value: [born, died ? null : ageLabel, data?.placeOfBirth].filter(Boolean).join(' · ') } : null,
    died ? { label: t('person.died'), value: [died, ageLabel].filter(Boolean).join(' · ') } : null
  ].filter((line) => line !== null)

  const rail = (title: string, items: TmdbItem[]): React.JSX.Element | null =>
    items.length > 0 ? (
      <Row title={title} note={t('detail.inProvider', { n: items.length })}>
        {items.map((item) => (
          <PosterCard
            key={`${item.kind}-${item.id}`}
            title={item.title}
            image={poster(item.poster)}
            kind={item.kind}
            rating={item.rating}
            meta={item.year}
            onOpen={() => onOpenTmdb(item)}
          />
        ))}
      </Row>
    ) : null

  return (
    <main className="relative pb-24">
      {/* The person's head as a card in the portrait's colours, as a title's is (TitleStage). */}
      <section className="relative mx-[var(--pad)] rounded-[var(--radius-hero)] bg-surf">
        <BlurredGround src={data?.photos[0] ? poster(data.photos[0], 'w185') : null} shade={SHADE} />
        <div className="relative flex flex-col gap-8 p-[max(26px,calc(var(--u)*48))] md:flex-row md:items-start">
          <PersonPhotos key={person.id} name={data?.name || person.name} photos={data?.photos ?? []} loading={state.loading} />

          <div className="min-w-0 flex-1 md:pt-4">
            <h1 className="text-[48px] leading-[1.05] font-extrabold text-balance">{data?.name || person.name}</h1>
            {lines.length > 0 ? (
              <dl className="mt-4 grid gap-1.5 text-14 tabular-nums">
                {lines.map((line) => (
                  <div key={line.label} className="flex gap-2">
                    <dt className="font-bold text-tx">{line.label}</dt>
                    <dd className="text-white/70">{line.value}</dd>
                  </div>
                ))}
              </dl>
            ) : null}
            {data?.biography ? <PersonBiography key={person.id} text={data.biography} /> : null}

            {state.error ? (
              <div className="mt-8">
                <NoticeCard
                  layout="stacked"
                  icon="alert"
                  title={t('person.errorTitle')}
                  message={t('person.errorBody')}
                  actions={[{ label: t('common.retry'), onClick: state.retry }]}
                />
              </div>
            ) : null}
          </div>
        </div>
      </section>

      <div className="shell relative mt-12">
        {state.loading ? (
          <>
            <Row title={t('nav.movies')} loading>
              {null}
            </Row>
            <Row title={t('nav.series')} loading>
              {null}
            </Row>
          </>
        ) : null}
        {rail(t('nav.movies'), films)}
        {rail(t('nav.series'), series)}
        {data && films.length === 0 && series.length === 0 ? (
          <p className="px-[var(--pad)] text-14 text-tx3">{t('person.none')}</p>
        ) : null}
      </div>
    </main>
  )
}
