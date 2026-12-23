import { useMemo } from 'react'
import { useLang, useT } from '@/i18n'
import { useCollection } from './useCollection'
import { useCreatorSeries } from './useCreatorSeries'
import { useDirectorFilms } from './useDirectorFilms'
import { useFranchise } from './useFranchise'
import { categoryTitles, pickCategory } from '@/lib/categoryRow'
import { collectionPartNames, collectionRow, collectionTitle, seriesFilm, type SeriesFilm, type WatchState } from '@/lib/collectionRow'
import { franchiseSource } from '@/lib/franchise'
import { buildRelatedRows, type RelatedCard, type RelatedRowKind } from '@/lib/relatedRows'
import { catalogueFill, rankSimilar } from '@/lib/similarRank'
import type { TitleGroups } from '@/lib/titleGroups'
import { FINISHED_SHARE } from '@shared/watched'
import type { ProviderIndex } from '@/lib/providerIndex'
import type { Progress, TitleFacts, TmdbDetail, TmdbItem, VodItem } from '@shared/types'

/** What the rows are matched against: the catalogue already loaded, nothing asked of the panel. */
export interface RelatedCatalogue {
  index: ProviderIndex
  /** Films and series as the page may show them: adult entries out until the viewer said they are over 18. */
  pool: readonly VodItem[]
  /** Which entries are one title, so that it is never shown twice and is watched whichever copy was. */
  groups: TitleGroups
  /** TMDB genres of the provider's best rated titles, read for Home's genre rows (useGenreRails). */
  facts: ReadonlyMap<string, TitleFacts>
}

export interface RelatedRowView {
  kind: RelatedRowKind
  title: string
  cards: RelatedCard[]
}

export interface RelatedRows {
  rows: RelatedRowView[]
  /** The film of the page's film series to put forward ("Önce ilk filmi izle", "Serinin devamı"). */
  seriesFilm: SeriesFilm | null
  /** TMDB's lists are being read for the first time: the page keeps the rows' place meanwhile. */
  isLoading: boolean
}

/**
 * A title page's related rows (lib/relatedRows.ts says which and why), with their titles in the interface's
 * language. Called before any loading branch: `detail` is null until TMDB answers, and nothing is asked then.
 * TMDB requests: the film series (a film in one), the director's films or the creator's series, and the studio's,
 * universe's or channel's titles (when it has a brand, lib/franchise.ts); the similar titles come with the detail
 * and the provider's titles that top them up cost nothing. The rows come together once every list has answered, as on
 * the phones: a title stands in the first row it fits, so a list that came late would move cards between rows. A
 * list TMDB refused is left out and asked again quietly (TITLE_LIST_RETRY); its row joins the others then.
 */
export function useRelatedRows(
  detail: TmdbDetail | null,
  /** The page's title at the provider, when it was found there. */
  own: VodItem | null,
  catalogue: RelatedCatalogue,
  progress: readonly Progress[],
  isPlayable: (item: TmdbItem) => boolean,
  /** Titles watched to the end (useFinished), read by the page: it marks its own film there. */
  finished: ReadonlySet<string>
): RelatedRows {
  const t = useT()
  const lang = useLang()
  const kind = detail?.kind ?? 'movie'
  const film = detail?.kind === 'movie'
  /*
   * Read with a fallback: a main process older than this page (npm run dev reloads the window but keeps the main
   * process running) answers without these fields, and the page must still open, only with fewer rows.
   */
  const genreIds = detail?.genreIds ?? []
  const director = film ? (detail.directors.find((person) => person.job === 'Director') ?? null) : null
  const creator = detail?.kind === 'tv' ? (detail.creators?.[0] ?? null) : null
  const source = detail
    ? franchiseSource(
        { kind: detail.kind, keywordIds: detail.keywordIds ?? [], companies: detail.companies ?? [], tvNetworks: detail.tvNetworks ?? [] },
        lang
      )
    : null

  const collection = useCollection(film ? (detail.collection?.id ?? null) : null)
  const directorFilms = useDirectorFilms(director?.id ?? null)
  const creatorSeries = useCreatorSeries(creator?.id ?? null)
  const franchise = useFranchise(kind, source)

  /* The catalogue runs to ~11k entries: grouped, filtered and ranked once per catalogue and title, not per render. */
  const { pool, groups } = catalogue
  const sameCategory = useMemo(() => {
    const name = own && pickCategory(groups.copies(own).map((copy) => copy.group))
    return own && name ? categoryTitles(pool, name, own.kind, groups) : []
  }, [own, pool, groups])
  const sameGenre = useMemo(
    () => (detail ? catalogueFill(pool, catalogue.facts, { kind: detail.kind, genreIds: detail.genreIds ?? [] }) : []),
    [detail, pool, catalogue.facts]
  )

  if (!detail) return { rows: [], seriesFilm: null, isLoading: false }
  /* An answer kept from the page before is not this page's: useAsync holds it while the next one loads. */
  if ([collection, directorFilms, creatorSeries, franchise].some((list) => list.loading)) return { rows: [], seriesFilm: null, isLoading: true }

  const seriesFilms = collection.data ?? []
  /* A series' film is also looked for by its number after the first film's name ("Felekten Bir Gece 2"). */
  const partNames = collectionPartNames(seriesFilms)
  const entries = new Map<string, VodItem | null>()
  const providerEntryOf = (item: TmdbItem): VodItem | null => {
    if (own && item.id === detail.id) return own
    const id = `${item.kind}:${item.id}`
    const kept = entries.get(id)
    if (kept !== undefined) return kept
    const found = catalogue.index.find(
      [item.title, item.originalTitle, item.catalogueTitle, ...(partNames.get(item.id) ?? [])],
      item.year ? Number(item.year) : null,
      item.kind === 'tv' ? 'series' : 'vod'
    )
    entries.set(id, found)
    return found
  }
  const providerKeyOf = (item: TmdbItem): string | null => {
    const entry = providerEntryOf(item)
    return entry && groups.keyOf(entry)
  }

  const playable = (item: TmdbItem): boolean =>
    isPlayable(item) || (partNames.has(item.id) && providerEntryOf(item) !== null)

  const shares = new Map(progress.map((row) => [row.key, row.duration > 0 ? row.position / row.duration : 0]))
  /* A film's state from all of its copies: watching the 4K copy counts for the film. */
  const watchState = (item: TmdbItem): WatchState => {
    const entry = providerEntryOf(item)
    const states = (entry ? groups.copies(entry) : []).map((copy): WatchState => {
      const progressKey = `${copy.kind === 'series' ? 'series' : 'vod'}:${copy.id}`
      if (finished.has(progressKey) || (shares.get(progressKey) ?? 0) >= FINISHED_SHARE) return 'finished'
      return (shares.get(progressKey) ?? 0) > 0 ? 'started' : 'none'
    })
    return states.includes('finished') ? 'finished' : states.includes('started') ? 'started' : 'none'
  }

  /* The provider can file the page's title twice under names only TMDB joins: the other entry is no similar title. */
  const namesake = catalogue.index.find(
    [detail.title, detail.originalTitle, detail.catalogueTitle],
    detail.year ? Number(detail.year) : null,
    film ? 'vod' : 'series'
  )
  const namesakeKey = namesake && groups.keyOf(namesake)

  const rows = buildRelatedRows({
    current: detail,
    ownKey: own && groups.keyOf(own),
    collection: collectionRow(seriesFilms, detail.id, playable, watchState),
    person: (film ? directorFilms : creatorSeries).data ?? [],
    franchise: franchise.data ?? [],
    similar: rankSimilar({ id: detail.id, kind: detail.kind, year: detail.year, genreIds }, detail.recommendations, detail.similar),
    fill: [...sameGenre, ...sameCategory].filter((item) => groups.keyOf(item) !== namesakeKey),
    isPlayable: playable,
    keyOf: groups.keyOf,
    providerKeyOf
  })

  const views = rows.map((row): RelatedRowView => {
    switch (row.kind) {
      case 'collection':
        return { ...row, title: collectionTitle(detail.collection?.name ?? '', lang) }
      case 'person':
        return film
          ? { ...row, title: t('detail.directorFilms', { name: director?.name ?? '' }) }
          : { ...row, title: t('detail.creatorSeries') }
      case 'franchise': {
        const name = source?.name ?? ''
        const title = source?.kind === 'universe' ? name : source?.kind === 'network' ? t('detail.networkSeries', { name }) : t('detail.studioFilms', { name })
        return { ...row, title }
      }
      case 'similar':
        return { ...row, title: t(film ? 'detail.similarFilms' : 'detail.similarSeries') }
    }
  })
  return { rows: views, seriesFilm: film ? seriesFilm(seriesFilms, detail.id, playable, watchState) : null, isLoading: false }
}
