import type { ReactNode } from 'react'

interface SeriesLayoutProps {
  /** The picture. */
  stage: ReactNode
  /** The seasons and episodes beside it. */
  panel: ReactNode
  /** Under them: where a series the provider lacks can be watched. */
  notice?: ReactNode
  /** The plot, the cast and the "Künye". */
  about: ReactNode
  /** The rails. */
  children?: ReactNode
}

/** A series' page (board "Dizi 3 · Vitrin"). */
export function SeriesLayout({ stage, panel, notice, about, children }: SeriesLayoutProps): React.JSX.Element {
  return (
    <main className="pb-[calc(var(--u)*96)]">
      <div className="px-[var(--pad)]">
        <div className="title-vitrin">
          {stage}
          {panel}
        </div>
        {notice ? <div className="mt-[var(--rail-gap)]">{notice}</div> : null}
        {about}
      </div>
      <div className="pt-[var(--section-gap)]">{children}</div>
    </main>
  )
}
