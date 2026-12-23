import { Art } from '../Art'

/** A picture that keeps the trailer's place beside the backdrop; nothing to press, nothing to read out. */
export function StillCard({ image }: { image: string }): React.JSX.Element {
  return (
    <div className="title-picture">
      <Art src={image} alt="" shape="fill" anchor="upper" flat />
    </div>
  )
}
