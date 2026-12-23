/** A card whose words are still being read: its ground, breathing, in the place it will have. */
export function CardPulse({ className = '' }: { className?: string }): React.JSX.Element {
  return <div aria-hidden="true" className={`title-card motion-safe:animate-pulse ${className}`} />
}
