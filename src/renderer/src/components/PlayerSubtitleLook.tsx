import { useT } from '@/i18n'
import type { Key } from '@/i18n'
import type { SubtitleStyle, SubtitleStyleState } from '@/hooks/useSubtitleStyle'
import { PlayerIcon } from './PlayerIcon'
import { PlayerStepper } from './PlayerStepper'

interface PlayerSubtitleLookProps {
  look: SubtitleStyleState
  onBack: () => void
}

const SCALES: readonly number[] = [0.75, 1, 1.25, 1.5, 2]
const BACKGROUNDS: readonly number[] = [0, 0.35, 0.55, 0.85]
const COLOURS: readonly { value: string; name: Key }[] = [
  { value: '#ffffff', name: 'style.white' },
  { value: '#ffe14d', name: 'style.yellow' },
  { value: '#9fe8ff', name: 'style.blue' },
  { value: '#b7ff9f', name: 'style.green' }
]
const EDGES: readonly { value: SubtitleStyle['edge']; name: Key }[] = [
  { value: 'shadow', name: 'style.shadow' },
  { value: 'outline', name: 'style.outline' },
  { value: 'none', name: 'style.flat' }
]
/** Percent of the picture's height. */
const BOTTOM_STEP = 3
const LOWEST = 2
const HIGHEST = 45

/** The subtitles' size, colour, ground, edge and place; the subtitles on the picture change with every press. */
export function PlayerSubtitleLook({ look, onBack }: PlayerSubtitleLookProps): React.JSX.Element {
  const t = useT()
  const { style, set } = look
  const percent = (share: number): string => t('player.percent', { n: Math.round(share * 100) })
  const scale = SCALES.indexOf(style.scale)
  const background = BACKGROUNDS.indexOf(style.background)

  return (
    <>
      <button type="button" autoFocus className="player-option font-semibold!" onClick={onBack}>
        <PlayerIcon name="left" className="size-4" />
        <span className="sr-only">{t('player.back')}: </span>
        {t('audio.subtitleStyle')}
      </button>
      <PlayerStepper
        label={t('style.size')}
        value={percent(style.scale)}
        canLess={scale > 0}
        canMore={scale < SCALES.length - 1}
        onLess={() => set({ scale: SCALES[scale - 1] })}
        onMore={() => set({ scale: SCALES[scale + 1] })}
      />
      <div className="player-field">
        <span id="subtitle-colour">{t('style.colour')}</span>
        <div role="radiogroup" aria-labelledby="subtitle-colour" className="player-swatches">
          {COLOURS.map((colour) => (
            <button
              key={colour.value}
              type="button"
              role="radio"
              aria-checked={style.color === colour.value}
              aria-label={t(colour.name)}
              title={t(colour.name)}
              className="player-swatch"
              style={{ backgroundColor: colour.value }}
              onClick={() => set({ color: colour.value })}
            />
          ))}
        </div>
      </div>
      <PlayerStepper
        label={t('style.background')}
        value={style.background === 0 ? t('style.none') : percent(style.background)}
        canLess={background > 0}
        canMore={background < BACKGROUNDS.length - 1}
        onLess={() => set({ background: BACKGROUNDS[background - 1] })}
        onMore={() => set({ background: BACKGROUNDS[background + 1] })}
      />
      <div className="player-field">
        <span id="subtitle-edge">{t('style.edge')}</span>
        <div role="radiogroup" aria-labelledby="subtitle-edge" className="player-segments">
          {EDGES.map((edge) => (
            <button key={edge.value} type="button" role="radio" aria-checked={style.edge === edge.value} onClick={() => set({ edge: edge.value })}>
              {t(edge.name)}
            </button>
          ))}
        </div>
      </div>
      <PlayerStepper
        label={t('style.position')}
        value={percent(style.bottom / 100)}
        canLess={style.bottom > LOWEST}
        canMore={style.bottom < HIGHEST}
        onLess={() => set({ bottom: Math.max(LOWEST, style.bottom - BOTTOM_STEP) })}
        onMore={() => set({ bottom: Math.min(HIGHEST, style.bottom + BOTTOM_STEP) })}
      />
      <button type="button" className="player-option" onClick={look.reset}>
        {t('audio.styleReset')}
      </button>
    </>
  )
}
