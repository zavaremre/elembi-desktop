import { useT } from '@/i18n'

interface PlayerLoadingProps {
  /** Distinguishes a session being prepared from ordinary buffering. */
  preparing: boolean
}

/** Shown while the local session starts or the buffer refills after a seek. */
export function PlayerLoading({ preparing }: PlayerLoadingProps): React.JSX.Element {
  const t = useT()

  return (
    <div role="status" className="pointer-events-none absolute inset-0 z-5 grid place-items-center">
      <span className="size-12 rounded-full border-[3px] border-white/25 border-t-white motion-safe:animate-spin" />
      <span className="sr-only">{preparing ? t('player.preparing') : t('player.loading')}</span>
    </div>
  )
}
