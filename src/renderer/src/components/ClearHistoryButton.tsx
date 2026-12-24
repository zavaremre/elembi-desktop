import { useState } from 'react'
import { useT } from '@/i18n'
import { ConfirmModal } from './ConfirmModal'

interface ClearHistoryButtonProps {
  className: string
  /** The short word where the row beside it already names the history; "Geçmişi temizle" without it. */
  label?: string
  /** Called once the viewer has said yes. */
  onClear: () => void
}

/** "Geçmişi temizle", which asks before it does; the one in Settings and the one over the history's own page. */
export function ClearHistoryButton({ className, label, onClear }: ClearHistoryButtonProps): React.JSX.Element {
  const t = useT()
  const [isAsking, setIsAsking] = useState(false)

  const handleConfirm = (): void => {
    setIsAsking(false)
    onClear()
  }

  return (
    <>
      <button type="button" className={className} onClick={() => setIsAsking(true)}>
        {label ?? t('history.clear')}
      </button>
      {isAsking ? (
        <ConfirmModal
          title={t('history.clearTitle')}
          body={t('history.clearBody')}
          confirmLabel={t('history.clearConfirm')}
          onConfirm={handleConfirm}
          onCancel={() => setIsAsking(false)}
        />
      ) : null}
    </>
  )
}
