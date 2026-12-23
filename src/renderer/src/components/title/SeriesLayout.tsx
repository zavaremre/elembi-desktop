import type { ReactNode } from 'react'

interface SeriesLayoutProps {
  /** The picture. */
  stage: ReactNode
  /** The seasons and episodes beside it. */
  panel: ReactNode
  /** Under them: where a series the provider lacks can be watched. */
  notice?: ReactNode
  /** The cards and the rails (TitleCards). */
  children: ReactNode
}

/** A series' page: the first row of the board "Dizi 3 · Vitrin", then cards as on a film's page. */
export function SeriesLayout({ stage, panel, notice, children }: SeriesLayoutProps): React.JSX.Element {
  return (
    <main className="pb-[calc(var(--u)*96)]">
      <div className="flex flex-col gap-[var(--rail-gap)] px-[var(--pad)]">
        <div className="title-vitrin">
          {stage}
          {panel}
        </div>
        {notice}
      </div>
      {children}
    </main>
  )
}
