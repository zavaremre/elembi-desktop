import type { ReactNode } from 'react'
import { useT } from '@/i18n'

interface SettingsSubPageProps {
  title: string
  onBack: () => void
  children: ReactNode
}

/** A page inside Settings: its heading with the way back, which hangs left of the column so the text stays in line. */
export function SettingsSubPage({ title, onBack, children }: SettingsSubPageProps): React.JSX.Element {
  const t = useT()
  return (
    <>
      <div className="mb-7 -ml-15 flex items-center gap-4">
        <button
          type="button"
          onClick={onBack}
          aria-label={t('shell.back')}
          title={t('shell.back')}
          className="grid h-11 w-11 flex-none place-items-center rounded-full bg-white/6 transition-colors duration-150 hover:bg-white hover:text-ink"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="m15 6-6 6 6 6" />
          </svg>
        </button>
        <h1 className="page-title min-w-0 flex-1 font-[650]">{title}</h1>
      </div>
      {children}
    </>
  )
}
