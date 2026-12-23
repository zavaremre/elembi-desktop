import { useT } from '@/i18n'

const GROUPS = ['w-1/2', 'w-2/3', 'w-2/5', 'w-1/2', 'w-1/3', 'w-3/5', 'w-2/5', 'w-1/2']
const ROWS = ['w-1/2', 'w-2/3', 'w-2/5', 'w-3/5', 'w-1/2', 'w-1/3', 'w-2/3', 'w-2/5', 'w-1/2', 'w-3/5', 'w-2/5']

/** The page's three columns while the channel list is on its way. */
export function LiveTvSkeleton(): React.JSX.Element {
  const t = useT()
  return (
    <main aria-busy="true" className="live-page shell">
      <div className="min-h-0 overflow-hidden">
        <h1 className="live-heading px-3 pb-3.5">{t('nav.live')}</h1>
        <p role="status" className="sr-only">
          {t('common.loading')}
        </p>
        {GROUPS.map((width, index) => (
          <span key={`${width}-${index}`} className="flex h-11 items-center px-3">
            <span className={`live-bone h-[14px] ${width}`} />
          </span>
        ))}
      </div>
      <div className="live-panel">
        {ROWS.map((width, index) => (
          <span key={`${width}-${index}`} className="flex h-[76px] items-center gap-3.5 px-2.5">
            <span className="live-bone h-[52px] w-[92px] flex-none rounded-[12px]" />
            <span className={`live-bone h-[14px] ${width}`} />
          </span>
        ))}
      </div>
      <div className="min-h-0 overflow-hidden">
        <div className="preview-frame relative aspect-video bg-surf" />
        <span className="live-bone mt-5 h-9 w-1/2" />
        <span className="live-bone mt-3 h-4 w-3/4" />
      </div>
    </main>
  )
}
