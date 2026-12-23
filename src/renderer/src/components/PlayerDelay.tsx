import { useId, useRef } from 'react'
import { useT } from '@/i18n'
import { PlayerIcon } from './PlayerIcon'

interface PlayerDelayProps {
  label: string
  value: string
  /** Which way to go, or why there is nowhere to go yet. */
  note: string
  isDisabled?: boolean
  canLess?: boolean
  canMore?: boolean
  onLess: () => void
  onMore: () => void
  /** A second, larger step on either side, named by what it adds. */
  large?: { less: string; more: string; onLess: () => void; onMore: () => void }
  /** Set while there is a delay to take back. */
  onReset?: () => void
}

/** A delay moved in steps, with a line on which way to go: someone who hears the words too early cannot tell which sign that is. */
export function PlayerDelay({
  label,
  value,
  note,
  isDisabled = false,
  canLess = true,
  canMore = true,
  onLess,
  onMore,
  large,
  onReset
}: PlayerDelayProps): React.JSX.Element {
  const t = useT()
  const id = useId()
  const moreRef = useRef<HTMLButtonElement>(null)

  /* The reset button leaves with the delay, and would take the keyboard out of the menu with it. */
  const handleReset = (): void => {
    onReset?.()
    moreRef.current?.focus()
  }

  return (
    <div role="group" aria-labelledby={`${id}-label`} aria-describedby={`${id}-note`} className="player-delay">
      <div className="player-delay-head">
        <span id={`${id}-label`}>{label}</span>
        {onReset && !isDisabled && (
          <button type="button" className="player-reset" aria-label={`${label}: ${t('style.reset')}`} onClick={handleReset}>
            {t('style.reset')}
          </button>
        )}
      </div>
      <div className="player-stepper">
        {large && (
          <button type="button" aria-label={`${label}: ${large.less}`} disabled={isDisabled || !canLess} onClick={large.onLess}>
            {large.less}
          </button>
        )}
        <button type="button" aria-label={t('player.less', { name: label })} disabled={isDisabled || !canLess} onClick={onLess}>
          <PlayerIcon name="minus" className="size-4" />
        </button>
        <span aria-live="polite">{value}</span>
        <button
          ref={moreRef}
          type="button"
          aria-label={t('player.more', { name: label })}
          disabled={isDisabled || !canMore}
          onClick={onMore}
        >
          <PlayerIcon name="plus" className="size-4" />
        </button>
        {large && (
          <button type="button" aria-label={`${label}: ${large.more}`} disabled={isDisabled || !canMore} onClick={large.onMore}>
            {large.more}
          </button>
        )}
      </div>
      <p id={`${id}-note`} className="player-menu-note px-0! pb-0!">
        {note}
      </p>
    </div>
  )
}
