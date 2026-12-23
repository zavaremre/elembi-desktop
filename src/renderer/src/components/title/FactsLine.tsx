import { DottedFacts } from './DottedFacts'

interface FactsLineProps {
  /** The score, already written out. */
  rating: string | null
  facts: readonly (string | null | undefined)[]
}

/** The line under a title's logo: the score, then what it is, with small dots between. */
export function FactsLine({ rating, facts }: FactsLineProps): React.JSX.Element | null {
  const shown = facts.filter((fact): fact is string => Boolean(fact))
  if (!rating && !shown.length) return null
  return (
    <div className="flex flex-wrap items-center gap-x-[max(8px,calc(var(--u)*13.33))] gap-y-1 text-14 font-semibold text-tx">
      {rating ? (
        <span className="flex items-center gap-1.5 tabular-nums">
          <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className="size-3.5 text-gold">
            <path d="m12 2.8 2.8 5.9 6.4.9-4.6 4.5 1.1 6.4L12 17.4l-5.7 3.1 1.1-6.4L2.8 9.6l6.4-.9z" />
          </svg>
          {rating}
        </span>
      ) : null}
      <DottedFacts facts={shown} hasLead={rating !== null} />
    </div>
  )
}
