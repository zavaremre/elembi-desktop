interface ResumeMeterProps {
  /** 0 to 1. */
  share: number
  timeLeft: string | null
}

/** How far into the film the viewer is, beside the button that carries it on. */
export function ResumeMeter({ share, timeLeft }: ResumeMeterProps): React.JSX.Element {
  return (
    <span className="ml-[calc(var(--u)*10)] flex items-center gap-[calc(var(--u)*16)]">
      <span aria-hidden="true" className="block h-[3px] w-[calc(var(--u)*160)] overflow-hidden rounded-full bg-white/22">
        <i className="block h-full rounded-full bg-white" style={{ width: `${Math.round(share * 100)}%` }} />
      </span>
      {timeLeft ? <span className="text-14 font-medium text-tx2">{timeLeft}</span> : null}
    </span>
  )
}
