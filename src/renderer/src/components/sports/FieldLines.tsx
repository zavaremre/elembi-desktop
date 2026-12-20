import type { Sport } from '@shared/types'

/*
 * The playing area of a card's sport as line art (P2 · Saha çizgileri, Emre 2026-12-20): drawn in CSS at 12 % of the
 * plate colour, no pictures and no team colours. Measures are the design's px of a 150 px field, times --sk (the
 * card's unit, MatchBoard); a line's width stays 1.5 px. The outline is the box everything is drawn in and clips it,
 * as a court's arcs end at its lines.
 */

const LINE = 'absolute border-[1.5px] border-plate/12'
/** One measure of the design in the card's unit. */
const sk = (px: number): string => `calc(var(--sk) * ${px})`

/** A line across the field from top to bottom at [left] (a share of its width). */
function Across({ at }: { at: string }): React.JSX.Element {
  return <span className="absolute inset-y-0 border-l-[1.5px] border-plate/12" style={{ left: at }} />
}

/** A circle of [size] round [left]/[top] (shares of the field). */
function Circle({ size, left = '50%', top = '50%' }: { size: number; left?: string; top?: string }): React.JSX.Element {
  return <span className={`${LINE} rounded-full`} style={{ width: sk(size), height: sk(size), left, top, translate: '-50% -50%' }} />
}

/** Football: halfway line, centre circle and the two penalty boxes. */
function Pitch(): React.JSX.Element {
  return (
    <>
      <Across at="50%" />
      <Circle size={54} />
      <span className={`${LINE} left-0 border-l-0`} style={{ top: sk(30), bottom: sk(30), width: sk(26) }} />
      <span className={`${LINE} right-0 border-r-0`} style={{ top: sk(30), bottom: sk(30), width: sk(26) }} />
    </>
  )
}

/** Basketball: halfway line, centre circle and the two three-point arcs. */
function Court(): React.JSX.Element {
  return (
    <>
      <Across at="50%" />
      <Circle size={40} />
      <span className={`${LINE} rounded-full`} style={{ top: sk(8), bottom: sk(8), left: sk(-54), width: sk(110) }} />
      <span className={`${LINE} rounded-full`} style={{ top: sk(8), bottom: sk(8), right: sk(-54), width: sk(110) }} />
    </>
  )
}

/** Volleyball: the net and the two attack lines, a third of each half from it. */
function VolleyCourt(): React.JSX.Element {
  return (
    <>
      <span className="absolute inset-y-0 left-1/2 border-l-[2.5px] border-plate/12" style={{ translate: '-50% 0' }} />
      <Across at="33.333%" />
      <Across at="66.667%" />
    </>
  )
}

/** Handball: halfway line, the two goal areas and their dashed free-throw lines. */
function HandballCourt(): React.JSX.Element {
  return (
    <>
      <Across at="50%" />
      <span className={`${LINE} rounded-full`} style={{ top: sk(20), bottom: sk(20), left: sk(-44), width: sk(88) }} />
      <span className={`${LINE} rounded-full`} style={{ top: sk(20), bottom: sk(20), right: sk(-44), width: sk(88) }} />
      <span className={`${LINE} rounded-full border-dashed`} style={{ top: sk(4), bottom: sk(4), left: sk(-62), width: sk(124) }} />
      <span className={`${LINE} rounded-full border-dashed`} style={{ top: sk(4), bottom: sk(4), right: sk(-62), width: sk(124) }} />
    </>
  )
}

/** Ice hockey: centre line, blue lines, goal lines, the centre circle and the four end-zone circles. */
function Rink(): React.JSX.Element {
  return (
    <>
      <Across at="50%" />
      <Across at="34%" />
      <Across at="66%" />
      <Across at="7%" />
      <Across at="93%" />
      <Circle size={36} />
      {['18%', '82%'].map((left) => ['30%', '70%'].map((top) => <Circle key={`${left}${top}`} size={22} left={left} top={top} />))}
    </>
  )
}

/** Tennis: the net, the singles sidelines, the service lines and the centre service line between them. */
function TennisCourt(): React.JSX.Element {
  return (
    <>
      <span className="absolute inset-y-0 left-1/2 border-l-[2.5px] border-plate/12" style={{ translate: '-50% 0' }} />
      <span className="absolute inset-x-0 top-[12%] border-t-[1.5px] border-plate/12" />
      <span className="absolute inset-x-0 bottom-[12%] border-b-[1.5px] border-plate/12" />
      <span className="absolute inset-y-[12%] left-[23%] border-l-[1.5px] border-plate/12" />
      <span className="absolute inset-y-[12%] right-[23%] border-r-[1.5px] border-plate/12" />
      <span className="absolute inset-x-[23%] top-1/2 border-t-[1.5px] border-plate/12" />
    </>
  )
}

/** American football: the two end zones, midfield and a line every twenty yards. */
function Gridiron(): React.JSX.Element {
  return (
    <>
      {['9%', '25.4%', '41.8%', '50%', '58.2%', '74.6%', '91%'].map((at) => (
        <Across key={at} at={at} />
      ))}
    </>
  )
}

const DRAWINGS: Partial<Record<Sport, () => React.JSX.Element>> = {
  football: Pitch,
  basketball: Court,
  volleyball: VolleyCourt,
  handball: HandballCourt,
  hockey: Rink,
  tennis: TennisCourt,
  americanFootball: Gridiron
}

/** The card's field: the sport's lines inside their outline; a sport with no drawing of its own gets the outline alone. */
export function FieldLines({ sport }: { sport: Sport }): React.JSX.Element {
  const Drawing = DRAWINGS[sport]
  return (
    <span
      aria-hidden="true"
      className={`absolute overflow-hidden border-[1.5px] border-plate/12 ${sport === 'hockey' ? 'rounded-[calc(var(--sk)*30)]' : 'rounded-[calc(var(--sk)*4)]'}`}
      style={{ inset: sk(14) }}
    >
      {Drawing ? <Drawing /> : null}
    </span>
  )
}
