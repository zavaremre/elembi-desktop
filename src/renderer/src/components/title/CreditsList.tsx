import type { CreditRow } from '@/lib/titleFacts'

/** "Künye": who made the title and what it cost, a line each; in a wide card the lines stand in two or three columns. */
export function CreditsList({ rows }: { rows: readonly CreditRow[] }): React.JSX.Element {
  return (
    <dl className="mt-[calc(var(--u)*10.67)] text-14 title-credits">
      {rows.map((row) => (
        <div key={row.id}>
          <dt>{row.label}</dt>
          <dd title={row.full}>{row.value}</dd>
        </div>
      ))}
    </dl>
  )
}
