import { useState } from 'react'
import { useT } from '@/i18n'
import { FavoriteButton } from '../FavoriteButton'
import { ShareButton } from '../ShareButton'
import { TrailerModal } from '../TrailerModal'

interface SeriesActionsProps {
  title: string
  /** The trailer's YouTube key, when TMDB has one. */
  trailerKey: string | null | undefined
  heart: { isSaved: boolean; onToggle: () => void }
  share: string
}

/** On a series' picture: the trailer, the heart and sharing. Playing starts from the panel beside it. */
export function SeriesActions({ title, trailerKey, heart, share }: SeriesActionsProps): React.JSX.Element {
  const t = useT()
  const [isTrailerOpen, setTrailerOpen] = useState(false)
  return (
    <>
      {trailerKey ? (
        <button type="button" onClick={() => setTrailerOpen(true)} aria-haspopup="dialog" className="btn-glass text-14 font-bold">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true">
            <rect x="3" y="5" width="18" height="14" rx="3" />
            <path d="M10.5 9.5v5l4-2.5z" fill="currentColor" stroke="none" />
          </svg>
          {t('detail.trailer')}
        </button>
      ) : null}
      <FavoriteButton variant="bar" active={heart.isSaved} onToggle={heart.onToggle} />
      <ShareButton text={share} />
      {isTrailerOpen && trailerKey ? <TrailerModal youtubeKey={trailerKey} title={title} onClose={() => setTrailerOpen(false)} /> : null}
    </>
  )
}
