import { Fragment } from 'react'
import { useT } from '@/i18n'
import type { FeedCredit } from '@shared/types'

interface SportCreditsProps {
  credits: readonly FeedCredit[]
}

/** The quiet last line of the Sport page: the sources its listings ask to be named with. Without one, no line. */
export function SportCredits({ credits }: SportCreditsProps): React.JSX.Element | null {
  const t = useT()
  if (credits.length === 0) return null
  return (
    <p className="px-[var(--pad)] pb-6 text-12 text-tx2">
      {t('sport.source')}{' '}
      {credits.map((credit, index) => (
        <Fragment key={credit.name}>
          {index > 0 ? ', ' : null}
          <a
            href={credit.url}
            target="_blank"
            rel="noreferrer"
            className="inline-block py-1.5 underline underline-offset-2 transition-colors duration-150 hover:text-tx"
          >
            {credit.name}
          </a>
        </Fragment>
      ))}
    </p>
  )
}
