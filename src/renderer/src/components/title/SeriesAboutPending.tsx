const LINES = [96, 100, 62]
const FACES = ['a', 'b', 'c', 'd', 'e', 'f', 'g']
const FACES_WHEN_NARROW = 5
const CREDITS = ['a', 'b', 'c', 'd', 'e', 'f']

const PULSE = 'block rounded-full bg-white/8 motion-safe:animate-pulse'

/** The plot, the cast and the "Künye" of a series while TMDB is asked. */
export function SeriesAboutPending(): React.JSX.Element {
  return (
    <div aria-hidden="true" className="title-about">
      <div className="@container min-w-0">
        <span className={`${PULSE} h-[18px] w-24`} />
        <div className="mt-[calc(var(--u)*24)] flex max-w-[calc(var(--u)*960)] flex-col gap-3.5">
          {LINES.map((width) => (
            <span key={width} className={`${PULSE} h-4`} style={{ width: `${width}%` }} />
          ))}
        </div>
        <span className={`${PULSE} mt-[calc(var(--u)*60)] h-[18px] w-24`} />
        <div className="mt-[calc(var(--u)*28)] flex justify-between">
          {FACES.map((face, place) => (
            <span
              key={face}
              className={`${PULSE} size-[calc(var(--u)*133.33)] flex-none ${place < FACES_WHEN_NARROW ? '' : '@max-[740px]:hidden'}`}
            />
          ))}
        </div>
      </div>
      <div className="min-w-0">
        <span className={`${PULSE} h-[18px] w-20`} />
        <div className="mt-[calc(var(--u)*32)] flex flex-col gap-[calc(var(--u)*42)]">
          {CREDITS.map((row) => (
            <span key={row} className={`${PULSE} h-3.5 w-full`} />
          ))}
        </div>
      </div>
    </div>
  )
}
