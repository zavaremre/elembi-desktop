/** The connection's sign: a tick on green, or a mark on the warning colour. The words beside it say the same. */
export function ConnectionTick({ isOk }: { isOk: boolean }): React.JSX.Element {
  return (
    <span
      aria-hidden="true"
      className={`grid h-6 w-6 flex-none place-items-center rounded-full ${isOk ? 'bg-score text-ink' : 'bg-warn text-on-warn'}`}
    >
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
        <path d={isOk ? 'm5 12.5 4.5 4.5L19 7.5' : 'M12 7v6M12 17h.01'} />
      </svg>
    </span>
  )
}
