import { useId, type ReactNode } from 'react'

interface TitleCardProps {
  title: string
  /** At the right of the heading: "Tümünü gör". */
  action?: ReactNode
  className?: string
  children: ReactNode
}

/** One card of a title's page: its ground, its heading, and what it holds. */
export function TitleCard({ title, action, className = '', children }: TitleCardProps): React.JSX.Element {
  const heading = useId()
  return (
    <section aria-labelledby={heading} className={`title-card ${className}`}>
      {/* The heading's own height, so that it stands level with the card beside it whether it has a link or not. */}
      <div className="flex h-6 flex-none items-center justify-between gap-[calc(var(--u)*24)]">
        <h2 id={heading} className="truncate text-18 leading-6 font-bold">
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  )
}
