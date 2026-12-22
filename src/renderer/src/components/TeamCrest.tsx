import { useState } from 'react'

interface TeamCrestProps {
  name: string
  badge?: string | null
  /** Its size, as width and height classes. */
  className: string
}

const initials = (name: string): string =>
  name
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0] ?? '')
    .join('')
    .toLocaleUpperCase('tr')

/** A team's crest as it is drawn, with no plate behind it; its initials in a round where there is none or it would not load. */
export function TeamCrest({ name, badge, className }: TeamCrestProps): React.JSX.Element {
  const [failedSrc, setFailedSrc] = useState<string | null>(null)
  if (badge && failedSrc !== badge) {
    return <img src={badge} alt="" loading="lazy" draggable={false} onError={() => setFailedSrc(badge)} className={`flex-none object-contain ${className}`} />
  }
  return (
    <span
      aria-hidden="true"
      className={`@container grid flex-none place-items-center rounded-full bg-white/10 font-semibold text-white/70 ${className}`}
    >
      <span className="text-[max(9px,34cqw)] leading-none">{initials(name)}</span>
    </span>
  )
}
