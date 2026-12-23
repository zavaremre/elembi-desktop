import { useId, type ReactNode } from 'react'
import { SeeAllLink } from '@/components/SeeAllLink'

interface SportSectionProps {
  title: string
  /** How many games it has, in words. */
  note?: string
  /** The live dot before the title. */
  isLive?: boolean
  /** Set where the rest opens under the heading. */
  isExpanded?: boolean
  onSeeAll?: () => void
  headingRef?: React.Ref<HTMLHeadingElement>
  children: ReactNode
}

/** A part of the Sport page: its title, how many games it has and the way to the rest, over its cards. */
export function SportSection({ title, note, isLive = false, isExpanded, onSeeAll, headingRef, children }: SportSectionProps): React.JSX.Element {
  const id = useId()
  return (
    <section aria-labelledby={id} className="scroll-mt-24 pb-[var(--section-gap)]">
      <div className="mb-[18px] flex min-h-8 items-center gap-6 px-[var(--pad)]">
        <div className="flex min-w-0 flex-1 items-baseline gap-3">
          {/* Focusable by script: "Tümü" beside the large card brings the keyboard here with the page. */}
          <h2 id={id} ref={headingRef} tabIndex={-1} className="section-title min-w-0 truncate outline-none">
            {isLive ? <span aria-hidden="true" className="mr-2.5 inline-block size-2 -translate-y-px rounded-full bg-live" /> : null}
            {title}
          </h2>
          {note ? <span className="section-meta flex-none">{note}</span> : null}
        </div>
        {onSeeAll ? <SeeAllLink title={title} isExpanded={isExpanded} onClick={onSeeAll} /> : null}
      </div>
      {children}
    </section>
  )
}
