import { useT } from '@/i18n'
import { POSTER } from '@/lib/sportBoard'
import { NEXT_COUNT } from '@/lib/sportPage'

const CHIPS = ['w-[104px]', 'w-[118px]', 'w-[134px]', 'w-[126px]', 'w-[104px]']
const NEXT_WIDTHS = ['w-3/4', 'w-1/2', 'w-2/3', 'w-3/5', 'w-1/2']

/** The page's band, its bar and the first line of cards while the guide is read. */
export function SportSkeleton({ columns }: { columns: number }): React.JSX.Element {
  const t = useT()
  return (
    <main aria-busy="true" className="shell">
      <h1 className="sr-only">{t('nav.sports')}</h1>
      <p role="status" className="sr-only">
        {t('common.loading')}
      </p>
      <div className="sport-band">
        <div className="h-[460px] rounded-[28px] bg-surf" />
        <div className="h-[460px] rounded-[28px] bg-surf px-6 pt-[22px]">
          <span className="live-bone h-6 w-1/2" />
          {NEXT_WIDTHS.slice(0, NEXT_COUNT).map((width, index) => (
            <span key={`${width}-${index}`} className="flex h-[77px] items-center gap-3">
              <span className="live-bone h-4 w-10 flex-none" />
              <span className={`live-bone h-4 ${width}`} />
            </span>
          ))}
        </div>
      </div>
      <div className="flex gap-2 overflow-hidden px-[var(--pad)] pt-8 pb-8">
        {CHIPS.map((width, index) => (
          <span key={`${width}-${index}`} className={`live-bone h-10 flex-none rounded-full ${width}`} />
        ))}
      </div>
      <div className="px-[var(--pad)]">
        <span className="live-bone mt-1 mb-[22px] h-6 w-40" />
        <div className="grid" style={{ gap: POSTER.gap, gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
          {Array.from({ length: columns }, (_, index) => (
            <span key={`card-${index}`} className="rounded-[22px] bg-surf" style={{ height: POSTER.height }} />
          ))}
        </div>
      </div>
    </main>
  )
}
