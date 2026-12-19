import { useT } from '@/i18n'

interface AdultLockedCardProps {
  /** How many channels wait behind the question, said to a screen reader. */
  count: number
  onAsk: () => void
}

/**
 * An adult Live TV group before the over-18 answer: one card in place of its channels, sized as a channel card
 * (the TVs' asking card, apps/native TvAdultRow.tsx). No logo, name or programme of the channels shows on it.
 */
export function AdultLockedCard({ count, onAsk }: AdultLockedCardProps): React.JSX.Element {
  const t = useT()
  return (
    <button
      type="button"
      onClick={onAsk}
      aria-label={`${t('adult.title')}, ${t('live.channelCount', { n: count })}. ${t('adult.show')}`}
      className="flex h-[max(200px,calc(var(--u)*262))] w-[var(--wide-w)] flex-none flex-col justify-between rounded-[var(--radius-card)] border border-white/12 bg-surf px-[calc(var(--u)*22)] py-[calc(var(--u)*20)] text-left transition-[transform,background-color,box-shadow] duration-150 hover:scale-[1.035] hover:bg-surf2 hover:shadow-[0_0_0_calc(var(--u)*4)_#fff] motion-reduce:transition-none motion-reduce:hover:scale-100"
    >
      <span className="text-[max(22px,calc(var(--u)*34))] font-semibold text-live">18+</span>
      <span>
        <span className="block text-[max(14px,calc(var(--u)*20))] font-semibold">{t('adult.title')}</span>
        <span className="mt-[calc(var(--u)*6)] block text-[max(12px,calc(var(--u)*16))] font-medium text-white/70">{t('adult.show')}</span>
      </span>
    </button>
  )
}
