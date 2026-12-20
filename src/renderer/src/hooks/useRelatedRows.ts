import { useMemo } from 'react'
import { useLang, useT } from '@/i18n'
import { useCollection } from './useCollection'
import { useCreatorSeries } from './useCreatorSeries'
import { useDirectorFilms } from './useDirectorFilms'
import { useFinished } from './useFinished'
import { useFranchise } from './useFranchise'
import { categoryLabel, categoryTitles, pickCategory } from '@/lib/categoryRow'
import { collectionPartNames, collectionRow, collectionTitle, type WatchState } from '@/lib/collectionRow'
import { franchiseSource } from '@/lib/franchise'
import { buildRelatedRows, type RelatedCard, type RelatedRowKind } from '@/lib/relatedRows'
import { catalogueFill, rankSimilar } from '@/lib/similarRank'
import { copyKey, groupCopies } from '@/lib/titleCopies'
import type { ProviderIndex } from '@/lib/providerIndex'
import type { Progress, TitleFacts, TmdbDetail, TmdbItem, VodItem } from '@shared/types'

/** What the rows are matched against: the catalogue already loaded, nothing asked of the panel. */
export interface RelatedCatalogue {
  index: ProviderIndex
  /** Films and series as the page may show them: adult entries out until the viewer said they are over 18. */
  pool: readonly VodItem[]
  /** TMDB genres of the provider's best rated titles, read for Home's genre rows (useGenreRails). */
  facts: ReadonlyMap<string, TitleFacts>
}

export interface RelatedRowView {
  kind: RelatedRowKind
  title: string
  meta: string
  cards: RelatedCard[]
}

/** Watched this far, a title counts as finished (store.ts FINISHED_SHARE reads the same). */
const FINISHED_SHARE = 0.96

/**
 * A title page's related rows (lib/relatedRows.ts says which and why), with their titles in the interface's
 * language. Called before any loading branch: `detail` is null until TMDB answers, and nothing is asked then.
 * TMDB requests: the film series (a film in one), the director's films or the creator's series, and the studio's,
 * universe's or channel's titles (when it has a brand, lib/franchise.ts); the similar titles come with the detail
 * and the category and the catalogue fill cost nothing.
 */
export function useRelatedRows(
  detail: TmdbDetail | null,
  /** The page's title at the provider, when it was found there. */
  own: VodItem | null,
  catalogue: RelatedCatalogue,
  progress: readonly Progress[],
  isPlayable: (item: TmdbItem) => boolean
): RelatedRowView[] {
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
  const finished = useFinished(progress)

  /* The catalogue runs to ~11k entries: grouped, filtered and ranked once per catalogue and title, not per render. */
  const copies = useMemo(() => groupCopies(catalogue.pool), [catalogue.pool])
  const ownKey = own ? copyKey(own) : null
  const category = useMemo(() => {
    if (!own || !ownKey) return null
    const groups = [own.group, ...(copies.get(ownKey) ?? []).map((copy) => copy.group)]
    const name = pickCategory(groups)
    return name ? { name, titles: categoryTitles(catalogue.pool, name, own.kind) } : null
  }, [own, ownKey, copies, catalogue.pool])
  const fill = useMemo(
    () => (detail ? catalogueFill(catalogue.pool, catalogue.facts, { kind: detail.kind, genreIds: detail.genreIds ?? [] }) : []),
    [detail, catalogue.pool, catalogue.facts]
  )

  if (!detail) return []

  /* An answer kept from the page before is not this page's: useAsync holds it while the next one loads. */
  const settled = <T,>(state: { data: T[] | null; loading: boolean }): T[] => (state.loading ? [] : (state.data ?? []))
  /* A series' film is also looked for by its number after the first film's name ("Felekten Bir Gece 2"). */
  const partNames = collectionPartNames(settled(collection))
  const keys = new Map<string, string | null>()
  const providerKeyOf = (item: TmdbItem): string | null => {
    const id = `${item.kind}:${item.id}`
    if (keys.has(id)) return keys.get(id) ?? null
    const found = catalogue.index.find(
      [item.title, item.originalTitle, item.catalogueTitle, ...(partNames.get(item.id) ?? [])],
      item.year ? Number(item.year) : null,
      item.kind === 'tv' ? 'series' : 'vod'
    )
    const key = item.id === detail.id && ownKey ? ownKey : found ? copyKey(found) : null
    keys.set(id, key)
    return key
  }

  const playable = (item: TmdbItem): boolean =>
    isPlayable(item) || (partNames.has(item.id) && providerKeyOf(item) !== null)

  const shares = new Map(progress.map((row) => [row.key, row.duration > 0 ? row.position / row.duration : 0]))
  /* A film's state from all of its copies: watching the 4K copy counts for the film. */
  const watchState = (item: TmdbItem): WatchState => {
    const key = providerKeyOf(item)
    const states = (key ? (copies.get(key) ?? []) : []).map((copy): WatchState => {
      const progressKey = `${copy.kind === 'series' ? 'series' : 'vod'}:${copy.id}`
      if (finished.has(progressKey) || (shares.get(progressKey) ?? 0) >= FINISHED_SHARE) return 'finished'
      return (shares.get(progressKey) ?? 0) > 0 ? 'started' : 'none'
    })
    return states.includes('finished') ? 'finished' : states.includes('started') ? 'started' : 'none'
  }

  const rows = buildRelatedRows({
    current: detail,
    ownKeys: ownKey ? [ownKey] : [],
    collection: collectionRow(
      settled(collection),
      detail.id,
      playable,
      watchState
    ),
    person: settled(film ? directorFilms : creatorSeries),
    franchise: settled(franchise),
    category: category?.titles ?? [],
    similar: rankSimilar({ id: detail.id, kind: detail.kind, year: detail.year, genreIds }, detail.recommendations, detail.similar),
    fill,
    isPlayable: playable,
    providerKeyOf
  })

  return rows.map((row) => {
    const inProvider = t('detail.inProvider', { n: row.cards.length })
    switch (row.kind) {
      case 'collection':
        return { ...row, title: collectionTitle(detail.collection?.name ?? '', lang), meta: inProvider }
      case 'person':
        return film
          ? { ...row, title: t('detail.directorFilms'), meta: director?.name ?? inProvider }
          : { ...row, title: t('detail.creatorSeries'), meta: creator?.name ?? inProvider }
      case 'franchise': {
        const name = source?.name ?? ''
        const title = source?.kind === 'universe' ? name : source?.kind === 'network' ? t('detail.networkSeries', { name }) : t('detail.studioFilms', { name })
        return { ...row, title, meta: inProvider }
      }
      case 'category':
        return { ...row, title: t('detail.fromCategory', { name: categoryLabel(category?.name ?? '') }), meta: inProvider }
      case 'similar':
        return { ...row, title: t(film ? 'detail.similarFilms' : 'detail.similarSeries'), meta: inProvider }
    }
  })
}
