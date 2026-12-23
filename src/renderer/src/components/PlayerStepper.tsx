import { useT } from '@/i18n'
import { PlayerIcon } from './PlayerIcon'

interface PlayerStepperProps {
  label: string
  value: string
  canLess?: boolean
  canMore?: boolean
  onLess: () => void
  onMore: () => void
}

/** A setting moved in steps: its name, and its value between a minus and a plus. */
export function PlayerStepper({ label, value, canLess = true, canMore = true, onLess, onMore }: PlayerStepperProps): React.JSX.Element {
  const t = useT()

  return (
    <div className="player-field">
      <span>{label}</span>
      <div className="player-stepper">
        <button type="button" aria-label={t('player.less', { name: label })} disabled={!canLess} onClick={onLess}>
          <PlayerIcon name="minus" className="size-3.5" />
        </button>
        <span aria-live="polite">{value}</span>
        <button type="button" aria-label={t('player.more', { name: label })} disabled={!canMore} onClick={onMore}>
          <PlayerIcon name="plus" className="size-3.5" />
        </button>
      </div>
    </div>
  )
}
