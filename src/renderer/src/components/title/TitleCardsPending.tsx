import { RelatedRowsPending } from '../RelatedRowsPending'
import { CardRows } from './CardRows'
import { cardRows } from '@/lib/cardGrid'
import type { MediaKind } from '@shared/types'

/** What most titles have; the ones that lack something settle into their own grid when TMDB answers. */
const ROWS = cardRows(new Set(['plot', 'credits', 'cast', 'picks']))

interface TitleCardsPendingProps {
  kind: MediaKind
  hasRails?: boolean
}

/** The cards of a title's page (TitleCards) while TMDB is asked. */
export function TitleCardsPending({ kind, hasRails = false }: TitleCardsPendingProps): React.JSX.Element {
  return (
    <>
      <div className="flex flex-col gap-[var(--rail-gap)] px-[var(--pad)] pt-[var(--rail-gap)]">
        <CardRows rows={ROWS} drawCard={() => null} />
      </div>
      {hasRails ? (
        <div className="pt-[var(--section-gap)]">
          <RelatedRowsPending kind={kind} />
        </div>
      ) : null}
    </>
  )
}
