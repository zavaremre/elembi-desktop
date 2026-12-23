import type { ReactNode } from 'react'

interface StatusPillProps {
  /** `later`: not out yet; `plain`: not at the provider, or still being looked up. */
  tone: 'later' | 'plain'
  children: ReactNode
}

/** Stands where Play would, for a title that cannot be played: why not. */
export function StatusPill({ tone, children }: StatusPillProps): React.JSX.Element {
  return (
    <span
      role="status"
      className={`flex min-h-[max(38px,calc(var(--u)*60))] items-center rounded-full px-[calc(var(--u)*28)] text-14 font-semibold ${
        tone === 'later' ? 'bg-gold/14 text-gold' : 'bg-white/12 text-tx'
      }`}
    >
      {children}
    </span>
  )
}
