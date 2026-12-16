import { useMemo } from 'react'
import { useT } from '@/i18n'
import { useProviderPosters } from '@/hooks/useProviderPosters'
import { backdrop, poster } from '@/lib/img'
import { score } from '@/lib/fmt'
import { splitTitleYear } from '@shared/title'
import type { Progress, TmdbItem, VodItem } from '@shared/types'

/** How many of the newest titles are looked at for one with artwork to lead the bento. */
const FRESH_LOOK = 12
/** How many posters the popular tile fans out and the top-rated tile lines up. */
const FAN = 3
const RANKED = 4

interface TitleBentoProps {
  /** The provider's films or series, the page's own list. */
  items: VodItem[]
  /** TMDB's popular titles of the kind that the provider carries. */
  popular: TmdbItem[]
  /** TMDB's best rated titles of the kind that the provider carries. */
  topRated: TmdbItem[]
  /** What was started on this computer, so the pick is something new. */
  progress: Progress[]
  loading: boolean
  onOpenVod: (item: VodItem) => void
  onOpenTmdb: (item: TmdbItem) => void
}

/**
 * The Films and Series pages' featured tiles, as on the TV (board "04 · Filmler", TvBento): always the
 * board's grid, four columns by two rows, with the newest title large over columns one and two, "Çok
 * konuşulanlar" and the day's pick beside it, and the best rated under those. Each tile comes from a real
 * source and says which; a tile without one keeps its cell empty rather than letting another spread.
 */
export function TitleBento({ items, popular, topRated, progress, loading, onOpenVod, onOpenTmdb }: TitleBentoProps): React.JSX.Element {
  const t = useT()
  const newest = useMemo(() => [...items].sort((a, b) => b.added - a.added).slice(0, FRESH_LOOK), [items])
  const posters = useProviderPosters(newest)
  const keyOf = (item: VodItem): string => `${item.kind}-${item.id}`
  /* The newest title TMDB has a poster for leads, decided in order so a later one never jumps ahead. */
  let lead: VodItem | null | undefined = null
  for (const item of newest) {
    if (!posters.resolved.has(keyOf(item))) {
      lead = undefined
      break
    }
    if (posters.paths.has(keyOf(item))) {
      lead = item
      break
    }
  }
  if (lead === null) lead = newest.find((item) => item.cover) ?? newest[0] ?? null
  const leadArt = lead ? (poster(posters.paths.get(keyOf(lead))) ?? lead.cover) : null

  const fan = popular.filter((item) => item.poster).slice(0, FAN)
  const ranked = topRated.filter((item) => item.poster).slice(0, RANKED)
  const started = new Set(progress.map((entry) => entry.title.toLocaleLowerCase('tr')))
  const shown = new Set([...fan, ...ranked].map((item) => item.id))
  /* The day's pick: well rated on TMDB (its top-rated list counts only titles with plenty of votes), not
     started here and not on another tile. Its reason is its score, never a history it does not have. */
  const pick =
    topRated.find((item) => item.backdrop && !shown.has(item.id) && !started.has(item.title.toLocaleLowerCase('tr'))) ?? null

  const busy = loading || lead === undefined
  const cell = 'relative overflow-hidden rounded-[var(--radius-bento)] bg-surf'

  return (
    <section
      aria-label={t('bento.featured')}
      aria-busy={busy}
      className="grid grid-cols-4 grid-rows-[repeat(2,clamp(190px,14.6vw,280px))] gap-[clamp(14px,1.05vw,20px)] px-[var(--pad)]"
    >
      {/* 1 · the newest title, over columns one and two. */}
      {lead && !busy ? (
        <button
          type="button"
          onClick={() => lead && onOpenVod(lead)}
          className={`${cell} tile col-span-2 row-span-2 text-left hover:scale-[1.015]`}
        >
          {leadArt ? (
            <img src={leadArt} alt="" aria-hidden="true" className="absolute inset-0 h-full w-full scale-125 object-cover blur-[40px] brightness-[.7] saturate-[1.2]" />
          ) : null}
          <span aria-hidden="true" className="absolute inset-0 bg-[linear-gradient(90deg,rgba(8,9,11,.92)_0%,rgba(8,9,11,.6)_45%,rgba(8,9,11,.1)_75%),linear-gradient(0deg,rgba(8,9,11,.6)_0%,rgba(8,9,11,0)_40%)]" />
          {leadArt ? (
            <img
              src={leadArt}
              alt=""
              className="absolute top-1/2 right-[clamp(20px,2.4vw,48px)] aspect-[2/3] max-h-[78%] w-[36%] -translate-y-1/2 rounded-[16px] object-cover shadow-[0_30px_60px_rgba(0,0,0,.6)]"
            />
          ) : null}
          <span className="absolute bottom-[clamp(20px,2vw,40px)] left-[clamp(20px,2vw,40px)] flex w-[52%] flex-col gap-2.5">
            <span className="text-[13px] font-semibold text-white/65">{t('bento.new')}</span>
            <span className="line-clamp-2 text-[clamp(24px,2.2vw,42px)] leading-[1.08] font-bold tracking-[-0.025em]">
              {splitTitleYear(lead.name).title}
            </span>
            <span className="line-clamp-2 text-[14px] font-medium text-white/70">
              {[lead.rating ? `★ ${score(lead.rating, t)}` : null, splitTitleYear(lead.name).year, lead.group].filter(Boolean).join(' · ')}
            </span>
            <span className="mt-2 inline-flex h-10 items-center gap-2 self-start rounded-full bg-white pr-5 pl-4 text-[14.5px] font-semibold text-ink" aria-hidden="true">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                <path d="M7 4.5v15l12-7.5z" />
              </svg>
              {t('match.watch')}
            </span>
          </span>
        </button>
      ) : (
        <div className={`${cell} col-span-2 row-span-2`} aria-hidden="true" />
      )}

      {/* 2 · what TMDB says is popular this week, fanned. */}
      {fan.length === FAN && !busy ? (
        <button
          type="button"
          onClick={() => onOpenTmdb(fan[0])}
          className={`${cell} tile flex flex-col gap-1 bg-[linear-gradient(160deg,#2a1d17_0%,var(--color-surf)_70%)] p-[clamp(16px,1.4vw,28px)] text-left`}
        >
          <span className="text-[13px] font-semibold text-white/65">{t('bento.popular')}</span>
          <span className="line-clamp-2 text-[clamp(17px,1.35vw,26px)] leading-tight font-bold tracking-[-0.02em]">{fan[0].title}</span>
          <span className="text-[13px] font-medium text-white/55">{t('bento.popularNote')}</span>
          {fan.map((item, i) => (
            <img
              key={item.id}
              src={poster(item.poster) ?? ''}
              alt=""
              className="absolute -bottom-[14%] aspect-[2/3] w-[26%] rounded-[12px] object-cover shadow-[0_16px_32px_rgba(0,0,0,.5)]"
              style={{ left: `${30 + i * 17}%`, rotate: `${(i - 1) * 8}deg` }}
            />
          ))}
        </button>
      ) : (
        <div className={cell} aria-hidden="true" />
      )}

      {/* 3 · the day's pick, with its true reason. */}
      {pick && !busy ? (
        <button type="button" onClick={() => onOpenTmdb(pick)} className={`${cell} tile text-left`}>
          <img src={backdrop(pick.backdrop, 'w780') ?? ''} alt="" className="absolute inset-0 h-full w-full object-cover object-[center_30%]" />
          <span aria-hidden="true" className="absolute inset-0 bg-[linear-gradient(0deg,rgba(8,9,11,.95)_0%,rgba(8,9,11,.3)_55%,rgba(8,9,11,0)_80%)]" />
          <span className="absolute inset-x-[clamp(16px,1.4vw,28px)] bottom-[clamp(14px,1.2vw,24px)] flex flex-col gap-1">
            <span className="text-[13px] font-semibold text-white/65">{t('bento.today')}</span>
            <span className="line-clamp-2 text-[clamp(17px,1.35vw,26px)] leading-tight font-bold tracking-[-0.02em]">{pick.title}</span>
            <span className="text-[13px] font-medium text-white/65">{t('bento.tmdbScore', { score: score(pick.rating, t) })}</span>
          </span>
        </button>
      ) : (
        <div className={cell} aria-hidden="true" />
      )}

      {/* 4 · the best rated, over columns three and four. */}
      {ranked.length >= 2 && !busy ? (
        <div className={`${cell} col-span-2 flex items-center gap-[clamp(16px,1.5vw,28px)] p-[clamp(16px,1.3vw,26px)]`}>
          <span className="flex w-[clamp(110px,9vw,170px)] flex-none flex-col gap-1">
            <span className="text-[13px] font-semibold text-white/65">{t('bento.topRated')}</span>
            <span className="text-[clamp(17px,1.35vw,26px)] font-bold tracking-[-0.02em]">{t('bento.topRatedTitle')}</span>
            <span className="text-[13px] font-medium text-white/55">{t('bento.topRatedNote')}</span>
          </span>
          <span className="flex h-full min-w-0 flex-1 gap-[clamp(10px,0.85vw,16px)]">
            {ranked.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onOpenTmdb(item)}
                aria-label={`${item.title}, ★ ${score(item.rating, t)}`}
                className="group flex h-full min-w-0 flex-1 flex-col items-center justify-center gap-1.5 rounded-[12px]"
              >
                <img
                  src={poster(item.poster) ?? ''}
                  alt=""
                  className="aspect-[2/3] max-h-[calc(100%-26px)] max-w-full rounded-[12px] object-cover transition-transform duration-300 group-hover:scale-[1.04] motion-reduce:transition-none"
                />
                <span className="text-[13px] font-semibold text-white/85 tabular-nums">★ {score(item.rating, t)}</span>
              </button>
            ))}
          </span>
        </div>
      ) : (
        <div className={`${cell} col-span-2`} aria-hidden="true" />
      )}
    </section>
  )
}
