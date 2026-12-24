import type { ReactNode } from 'react'

interface SettingsCreditProps {
  /** `note` belongs to the card above it; `credit` closes the page in small print. */
  tone?: 'note' | 'credit'
  children: ReactNode
}

const TONES = {
  note: 'mt-5 text-14 leading-5',
  credit: 'mt-7 text-12 leading-[18px]'
} as const

/** The grey lines under the last card, in line with the rows' text. */
export function SettingsCredit({ tone = 'credit', children }: SettingsCreditProps): React.JSX.Element {
  return <p className={`mx-5 font-[450] text-tx3 ${TONES[tone]}`}>{children}</p>
}
