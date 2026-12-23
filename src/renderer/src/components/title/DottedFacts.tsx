import type { ReactNode } from 'react'

interface DottedFactsProps {
  facts: readonly string[]
  /** What stands before them on the line: the score. */
  lead?: ReactNode
  className?: string
}

/**
 * Short facts with small dots between them. Each one brings the dot at its left and a dot that opens a line is cut off
 * (`.dotted-facts`), so facts that need a second line never leave one hanging at the end of the first.
 */
export function DottedFacts({ facts, lead, className = '' }: DottedFactsProps): React.JSX.Element {
  return (
    <span className={`dotted-facts ${className}`}>
      <span className="dotted-facts-row">
        {lead ? <span className="dotted-fact">{lead}</span> : null}
        {facts.map((fact) => (
          <span key={fact} className="dotted-fact">
            <span>{fact}</span>
          </span>
        ))}
      </span>
    </span>
  )
}
