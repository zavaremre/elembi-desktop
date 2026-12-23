import { Fragment } from 'react'

interface DottedFactsProps {
  facts: readonly string[]
  /** Something stands before them on the line. */
  hasLead?: boolean
}

/** Short facts on one line with small dots between them. */
export function DottedFacts({ facts, hasLead = false }: DottedFactsProps): React.JSX.Element {
  return (
    <>
      {facts.map((fact, index) => (
        <Fragment key={fact}>
          {hasLead || index > 0 ? <span aria-hidden="true" className="size-[3px] flex-none rounded-full bg-tx/55" /> : null}
          <span>{fact}</span>
        </Fragment>
      ))}
    </>
  )
}
