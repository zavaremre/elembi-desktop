import { TeamPlate } from './TeamPlate'

interface FeatureSideProps {
  name: string
  crest?: string | null
}

/** One side of the game in the large card: its crest, and its name under it on up to two lines. */
export function FeatureSide({ name, crest }: FeatureSideProps): React.JSX.Element {
  return (
    <span className="flex w-fit max-w-[min(168px,26cqw)] min-w-[var(--crest)] flex-none flex-col items-center">
      <TeamPlate name={name} crest={crest} className="size-[var(--crest)]" inset="p-[16%]" />
      <span title={name} className="clamped-title mt-2.5 line-clamp-2 text-center text-16 leading-6 font-bold text-balance">
        {name}
      </span>
    </span>
  )
}
