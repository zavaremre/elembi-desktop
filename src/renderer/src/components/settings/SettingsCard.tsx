import { useId } from 'react'
import type { ReactNode } from 'react'

interface SettingsCardProps {
  /** The heading over the card; the first card of a page has none. */
  title?: string
  children: ReactNode
}

/** A group of rows that belong together. */
export function SettingsCard({ title, children }: SettingsCardProps): React.JSX.Element {
  const titleId = useId()
  if (!title) return <div className="settings-card">{children}</div>
  return (
    <section aria-labelledby={titleId}>
      <h2 id={titleId} className="mt-9 mb-3 text-18 leading-6 font-[650] tracking-[-0.02em]">
        {title}
      </h2>
      <div className="settings-card">{children}</div>
    </section>
  )
}
