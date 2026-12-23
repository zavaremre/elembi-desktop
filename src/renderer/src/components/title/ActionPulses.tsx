/** The round buttons' places while the title they are about is still being read. */
export function ActionPulses({ count }: { count: number }): React.JSX.Element {
  return (
    <>
      {Array.from({ length: count }, (_, index) => (
        <span
          key={`action-${index}`}
          aria-hidden="true"
          className="size-[max(38px,calc(var(--u)*60))] flex-none rounded-full bg-white/8 motion-safe:animate-pulse"
        />
      ))}
    </>
  )
}
