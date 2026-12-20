import { useId, useMemo } from 'react'
import { useT } from '@/i18n'
import { useAsync } from '@/hooks/useAsync'
import { useProviderPosters } from '@/hooks/useProviderPosters'
import { catalogueBestRated, type BentoList } from '@/lib/bentoLists'
import { matchTmdb } from '@/lib/providerTmdb'
import { backdrop, logo, poster } from '@/lib/img'
import { score } from '@/lib/fmt'
import { titleWithoutYear } from '@shared/title'
import { TitleArt } from './TitleArt'
import { TitleTone } from './TitleTone'
import type { Progress, TmdbItem, VodItem } from '@shared/types'

/** The fanned posters of "Çok konuşulanlar" (Bento.kt: 120 x 180 from 120 in, 70 apart, -8°, 0°, 8°). */
const FAN = [-8, 0, 8]
const RANKED = 4
/** The provider's best rated looked at when TMDB cannot vouch for four (TOP_CANDIDATES). */
const TOP_CANDIDATES = 24

/** A title on the best-rated tile or the pick: TMDB's when it vouches for it, else the provider's own. */
type Ranked = { key: string; title: string; poster: string | null; backdrop: string | null; rating: number; open: () => void }

interface TitleBentoProps {
  /** The provider's films or series, the page's own list. */
  items: VodItem[]
  series: boolean
  /** This week's talked-about titles of the kind that the provider carries, with posters (bentoLists talkedAbout). */
  talked: TmdbItem[]
  /** TMDB's best rated titles of the kind that the provider carries. */
  topRated: TmdbItem[]
  /** What was started on this computer, so the pick is something new. */
  progress: Progress[]
  loading: boolean
  onOpenVod: (item: VodItem) => void
  /** The big tile's Play: a film plays, a series opens its page. */
  onPlayVod: (item: VodItem) => void
  onOpenTmdb: (item: TmdbItem) => void
  /** A tile that previews several titles opens the whole list it previews ("Çok konuşulanlar", the best rated). */
  onOpenList: (list: BentoList) => void
  /** "For you" with nothing honest to offer opens the whole grid. */
  onAll: () => void
}

const LEAD_SCRIMS = {
  /* Films (P04): the poster dimmed under the page's colour as the ground. */
  poster: 'linear-gradient(to right, rgb(8 9 11 / .92) 0%, rgb(8 9 11 / .6) 50%, rgb(8 9 11 / .1) 100%)',
  /* Series (P06): TMDB's backdrop full-bleed and sharp. */
  backdrop:
    'linear-gradient(to top, rgb(8 9 11 / .6) 0%, rgb(8 9 11 / 0) 40%), linear-gradient(to right, rgb(8 9 11 / .92) 0%, rgb(8 9 11 / .6) 45%, rgb(8 9 11 / .1) 75%)'
}

/**
 * The Films and Series pages' "öne çıkanlar", as the TV draws it (apps/tv-android browse/Bento.kt): always
 * four columns by two rows of 280. The newest title large over columns one and two with its logo, rating,
 * plot, Play and Details; "Çok konuşulanlar" with three fanned posters and the day's pick beside it; the
 * best rated under those. A tile with nothing to show keeps its cell as a still block. A tile that shows
 * several titles is the way into their list and is named after it; a tile about one title opens that title.
 */
export function TitleBento({ items, series, talked, topRated, progress, loading, onOpenVod, onPlayVod, onOpenTmdb, onOpenList, onAll }: TitleBentoProps): React.JSX.Element {
  const t = useT()
  const fanIds = { caption: useId(), note: useId() }
  const rankedIds = { title: useId(), note: useId() }
  const lead = useMemo(() => items.reduce<VodItem | null>((best, item) => (!best || item.added > best.added ? item : best), null), [items])
  /* An adult title is never sent to TMDB (mobile 851e2df). */
  const tmdb = useAsync(async () => (lead && !lead.adult ? matchTmdb(lead.name, series ? 'tv' : 'movie') : null), [lead?.kind, lead?.id])
  const detail = tmdb.data ?? null

  /* The list the tile opens, in TMDB's order: its first three are the fanned posters. */
  const fan = talked.slice(0, FAN.length)
  const started = new Set(progress.map((entry) => entry.title.toLocaleLowerCase('tr')))
  const fresh = (title: string): boolean => !started.has(title.toLocaleLowerCase('tr'))

  /* Without TMDB's votes for four titles, the catalogue's own best rated stand in, its tens left out. */
  const providerRated = useMemo(
    () => catalogueBestRated(items.filter((item) => item.id !== lead?.id), TOP_CANDIDATES),
    [items, lead?.id]
  )
  const providerArt = useProviderPosters(providerRated)
  const tmdbRanked: Ranked[] = topRated
    .filter((item) => item.poster && item.id !== detail?.id)
    .map((item) => ({ key: `tmdb-${item.id}`, title: item.title, poster: poster(item.poster), backdrop: backdrop(item.backdrop, 'w780'), rating: item.rating, open: () => onOpenTmdb(item) }))
  /* A film's copies (4K, dubbed) share one poster: the first stands for them. */
  const seenArt = new Set<string>()
  const catalogueRanked: Ranked[] = providerRated.flatMap((item) => {
    const path = providerArt.paths.get(`${item.kind}-${item.id}`)
    if (!path || seenArt.has(path)) return []
    seenArt.add(path)
    return path
      ? [{ key: `${item.kind}-${item.id}`, title: titleWithoutYear(item.name), poster: poster(path), backdrop: null, rating: item.rating ?? 0, open: () => onOpenVod(item) }]
      : []
  })
  const byTmdb = tmdbRanked.length >= RANKED
  const ranked = (byTmdb ? tmdbRanked : catalogueRanked).slice(0, RANKED)
  const shown = new Set([...fan.map((item) => `tmdb-${item.id}`), ...ranked.map((item) => item.key)])
  /* The day's pick: well rated, not started here, not on another tile if there is one (Bento.kt forYou). */
  const pickFrom = (list: Ranked[]): Ranked | null =>
    list.find((item) => !shown.has(item.key) && fresh(item.title)) ?? list.find((item) => fresh(item.title)) ?? null
  const pick = pickFrom(tmdbRanked.length ? tmdbRanked : catalogueRanked)
  const pickByTmdb = Boolean(pick && tmdbRanked.includes(pick))

  const cell = 'relative overflow-hidden rounded-[var(--radius-bento)] bg-surf'
  const tile = `${cell} block text-left transition-[transform,box-shadow] duration-150 hover:scale-[1.015] hover:shadow-[0_0_0_calc(var(--u)*4)_#fff]`
  const label = 'text-[max(12px,calc(var(--u)*16))] font-semibold text-white/70'
  const tileTitle = 'line-clamp-1 text-[max(17px,calc(var(--u)*26))] leading-tight font-bold tracking-[-0.02em]'
  const note = 'text-[max(12px,calc(var(--u)*16))] font-medium'

  const leadPoster = poster(detail?.poster, 'w500') ?? lead?.cover ?? null
  const leadBackdrop = series ? backdrop(detail?.backdrop, 'w1280') : null
  const leadLogo = logo(detail?.logo)
  const leadTitle = detail?.title || (lead ? titleWithoutYear(lead.name) : '')
  const meta = [
    detail?.rating ? `★ ${score(detail.rating, t)}` : !detail && lead?.rating ? `★ ${score(lead.rating, t)}` : null,
    series && detail?.seasons ? t('season.seasons', { n: detail.seasons }) : null,
    detail?.genres.length ? detail.genres.slice(0, 2).join(', ') : lead?.group || null
  ]
    .filter(Boolean)
    .join(' · ')

  return (
    <section
      aria-label={t('bento.featured')}
      aria-busy={loading}
      className="grid grid-cols-4 grid-rows-[repeat(2,max(190px,calc(var(--u)*280)))] gap-[calc(var(--u)*20)] px-[var(--pad)]"
    >
      {/* 1 · the newest title, over columns one and two. */}
      {lead && !tmdb.loading ? (
        <div className={`${cell} col-span-2 row-span-2`}>
          {leadBackdrop ? (
            <>
              <img src={leadBackdrop} alt="" aria-hidden="true" className="absolute inset-0 h-full w-full object-cover" />
              <span aria-hidden="true" className="absolute inset-0" style={{ backgroundImage: LEAD_SCRIMS.backdrop }} />
            </>
          ) : (
            <>
              {leadPoster ? (
                <img src={leadPoster} alt="" aria-hidden="true" className="absolute inset-0 h-full w-full scale-[1.2] object-cover opacity-45" />
              ) : lead ? (
                <span className="absolute inset-0 opacity-60">
                  <TitleTone name={lead.name} />
                </span>
              ) : null}
              <span aria-hidden="true" className="absolute inset-0" style={{ backgroundImage: LEAD_SCRIMS.poster }} />
              <span className="absolute top-1/2 right-[calc(var(--u)*48)] h-[calc(var(--u)*390)] w-[calc(var(--u)*260)] -translate-y-1/2 overflow-hidden rounded-[var(--radius-poster)] bg-surf2 shadow-[0_24px_48px_rgba(0,0,0,.5)]">
                {leadPoster ? (
                  <img src={leadPoster} alt="" className="h-full w-full object-cover" />
                ) : lead ? (
                  <TitleArt name={lead.name} kind={series ? 'series' : 'vod'} />
                ) : null}
              </span>
            </>
          )}
          <div className="absolute bottom-[calc(var(--u)*36)] left-[calc(var(--u)*40)] flex w-[min(calc(var(--u)*440),70%)] flex-col gap-[calc(var(--u)*14)]">
            <span className={label}>{t(series ? 'bento.newSeries' : 'bento.new')}</span>
            <span className="flex h-[calc(var(--u)*110)] items-end">
              {leadLogo ? (
                <img src={leadLogo} alt={leadTitle} className="max-h-full max-w-full object-contain object-left-bottom" />
              ) : (
                <span className="line-clamp-2 text-[max(26px,calc(var(--u)*44))] leading-[1.08] font-bold tracking-[-0.025em]">{leadTitle}</span>
              )}
            </span>
            {meta ? <span className="text-[max(13px,calc(var(--u)*18))] font-medium text-white/70">{meta}</span> : null}
            {detail?.overview ? (
              <span className="line-clamp-2 text-[max(13px,calc(var(--u)*19))] leading-[1.77] text-white/78">{detail.overview}</span>
            ) : null}
            <span className="mt-[calc(var(--u)*8)] flex gap-[calc(var(--u)*12)]">
              <button type="button" onClick={() => onPlayVod(lead)} className="btn-primary">
                <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M7 4.5v15l12-7.5z" />
                </svg>
                {t('common.play')}
              </button>
              <button type="button" onClick={() => onOpenVod(lead)} className="btn-glass is-plain">
                {t('hero.details')}
              </button>
            </span>
          </div>
        </div>
      ) : (
        <div className={`${cell} col-span-2 row-span-2`} aria-hidden="true" />
      )}

      {/* 2 · this week's talked-about titles, fanned: the way into the whole list, named after it. */}
      {fan.length > 0 && !loading ? (
        <button
          type="button"
          onClick={() => onOpenList('trending')}
          aria-label={t('bento.popularTitle')}
          aria-describedby={`${fanIds.caption} ${fanIds.note}`}
          className={`${tile} flex flex-col justify-start bg-[linear-gradient(135deg,#2a1d17_0%,var(--color-surf)_100%)]`}
        >
          <span className="relative z-2 flex flex-col gap-[calc(var(--u)*6)] px-[calc(var(--u)*28)] pt-[calc(var(--u)*26)]">
            <span id={fanIds.caption} className={label}>
              {t('bento.popular')}
            </span>
            <span className="line-clamp-2 text-[max(17px,calc(var(--u)*26))] leading-[1.15] font-bold tracking-[-0.02em]">{t('bento.popularTitle')}</span>
            <span id={fanIds.note} className={`${note} text-white/55`}>
              {t('bento.popularNote')} · {t('bento.atProvider', { n: talked.length })}
            </span>
          </span>
          {fan.map((item, i) => (
            <img
              key={item.id}
              src={poster(item.poster) ?? ''}
              alt=""
              className="absolute bottom-[calc(var(--u)*-40)] h-[calc(var(--u)*180)] w-[calc(var(--u)*120)] rounded-[calc(var(--u)*14)] object-cover shadow-[0_16px_32px_rgba(0,0,0,.5)]"
              style={{
                left: `calc(var(--u) * ${120 + (70 * (FAN.length - fan.length)) / 2 + i * 70})`,
                rotate: `${FAN[i]}deg`
              }}
            />
          ))}
        </button>
      ) : (
        <div className={cell} aria-hidden="true" />
      )}

      {/* 3 · the day's pick, with its true reason; with none, the whole grid. */}
      {pick && !loading ? (
        <button type="button" onClick={pick.open} aria-label={`${t('bento.today')}: ${pick.title}`} className={tile}>
          <img src={pick.backdrop ?? pick.poster ?? ''} alt="" className="absolute inset-0 h-full w-full object-cover" />
          <span aria-hidden="true" className="absolute inset-0 bg-[linear-gradient(to_top,rgb(8_9_11/.95)_0%,rgb(8_9_11/.55)_30%,rgb(8_9_11/0)_80%)]" />
          <span className="absolute inset-x-[calc(var(--u)*28)] bottom-[calc(var(--u)*24)] flex flex-col gap-[calc(var(--u)*6)]">
            <span className={label}>{t('bento.today')}</span>
            <span className={tileTitle}>{pick.title}</span>
            <span className={`${note} text-white/70`}>{t(pickByTmdb ? 'bento.tmdbScore' : 'bento.providerScore', { score: score(pick.rating, t) })}</span>
          </span>
        </button>
      ) : !loading ? (
        <button type="button" onClick={onAll} className={tile}>
          <span className="absolute inset-x-[calc(var(--u)*28)] bottom-[calc(var(--u)*24)] flex flex-col gap-[calc(var(--u)*6)]">
            <span className={label}>{t('bento.forYou')}</span>
            <span className={tileTitle}>{t(series ? 'browse.allSeries' : 'browse.allMovies')}</span>
            <span className={`${note} text-white/70`}>{t('bento.browseAll')}</span>
          </span>
        </button>
      ) : (
        <div className={cell} aria-hidden="true" />
      )}

      {/* 4 · the best rated, over columns three and four: the way into their whole list. */}
      {ranked.length > 0 && !loading ? (
        <button
          type="button"
          onClick={() => onOpenList(byTmdb ? 'top-rated' : 'best-rated')}
          aria-label={t('bento.topRated')}
          aria-describedby={`${rankedIds.title} ${rankedIds.note}`}
          className={`${tile} col-span-2 flex items-center gap-[calc(var(--u)*28)] px-[calc(var(--u)*28)] py-[calc(var(--u)*24)]`}
        >
          <span className="flex w-[calc(var(--u)*170)] flex-none flex-col gap-[calc(var(--u)*6)]">
            <span className={label}>{t('bento.topRated')}</span>
            <span id={rankedIds.title} className="line-clamp-2 text-[max(17px,calc(var(--u)*26))] leading-tight font-bold tracking-[-0.02em]">
              {t(byTmdb ? 'bento.topRatedTitle' : 'bento.inCatalogue')}
            </span>
            <span id={rankedIds.note} className={`${note} text-white/55`}>
              {t(byTmdb ? 'bento.topRatedNote' : 'bento.providerScoreNote')}
            </span>
          </span>
          <span className="flex min-w-0 flex-1 justify-center gap-[calc(var(--u)*16)]">
            {ranked.map((item) => (
              <span key={item.key} className="flex flex-col gap-[calc(var(--u)*8)]">
                <img src={item.poster ?? ''} alt={item.title} className="h-[calc(var(--u)*174)] w-[calc(var(--u)*116)] rounded-[calc(var(--u)*14)] object-cover" />
                <span className="text-[max(12px,calc(var(--u)*16))] font-semibold text-white/85 tabular-nums">★ {score(item.rating, t)}</span>
              </span>
            ))}
          </span>
        </button>
      ) : (
        <div className={`${cell} col-span-2`} aria-hidden="true" />
      )}
    </section>
  )
}
