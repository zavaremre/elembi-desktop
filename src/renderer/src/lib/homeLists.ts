import { recentlyAdded } from './fresh'
import type { Platform } from './platforms'
import type { RecentEntry } from './recent'
import type { TitleGroups } from './titleGroups'
import type { Translate } from '@/i18n'
import type { ListView } from '@/pages/ListPage'
import type { TrendingPerson, VodItem } from '@shared/types'

/*
 * The whole lists behind the home rows' "See all": each is what the app already holds, so opening one asks
 * nobody anything. The rows that already had a page of their own (popular titles, favourites, genres, live
 * matches) open that instead.
 */

const HOME_LISTS = ['history', 'platforms', 'new-episodes', 'new-titles', 'people'] as const

export type HomeList = (typeof HOME_LISTS)[number]

export const isHomeList = (id: string | null): id is HomeList => HOME_LISTS.some((list) => list === id)

export interface HomeListSources {
  watched: RecentEntry[]
  /** The viewer keeps a watch history; without one its page says so. */
  isHistoryKept: boolean
  platforms: Platform[]
  vod: VodItem[]
  series: VodItem[]
  groups: TitleGroups
  people: TrendingPerson[]
}

/** The list page a home row opens, under the row's own name. */
export function homeListView(list: HomeList, sources: HomeListSources, t: Translate): ListView {
  if (list === 'history') {
    const items = sources.watched
    return {
      kind: 'history',
      title: t('row.continue'),
      meta: items.length > 0 ? t('common.count.items', { n: items.length }) : undefined,
      empty: t(sources.isHistoryKept ? 'history.empty' : 'history.emptyOff'),
      items
    }
  }
  if (list === 'platforms') {
    const items = sources.platforms
    return { kind: 'platforms', title: t('home.platforms'), meta: t('home.platforms.count', { n: items.length }), items }
  }
  if (list === 'people') {
    return { kind: 'people', title: t('row.people'), meta: t('row.tagline.week'), items: sources.people }
  }
  const isMixed = list === 'new-titles'
  const items = recentlyAdded(isMixed ? sources.vod : [], sources.series, sources.groups, { limit: Infinity })
  return {
    kind: 'provider',
    note: 'added',
    isMixed,
    title: t(isMixed ? 'home.fresh' : 'home.newEpisodes'),
    meta: [t(isMixed ? 'home.fresh.tagline' : 'home.newEpisodes.meta'), t('row.meta.titles', { n: items.length })].join(' · '),
    items
  }
}
