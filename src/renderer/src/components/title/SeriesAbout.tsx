import { useState } from 'react'
import { useT } from '@/i18n'
import { CastCircles } from './CastCircles'
import { CastSheet } from './CastSheet'
import { CreditsList } from './CreditsList'
import type { CreditRow } from '@/lib/titleFacts'
import type { CastMember } from '@shared/types'

interface SeriesAboutProps {
  plot: string
  cast: readonly CastMember[]
  credits: readonly CreditRow[]
  onPerson: (person: { id: number; name: string }) => void
}

/** Under a series' picture: its plot and cast at the left, its "Künye" at the right. What there is none of leaves no gap. */
export function SeriesAbout({ plot, cast, credits, onPerson }: SeriesAboutProps): React.JSX.Element | null {
  const t = useT()
  const [isCastOpen, setCastOpen] = useState(false)
  const hasWords = Boolean(plot) || cast.length > 0
  if (!hasWords && !credits.length) return null

  return (
    <div className={hasWords && credits.length ? 'title-about' : 'title-about is-single'}>
      {hasWords ? (
        <div className="flex min-w-0 flex-col gap-[calc(var(--u)*53.33)]">
          {plot ? (
            <section>
              <h2 className="text-18 leading-6 font-bold">{t('title.plot')}</h2>
              <p className="title-plot mt-[calc(var(--u)*16)] max-w-[calc(var(--u)*960)]">{plot}</p>
            </section>
          ) : null}
          {cast.length ? <CastCircles cast={cast} onPerson={onPerson} onSeeAll={() => setCastOpen(true)} /> : null}
        </div>
      ) : null}
      {credits.length ? (
        <section className="title-about-credits">
          <h2 className="text-18 leading-6 font-bold">{t('detail.about')}</h2>
          <CreditsList rows={credits} isRoomy />
        </section>
      ) : null}
      <CastSheet open={isCastOpen} cast={cast} onClose={() => setCastOpen(false)} onPerson={onPerson} />
    </div>
  )
}
