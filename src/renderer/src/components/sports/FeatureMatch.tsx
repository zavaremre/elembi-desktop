import sportsHeroArt from '@/assets/heroes/sports-hero.webp'
import { useT } from '@/i18n'
import type { BoardEntry } from '@/lib/sportBoard'
import { FeatureGame } from './FeatureGame'
import type { MatchCards } from './MatchLine'

interface FeatureMatchProps {
  /** The game on now that leads, or with none on the next one; null when the guide has neither. */
  entry: BoardEntry | null
  cards: MatchCards
}

/** The page's large card: the sports scene, and on its dark side the game, where to watch it and what goes with it. */
export function FeatureMatch({ entry, cards }: FeatureMatchProps): React.JSX.Element {
  const t = useT()
  return (
    <div className="sport-feature">
      <img src={sportsHeroArt} alt="" draggable={false} className="sport-feature-art" />
      {entry ? (
        <FeatureGame key={entry.key} entry={entry} cards={cards} />
      ) : (
        <div className="relative mt-auto max-w-[420px]">
          <h2 className="text-[28px] leading-9 font-bold tracking-[-0.02em] text-balance">{t('sport.none')}</h2>
          <p className="mt-2 text-16 leading-6 font-medium text-pretty text-white/75">{t('sport.noneText')}</p>
        </div>
      )}
    </div>
  )
}
