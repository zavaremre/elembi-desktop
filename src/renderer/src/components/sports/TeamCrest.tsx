import { useState } from 'react'

const initials = (name: string): string =>
  name
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0] ?? '')
    .join('')
    .toLocaleUpperCase('tr')

/** A side's crest in its round well, or its initials when there is none or it fails to load. */
export function TeamCrest({ name, badge }: { name: string; badge?: string | null }): React.JSX.Element {
  const [failed, setFailed] = useState(false)
  return (
    <span className="grid h-[max(24px,calc(var(--u)*34))] w-[max(24px,calc(var(--u)*34))] flex-none place-items-center overflow-hidden rounded-full bg-white/10 text-[10px] font-bold text-white/70">
      {badge && !failed ? (
        <img src={badge} alt="" loading="lazy" onError={() => setFailed(true)} className="h-full w-full object-contain" />
      ) : (
        <span aria-hidden="true">{initials(name)}</span>
      )}
    </span>
  )
}
