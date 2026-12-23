import { useT } from '@/i18n'

/** The way to the gallery on the page's own picture, where the film's copies or its series stand in the gallery's place. */
export function GalleryPill({ onOpen }: { onOpen: () => void }): React.JSX.Element {
  const t = useT()
  return (
    <button type="button" onClick={onOpen} aria-haspopup="dialog" className="title-gallery-pill">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="3.5" y="4.5" width="17" height="15" rx="3" />
        <path d="m4 16.5 4.6-4.3a1.5 1.5 0 0 1 2 0l5.9 5.6M14 15l1.6-1.5a1.5 1.5 0 0 1 2 0l2.7 2.5" />
        <circle cx="15.5" cy="9.2" r="1.2" />
      </svg>
      {t('gallery.title')}
    </button>
  )
}
