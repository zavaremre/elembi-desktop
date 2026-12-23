import { Fragment } from 'react'
import { useT } from '@/i18n'
import { PlayerButton } from './PlayerButton'
import type { PlayerIconName } from './PlayerIcon'

export type PlayerMenuName = 'audio' | 'subtitles' | 'episodes' | 'settings' | 'cast'

interface PlayerToolsProps {
  open: PlayerMenuName | null
  onToggle: (name: PlayerMenuName) => void
  /** What each button opens; nothing for a button this title has no use for. */
  menus: Record<PlayerMenuName, React.ReactNode>
  /** Set while the title does not run at its own speed. */
  speed: number | null
  onNext?: () => void
  isFullscreen: boolean
  onPip: () => void
  onFullscreen: () => void
}

/** The buttons at the end of the line. */
export function PlayerTools({ open, onToggle, menus, speed, onNext, isFullscreen, onPip, onFullscreen }: PlayerToolsProps): React.JSX.Element {
  const t = useT()

  /* The menu follows its button in the page: Tab goes from one into the other, and closing it goes back. */
  const opener = (name: PlayerMenuName, label: string, icon: PlayerIconName): React.JSX.Element | null =>
    menus[name] ? (
      <Fragment key={name}>
        <PlayerButton label={label} icon={icon} isOpen={open === name} onClick={() => onToggle(name)} />
        {open === name && menus[name]}
      </Fragment>
    ) : null

  return (
    <>
      {speed !== null && <span className="player-speed">{speed}×</span>}
      {opener('audio', t('player.audioLanguage'), 'audioTracks')}
      {opener('subtitles', t('audio.subtitle'), 'subtitles')}
      {opener('episodes', t('player.episodes'), 'episodes')}
      {onNext && <PlayerButton label={t('player.nextEpisode')} icon="next" onClick={onNext} />}
      {opener('settings', t('player.settings'), 'settings')}
      {opener('cast', t('cast.button'), 'cast')}
      <PlayerButton label={t('player.pip')} icon="pip" onClick={onPip} />
      <PlayerButton
        label={isFullscreen ? t('player.exitFullscreen') : t('player.fullscreen')}
        icon={isFullscreen ? 'exitFullscreen' : 'fullscreen'}
        onClick={onFullscreen}
      />
    </>
  )
}
