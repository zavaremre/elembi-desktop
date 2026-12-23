import { useT } from '@/i18n'
import { PlayerIcon } from './PlayerIcon'

interface PlayerStepperProps {
  label: string
  value: string
  /** When to use the setting, for a pointer that rests on it. */
  hint?: string
  canLess?: boolean
  canMore?: boolean
  onLess: () => void
  onMore: () => void
  /** A second, larger step on either side, named by what it adds. */
  large?: { less: string; more: string; onLess: () => void; onMore: () => void }
  /** Set while the value is not its starting one. */
  onReset?: () => void
}

/** A setting moved in steps: its name, and its value between a minus and a plus. */
export function PlayerStepper({
  label,
  value,
  hint,
  canLess = true,
  canMore = true,
  onLess,
  onMore,
  large,
  onReset
}: PlayerStepperProps): React.JSX.Element {
  const t = useT()

  return (
    <div className="player-field" title={hint}>
      <span>{label}</span>
      {onReset && (
        <button type="button" className="player-reset" aria-label={`${label}: ${t('style.reset')}`} onClick={onReset}>
          {t('style.reset')}
        </button>
      )}
      <div className="player-stepper">
        {large && (
          <button type="button" aria-label={`${label}: ${large.less}`} onClick={large.onLess}>
            {large.less}
          </button>
        )}
        <button type="button" aria-label={t('player.less', { name: label })} disabled={!canLess} onClick={onLess}>
          <PlayerIcon name="minus" className="size-3.5" />
        </button>
        <span aria-live="polite">{value}</span>
        <button type="button" aria-label={t('player.more', { name: label })} disabled={!canMore} onClick={onMore}>
          <PlayerIcon name="plus" className="size-3.5" />
        </button>
        {large && (
          <button type="button" aria-label={`${label}: ${large.more}`} onClick={large.onMore}>
            {large.more}
          </button>
        )}
      </div>
    </div>
  )
}
