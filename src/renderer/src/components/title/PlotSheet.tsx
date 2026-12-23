import { useT } from '@/i18n'
import { SideSheet } from '../SideSheet'

interface PlotSheetProps {
  open: boolean
  plot: string
  onClose: () => void
}

/** The whole plot, when its card has room for the start of it only. */
export function PlotSheet({ open, plot, onClose }: PlotSheetProps): React.JSX.Element {
  const t = useT()
  return (
    <SideSheet open={open} title={t('title.plot')} onClose={onClose}>
      <p className="title-plot">{plot}</p>
    </SideSheet>
  )
}
