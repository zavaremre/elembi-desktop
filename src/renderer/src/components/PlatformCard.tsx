import { wordmarkFor, wordmarkGroundGradient, wordmarkHeight } from '@/lib/wordmark'
import { useT } from '@/i18n'
import type { CardLayout } from './PosterCard'

interface PlatformCardProps {
  name: string
  count: number
  /** Artwork for the service, when the category resolved to one. */
  logo: string | null
  /** Every provider category this card stands for; picks the written logo. */
  categories: string[]
  layout?: CardLayout
  onClick: () => void
}

/* A square icon wants all the height; a wide wordmark does not (wordmarkHeight). In board px at 1920. */
const MARK_HEIGHT = 50

/**
 * A service on its own colour (Emre's pick, "brand colour, diagonal fade"): its written logo on the brand's
 * ground, light at the top left and dark at the bottom right, with the name and count under the tile. The
 * grounds are the same on the phones and TVs (elembi-mobile components/discover/PlatformCard.tsx). A service
 * without a ground of its own keeps the neutral dark tile, with its icon or its name.
 */
export function PlatformCard({ name, count, logo, categories, layout = 'rail', onClick }: PlatformCardProps): React.JSX.Element {
  const t = useT()
  const mark = wordmarkFor(categories)
  const src = mark?.src ?? logo
  const height = Math.round(wordmarkHeight(mark?.ratio ?? 1, MARK_HEIGHT))

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={t('card.platform', { name, count })}
      className={`block text-left ${layout === 'rail' ? 'w-[max(118px,calc(var(--u)*213.33))]' : 'w-full'}`}
    >
      <span
        className="lift grid h-[max(66px,calc(var(--u)*117.33))] w-full place-items-center overflow-hidden rounded-[var(--radius-card)] bg-surf"
        style={mark ? { backgroundImage: wordmarkGroundGradient(mark.key) } : undefined}
      >
        {src ? (
          <img
            src={src}
            alt=""
            loading="lazy"
            draggable={false}
            className="max-w-[calc(var(--u)*112)] object-contain"
            style={{ maxHeight: `calc(var(--u) * ${height})` }}
          />
        ) : (
          /* No mark to show, so the name becomes one. */
          <span className="px-2 text-center text-[max(13px,calc(var(--u)*20))] leading-tight font-semibold">{name}</span>
        )}
      </span>
      <span className="card-name mt-[calc(var(--u)*13.33)]">{name}</span>
      <span className="card-meta mt-[calc(var(--u)*2.67)]">{t('common.count.items', { n: count })}</span>
    </button>
  )
}
