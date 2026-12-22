import { useId, useMemo, useState } from 'react'
import { useT } from '@/i18n'
import { useAsync } from '@/hooks/useAsync'
import { useProviderPosters } from '@/hooks/useProviderPosters'
import { useTitleGroups } from '@/hooks/useTitleGroups'
import { catalogueBestRated, latestAdditions, type BentoList } from '@/lib/bentoLists'
import { knownTmdb, matchTmdb } from '@/lib/providerTmdb'
import { backdrop, poster } from '@/lib/img'
import { score } from '@/lib/fmt'
import { titleWithoutYear } from '@shared/title'
import { Art } from './Art'
import { TitleArt } from './TitleArt'
import { TitleLogo } from './TitleLogo'
import { TitleTone } from './TitleTone'
import type { Progress, TmdbItem, VodItem } from '@shared/types'

/** The fanned posters of "Çok konuşulanlar" (Bento.kt: 120 x 180 from 120 in, 70 apart, -8°, 0°, 8°). */
const FAN = [-8, 0, 8]
/*
 * Where a fanned poster starts in the room the words leave: 140 up from the tile's foot, as the TV draws it,
 * or lower when the words are long, 18 clear of them (a tilted poster's corner rises 8 above its own edge).
 */
const FAN_TOP = 'max(calc(var(--u) * 18), calc(100% - var(--u) * 140))'
const RANKED = 4
/** The provider's best rated looked at when TMDB cannot vouch for four (TOP_CANDIDATES). */
const TOP_CANDIDATES = 24
/** The catalogue's newest looked at for the tiles that fall back on it. */
const LATEST_CANDIDATES = FAN.length + RANKED

/** A title on the best-rated tile or the pick: TMDB's when it vouches for it, else the provider's own. */
type Ranked = { key: string; title: string; poster: string | null; backdrop: string | null; rating: number; open: () => void }
/** A fanned or lined-up poster; without art its typographic poster stands in. */
type Shown = { key: string; title: string; poster: string | null }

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
  /** TMDB's lists have not answered yet. */
  loading: boolean
  onOpenVod: (item: VodItem) => void
  /** The big tile's Play: a film plays, a series opens its page. */
  onPlayVod: (item: VodItem) => void
  onOpenTmdb: (item: TmdbItem) => void
  /** A tile that previews several titles opens the whole list it previews ("Çok konuşulanlar", the best rated). */
  onOpenList: (list: BentoList) => void
  /** A tile with nothing honest to offer opens the whole grid. */
  onAll: () => void
}

/*
 * The big tile's ground (board P04, Apple TV TvBentoFeature, the title page's TitleStage): the poster blurred
 * across the tile, so behind the words it reads as the poster's colours rather than as a picture, darkened
 * from the left and the foot under the copy.
 */
const LEAD_BLUR = 'blur(calc(var(--u) * 60))'
const LEAD_SHADE =
  'linear-gradient(to top, rgb(8 9 11 / .6) 0%, rgb(8 9 11 / 0) 40%), linear-gradient(to right, rgb(8 9 11 / .92) 0%, rgb(8 9 11 / .6) 45%, rgb(8 9 11 / .1) 75%)'

/**
 * The Films and Series pages' "öne çıkanlar", as the TV draws it (apps/tv-android browse/Bento.kt): always
 * four columns by two rows of 280. The newest title large over columns one and two, its poster blurred behind
 * and sharp at the right, with its logo, rating, plot, Play and Details; "Çok konuşulanlar" with three fanned
 * posters and the day's pick beside it; the best rated under those. A tile that shows several titles is the
 * way into their list and is named after it; a tile about one title opens that title. When TMDB knows
 * nothing of the catalogue every tile falls back on the catalogue's own facts, said as such, so no tile is
 * ever an empty box: its latest additions, its best rated by the provider's score, and the whole grid.
 */
export function TitleBento({ items, series, talked, topRated, progress, loading, onOpenVod, onPlayVod, onOpenTmdb, onOpenList, onAll }: TitleBentoProps): React.JSX.Element {
  const t = useT()
  const fanIds = { caption: useId(), note: useId() }
  const rankedIds = { title: useId(), note: useId() }
  /*
   * Still tiles only until TMDB's lists first answer: a retry of a failed list (useAsync) must not blank the
   * tiles again every time it asks.
   */
  const [settled, setSettled] = useState(!loading)
  if (!loading && !settled) setSettled(true)
  const busy = loading && !settled
  const groups = useTitleGroups()

  const lead = useMemo(() => items.reduce<VodItem | null>((best, item) => (!best || item.added > best.added ? item : best), null), [items])
  /* Not asked again when its TMDB number is learnt meanwhile: the tile would blink. */
  const tmdb = useAsync(async () => {
    /* An adult title is never sent to TMDB (mobile 851e2df). */
    if (!lead || lead.adult) return null
    const media = series ? 'tv' : 'movie'
    return (await knownTmdb(media, groups.tmdbIdOf(lead))) ?? matchTmdb(lead.name, media)
  }, [lead?.kind, lead?.id])
  const detail = tmdb.data ?? null
  const kind = series ? 'series' : 'vod'

  /* The catalogue's own facts, for the tiles TMDB cannot fill: never the lead or a copy of it, unless it is all there is. */
  const others = useMemo(() => {
    const leadTitle = lead ? groups.keyOf(lead) : null
    const rest = items.filter((item) => groups.keyOf(item) !== leadTitle)
    return rest.length ? rest : items
  }, [items, lead, groups])
  const providerRated = useMemo(() => catalogueBestRated(others, groups, TOP_CANDIDATES), [others, groups])
  const latest = useMemo(() => latestAdditions(others, groups, LATEST_CANDIDATES), [others, groups])
  const providerArt = useProviderPosters(useMemo(() => [...providerRated, ...latest], [providerRated, latest]))
  /* TMDB's poster where it matched the title, else the provider's own cover; null draws the typographic poster. */
  const artOf = (item: VodItem): string | null => poster(providerArt.paths.get(`${item.kind}-${item.id}`)) ?? item.cover ?? null

  const started = new Set(progress.map((entry) => entry.title.toLocaleLowerCase('tr')))
  const fresh = (title: string): boolean => !started.has(title.toLocaleLowerCase('tr'))

  const tmdbRanked: Ranked[] = topRated
    .filter((item) => item.poster && item.id !== detail?.id)
    .map((item) => ({ key: `tmdb-${item.id}`, title: item.title, poster: poster(item.poster), backdrop: backdrop(item.backdrop, 'w780'), rating: item.rating, open: () => onOpenTmdb(item) }))
  /* Copies whose names differ too much to be joined still share one poster. Titles with art come first. */
  const seenArt = new Set<string>()
  const catalogueAll: Ranked[] = providerRated.flatMap((item) => {
    const art = artOf(item)
    if (art && seenArt.has(art)) return []
    if (art) seenArt.add(art)
    return [{ key: `${item.kind}-${item.id}`, title: titleWithoutYear(item.name), poster: art, backdrop: null, rating: item.rating ?? 0, open: () => onOpenVod(item) }]
  })
  const catalogueWithArt = catalogueAll.filter((item) => item.poster)
  const catalogueRanked = catalogueWithArt.length >= RANKED ? catalogueWithArt : catalogueAll
  const byTmdb = tmdbRanked.length >= RANKED
  const ranked = (byTmdb ? tmdbRanked : catalogueRanked).slice(0, RANKED)
  /*
   * "Çok konuşulanlar" in TMDB's order, its first three fanned; without any, the catalogue's latest additions,
   * those not on the best-rated tile first (a small catalogue repeats one rather than fan fewer).
   */
  const byTrending = talked.length > 0
  const rankedKeys = new Set(ranked.map((item) => item.key))
  const latestFirst = [...latest.filter((item) => !rankedKeys.has(`${item.kind}-${item.id}`)), ...latest.filter((item) => rankedKeys.has(`${item.kind}-${item.id}`))]
  const fan: Shown[] = byTrending
    ? talked.slice(0, FAN.length).map((item) => ({ key: `tmdb-${item.id}`, title: item.title, poster: poster(item.poster) }))
    : latestFirst.slice(0, FAN.length).map((item) => ({ key: `${item.kind}-${item.id}`, title: item.name, poster: artOf(item) }))
  const shown = new Set([...fan.map((item) => item.key), ...ranked.map((item) => item.key)])
  /*
   * With nothing rated at all, the best-rated tile lines up the catalogue's next newest and opens the grid; a
   * catalogue too small for both repeats the fanned ones rather than leave the tile empty.
   */
  const unshown = latest.filter((item) => !shown.has(`${item.kind}-${item.id}`))
  const browse: Shown[] = ranked.length
    ? []
    : (unshown.length ? unshown : latest).slice(0, RANKED).map((item) => ({ key: `${item.kind}-${item.id}`, title: item.name, poster: artOf(item) }))

  /* The day's pick: well rated, not started here, not on another tile if there is one (Bento.kt forYou). */
  const pickFrom = (list: Ranked[]): Ranked | null =>
    list.find((item) => !shown.has(item.key) && fresh(item.title)) ?? list.find((item) => fresh(item.title)) ?? null
  const pick = pickFrom(tmdbRanked.length ? tmdbRanked : catalogueRanked)
  const pickByTmdb = Boolean(pick && tmdbRanked.includes(pick))
  /* "For you" with no pick opens the grid over a title of the catalogue not on another tile. */
  const allArt = unshown[0] ?? latest[0] ?? lead

  const cell = 'relative overflow-hidden rounded-[var(--radius-bento)] bg-surf'
  const tile = `${cell} block text-left transition-[transform,box-shadow] duration-150 hover:scale-[1.015] hover:shadow-[0_0_0_calc(var(--u)*4)_#fff]`
  const label = 'text-[max(12px,calc(var(--u)*16))] font-semibold text-white/70'
  const tileTitle = 'line-clamp-1 text-[max(17px,calc(var(--u)*26))] leading-tight font-bold tracking-[-0.02em]'
  const wideTitle = 'clamped-title line-clamp-2 text-[max(17px,calc(var(--u)*26))] leading-[1.15] font-bold tracking-[-0.02em]'
  const note = 'text-[max(12px,calc(var(--u)*16))] font-medium'
  const posterFallback = (title: string): React.JSX.Element => <TitleArt name={title} kind={kind} />

  const leadPoster = poster(detail?.poster, 'w500') ?? lead?.cover ?? null
  const leadTitle = detail?.title || (lead ? titleWithoutYear(lead.name) : '')
  const meta = [
    detail?.rating ? `★ ${score(detail.rating, t)}` : !detail && lead?.rating ? `★ ${score(lead.rating, t)}` : null,
    series && detail?.seasons ? t('season.seasons', { n: detail.seasons }) : null,
    detail?.genres.slice(0, 2).join(', ')
  ]
    .filter(Boolean)
    .join(' · ')

  return (
    <section
      aria-label={t('bento.featured')}
      aria-busy={busy}
      className="grid grid-cols-4 grid-rows-[repeat(2,max(190px,calc(var(--u)*280)))] gap-[calc(var(--u)*20)] px-[var(--pad)]"
    >
      {/* 1 · the newest title, over columns one and two. */}
      {lead && !tmdb.loading ? (
        <div className={`${cell} col-span-2 row-span-2`}>
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
            {leadPoster ? (
              <img
                src={leadPoster}
                alt=""
                draggable={false}
                className="absolute inset-0 h-full w-full object-cover"
                style={{ filter: LEAD_BLUR, opacity: 0.75, transform: 'scale(1.2)' }}
              />
            ) : (
              <span className="absolute inset-0 opacity-60">
                <TitleTone name={lead.name} />
              </span>
            )}
            <span className="absolute inset-0" style={{ backgroundImage: LEAD_SHADE }} />
          </div>
          <span className="absolute top-1/2 right-[calc(var(--u)*48)] h-[calc(var(--u)*390)] w-[calc(var(--u)*260)] -translate-y-1/2 overflow-hidden rounded-[var(--radius-poster)] shadow-[0_24px_48px_rgba(0,0,0,.5)]">
            <Art src={leadPoster} alt="" shape="box" flat className="h-full w-full" fallback={posterFallback(lead.name)} />
          </span>
          {/* The copy keeps clear of the poster at the right, down to the window's narrowest. */}
          <div className="absolute bottom-[calc(var(--u)*36)] left-[calc(var(--u)*40)] flex w-[min(calc(var(--u)*440),calc(100%-var(--u)*372))] flex-col gap-[calc(var(--u)*14)]">
            <span className={label}>{t(series ? 'bento.newSeries' : 'bento.new')}</span>
            <span className="flex h-[calc(var(--u)*110)] items-end">
              <TitleLogo path={detail?.logo} title={leadTitle} className="max-h-full max-w-full object-contain object-left-bottom">
                <span className="clamped-title line-clamp-2 text-[max(26px,calc(var(--u)*44))] leading-[1.08] font-bold tracking-[-0.025em]">{leadTitle}</span>
              </TitleLogo>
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

      {/* 2 · this week's talked-about titles, fanned (or the catalogue's latest): the way into the whole list. */}
      {fan.length > 0 && !busy ? (
        <button
          type="button"
          onClick={() => onOpenList(byTrending ? 'trending' : 'latest')}
          aria-label={t(byTrending ? 'bento.popularTitle' : 'bento.latestTitle')}
          aria-describedby={`${fanIds.caption} ${fanIds.note}`}
          className={`${tile} flex flex-col justify-start bg-[linear-gradient(135deg,#2a1d17_0%,var(--color-surf)_100%)]`}
        >
          <span className="flex flex-none flex-col gap-[calc(var(--u)*6)] px-[calc(var(--u)*28)] pt-[calc(var(--u)*26)]">
            <span id={fanIds.caption} className={label}>
              {t(byTrending ? 'bento.popular' : 'bento.latest')}
            </span>
            <span className={wideTitle}>{t(byTrending ? 'bento.popularTitle' : 'bento.latestTitle')}</span>
            <span id={fanIds.note} className={`${note} text-white/55`}>
              {byTrending ? `${t('bento.popularNote')} · ${t('bento.atProvider', { n: talked.length })}` : t('bento.latestNote')}
            </span>
          </span>
          {/* What room the words leave: long words push the posters further down, out of the tile, and stay readable. */}
          <span className="relative min-h-0 flex-1">
            {fan.map((item, i) => (
              <span
                key={item.key}
                className="absolute h-[calc(var(--u)*180)] w-[calc(var(--u)*120)] overflow-hidden rounded-[calc(var(--u)*14)] shadow-[0_16px_32px_rgba(0,0,0,.5)]"
                style={{
                  top: FAN_TOP,
                  left: `calc(var(--u) * ${120 + (70 * (FAN.length - fan.length)) / 2 + i * 70})`,
                  rotate: `${FAN[i]}deg`
                }}
              >
                <Art src={item.poster} alt="" shape="box" flat className="h-full w-full" fallback={posterFallback(item.title)} />
              </span>
            ))}
          </span>
        </button>
      ) : (
        <div className={cell} aria-hidden="true" />
      )}

      {/* 3 · the day's pick, with its true reason; with none, the whole grid. */}
      {busy ? (
        <div className={cell} aria-hidden="true" />
      ) : pick ? (
        <button type="button" onClick={pick.open} aria-label={`${t('bento.today')}: ${pick.title}`} className={tile}>
          <Art src={pick.backdrop ?? pick.poster} alt="" shape="fill" flat fallback={<TitleTone name={pick.title} />} />
          <span aria-hidden="true" className="absolute inset-0 z-3 bg-[linear-gradient(to_top,rgb(8_9_11/.95)_0%,rgb(8_9_11/.55)_30%,rgb(8_9_11/0)_80%)]" />
          <span className="absolute inset-x-[calc(var(--u)*28)] bottom-[calc(var(--u)*24)] z-4 flex flex-col gap-[calc(var(--u)*6)]">
            <span className={label}>{t('bento.today')}</span>
            <span className={tileTitle}>{pick.title}</span>
            <span className={`${note} text-white/70`}>{t(pickByTmdb ? 'bento.tmdbScore' : 'bento.providerScore', { score: score(pick.rating, t) })}</span>
          </span>
        </button>
      ) : (
        <button type="button" onClick={onAll} aria-label={`${t('bento.forYou')}: ${t(series ? 'browse.allSeries' : 'browse.allMovies')}`} className={tile}>
          {allArt ? (
            <span aria-hidden="true" className="absolute inset-0 opacity-45">
              <Art src={artOf(allArt)} alt="" shape="fill" flat fallback={<TitleTone name={allArt.name} />} />
            </span>
          ) : null}
          <span aria-hidden="true" className="absolute inset-0 z-3 bg-[linear-gradient(to_top,rgb(8_9_11/.95)_0%,rgb(8_9_11/.55)_40%,rgb(8_9_11/.2)_100%)]" />
          <span className="absolute inset-x-[calc(var(--u)*28)] bottom-[calc(var(--u)*24)] z-4 flex flex-col gap-[calc(var(--u)*6)]">
            <span className={label}>{t('bento.forYou')}</span>
            <span className={tileTitle}>{t(series ? 'browse.allSeries' : 'browse.allMovies')}</span>
            <span className={`${note} text-white/70`}>{t('bento.browseAll')}</span>
          </span>
        </button>
      )}

      {/* 4 · the best rated, over columns three and four: the way into their whole list. */}
      {busy ? (
        <div className={`${cell} col-span-2`} aria-hidden="true" />
      ) : ranked.length > 0 ? (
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
                <Art
                  src={item.poster}
                  alt={item.title}
                  shape="box"
                  flat
                  className="h-[calc(var(--u)*174)] w-[calc(var(--u)*116)] rounded-[calc(var(--u)*14)]"
                  fallback={posterFallback(item.title)}
                />
                <span className="text-[max(12px,calc(var(--u)*16))] font-semibold text-white/85 tabular-nums">★ {score(item.rating, t)}</span>
              </span>
            ))}
          </span>
        </button>
      ) : browse.length > 0 ? (
        <button
          type="button"
          onClick={onAll}
          aria-label={t(series ? 'browse.allSeries' : 'browse.allMovies')}
          aria-describedby={`${rankedIds.title} ${rankedIds.note}`}
          className={`${tile} col-span-2 flex items-center gap-[calc(var(--u)*28)] px-[calc(var(--u)*28)] py-[calc(var(--u)*24)]`}
        >
          <span className="flex w-[calc(var(--u)*170)] flex-none flex-col gap-[calc(var(--u)*6)]">
            <span className={label}>{t(series ? 'browse.allSeries' : 'browse.allMovies')}</span>
            <span id={rankedIds.title} className="line-clamp-2 text-[max(17px,calc(var(--u)*26))] leading-tight font-bold tracking-[-0.02em]">
              {t('bento.browseAll')}
            </span>
            <span id={rankedIds.note} className={`${note} text-white/55`}>
              {t('row.meta.titles', { n: items.length })}
            </span>
          </span>
          <span className="flex min-w-0 flex-1 justify-center gap-[calc(var(--u)*16)]">
            {browse.map((item) => (
              <Art
                key={item.key}
                src={item.poster}
                alt=""
                shape="box"
                flat
                className="h-[calc(var(--u)*174)] w-[calc(var(--u)*116)] flex-none rounded-[calc(var(--u)*14)]"
                fallback={posterFallback(item.title)}
              />
            ))}
          </span>
        </button>
      ) : (
        <div className={`${cell} col-span-2`} aria-hidden="true" />
      )}
    </section>
  )
}
