import { useT } from '@/i18n'
import { SideSheet } from '../SideSheet'
import type { CreditRow } from '@/lib/titleFacts'

interface CreditsSheetProps {
  open: boolean
  rows: readonly CreditRow[]
  onClose: () => void
}

/** The whole "Künye", every name of a line written out. */
export function CreditsSheet({ open, rows, onClose }: CreditsSheetProps): React.JSX.Element {
  const t = useT()
  return (
    <SideSheet open={open} title={t('detail.about')} onClose={onClose}>
      <dl className="flex flex-col">
        {rows.map((row) => (
          <div key={row.id} className="border-t border-line py-3 first:border-t-0 first:pt-0">
            <dt className="text-12 font-medium text-tx3">{row.label}</dt>
            <dd className="mt-0.5 text-14 leading-5 font-semibold">{row.full}</dd>
          </div>
        ))}
      </dl>
    </SideSheet>
  )
}
