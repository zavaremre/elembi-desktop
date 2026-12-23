import { useT } from '@/i18n'

/** The ring over the preview while its channel is on the way: the page draws it before the player is there, then the player. */
export function PreviewSpinner(): React.JSX.Element {
  const t = useT()
  return (
    <span role="status" aria-label={t('common.loading')} className="pointer-events-none absolute inset-0 z-5 grid place-items-center">
      <span className="h-9 w-9 rounded-full border-2 border-white/25 border-t-white motion-safe:animate-spin" />
    </span>
  )
}
