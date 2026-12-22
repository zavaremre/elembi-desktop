import { useState } from 'react'
import { LettersCrest } from './LettersCrest'

interface TeamCrestProps {
  name: string
  badge?: string | null
  /** The most letters it has room for where there is no crest: two in a line of text, three on its own. */
  letters: 2 | 3
  /** Its size, as width and height classes. */
  className: string
}

/** A team's crest as it is drawn, with no plate behind it; its letters on one where there is none or it would not load. */
export function TeamCrest({ name, badge, letters, className }: TeamCrestProps): React.JSX.Element {
  const [failedSrc, setFailedSrc] = useState<string | null>(null)
  if (!badge || failedSrc === badge) return <LettersCrest name={name} letters={letters} className={className} />
  return <img src={badge} alt="" loading="lazy" draggable={false} onError={() => setFailedSrc(badge)} className={`flex-none object-contain ${className}`} />
}
