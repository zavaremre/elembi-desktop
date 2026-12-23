import { useT } from '@/i18n'

interface AdultLockedCardProps {
  /** How many channels wait behind the question, said to a screen reader. */
  count: number
  onAsk: () => void
}

/**
 * An adult Live TV group before the over-18 answer: the question in place of its channels, filling their panel (the
 * TVs' asking card, apps/native TvAdultRow.tsx). No logo, name or programme of the channels shows on it.
 */
export function AdultLockedCard({ count, onAsk }: AdultLockedCardProps): React.JSX.Element {
  const t = useT()
  return (
    <button
      type="button"
      onClick={onAsk}
      aria-label={`${t('adult.title')}, ${t('live.channelCount', { n: count })}. ${t('adult.show')}`}
      className="flex w-full flex-1 flex-col items-center justify-center gap-1.5 rounded-[16px] px-6 text-center transition-colors hover:bg-white/5"
    >
      <span className="live-heading">18+</span>
      <span className="text-16 font-semibold">{t('adult.title')}</span>
      <span className="text-14 font-medium text-tx2">{t('adult.show')}</span>
    </button>
  )
}
