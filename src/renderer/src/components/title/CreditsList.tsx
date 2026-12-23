import type { CreditRow } from '@/lib/titleFacts'

interface CreditsListProps {
  rows: readonly CreditRow[]
  /** The series page's, which stands on the page itself rather than in a card. */
  isRoomy?: boolean
}

/** "Künye": who made the title and what it cost, a line each. */
export function CreditsList({ rows, isRoomy = false }: CreditsListProps): React.JSX.Element {
  return (
    <dl className={`mt-[calc(var(--u)*10.67)] text-14 ${isRoomy ? 'is-roomy' : ''} title-credits`}>
      {rows.map((row) => (
        <div key={row.id}>
          <dt>{row.label}</dt>
          <dd title={row.full}>{row.value}</dd>
        </div>
      ))}
    </dl>
  )
}
