import { useT } from '@/i18n'
import { Row } from './Row'
import type { MediaKind } from '@shared/types'

/** Holds the related rows' place while TMDB's lists are read, so that the page does not seem to end before them. */
export function RelatedRowsPending({ kind }: { kind: MediaKind }): React.JSX.Element {
  const t = useT()
  return (
    <Row title={t(kind === 'movie' ? 'detail.similarFilms' : 'detail.similarSeries')} loading>
      {null}
    </Row>
  )
}
