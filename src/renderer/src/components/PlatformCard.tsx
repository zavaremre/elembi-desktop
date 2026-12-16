import { wordmarkFor } from '@/lib/wordmark'
import { useT } from '@/i18n'

interface PlatformCardProps {
  name: string
  count: number
  /** Artwork for the service, when the category resolved to one. */
  logo: string | null
  /** Every provider category this card stands for; picks the written logo. */
  categories: string[]
  onClick: () => void
}

/* A square icon wants all the height; a wide wordmark does not. Scaling by the
 * square root of the ratio gives marks of very different shapes roughly the same
 * optical weight, so a row of them reads as one set. */
const MARK_HEIGHT = 40
const markHeight = (ratio: number): number =>
  Math.round(MARK_HEIGHT * Math.min(1, Math.max(0.52, Math.sqrt(2.9 / ratio))))

/**
 * A service as a compact badge: its written logo on the app's own dark ground,
 * with the name and count below the tile rather than inside it.
 *
 * The ground carries no brand colour. Ten services each painting their card
 * their own colour turned the row into a swatch chart and left white wordmarks
 * (Disney+, prime video) sitting on whatever hue happened to be read out of
 * them; on one dark ground the logos are the only thing that differs, which is
 * the point of the row.
 */
export function PlatformCard({ name, count, logo, categories, onClick }: PlatformCardProps): React.JSX.Element {
  const t = useT()
  const mark = wordmarkFor(categories)
  /* TMDB's artwork is square, and falls back to the full tile height. */
  const src = mark?.src ?? logo
  const height = markHeight(mark?.ratio ?? 1)

  return (
    /* The TV's platform card (cards/PlatformCard.kt): a 158 x 88 dark tile with the written logo, then the
       name and the count centred under it. */
    <div className="w-[max(118px,calc(var(--u)*158))] shrink-0 text-center">
      <button
        type="button"
        onClick={onClick}
        aria-label={t('card.platform', { name, count })}
        className="lift grid h-[max(66px,calc(var(--u)*88))] w-full place-items-center overflow-hidden rounded-[calc(var(--u)*12)] bg-ink2 shadow-[inset_0_0_0_1px_rgb(255_255_255/.1)]"
      >
        {src ? (
          <img
            src={src}
            alt={name}
            loading="lazy"
            draggable={false}
            className="max-w-[calc(var(--u)*112)] object-contain"
            style={{ maxHeight: `calc(var(--u) * ${Math.round(height * 1.3)})` }}
          />
        ) : (
          /* No mark to show, so the name becomes one. */
          <span className="disp px-2 text-[max(13px,calc(var(--u)*16))] leading-[1.15] font-black tracking-[-0.02em] text-tx">{name}</span>
        )}
      </button>

      <div className="mt-[calc(var(--u)*9)] truncate text-[max(12px,calc(var(--u)*15))] font-semibold">{name}</div>
      <div className="truncate text-[max(11px,calc(var(--u)*15))] text-white/55 tabular-nums">{t('common.count.items', { n: count })}</div>
    </div>
  )
}
