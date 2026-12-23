import { useT } from '@/i18n'

interface GalleryArrowProps {
  side: 'start' | 'end'
  onPress: () => void
}

/** To the picture before or after, beside the large one. */
export function GalleryArrow({ side, onPress }: GalleryArrowProps): React.JSX.Element {
  const t = useT()
  const label = t(side === 'start' ? 'gallery.previous' : 'gallery.next')
  return (
    <button type="button" onClick={onPress} aria-label={label} title={label} className={`btn-icon is-large gallery-arrow is-${side}`}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={side === 'start' ? 'm15 6-6 6 6 6' : 'm9 6 6 6-6 6'} />
      </svg>
    </button>
  )
}
