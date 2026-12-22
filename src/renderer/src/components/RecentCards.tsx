import { useCallback, useState } from 'react'
import { useT } from '@/i18n'
import { CardMenu, type CardMenuItem } from './CardMenu'
import { ContinueCard } from './ContinueCard'
import { RecentChannelCard } from './RecentChannelCard'
import { favoriteKey, type Favorites } from '@/hooks/useFavorites'
import { useRecentGuide } from '@/hooks/useRecentGuide'
import { isFinished } from '@shared/watched'
import { titleWithoutYear } from '@shared/title'
import type { CardLayout } from './PosterCard'
import type { RecentEntry } from '@/lib/recent'
import type { Channel, Favorite, Progress, VodItem } from '@shared/types'

/** What a card of the watch history can do, from the card itself or from its menu (the phones' long press). */
export interface RecentActions {
  onPlayProgress: (item: Progress) => void
  onPlayChannel: (channel: Channel) => void
  /** The title's own page at the provider. */
  onOpenVod: (item: VodItem) => void
  onForgetProgress: (key: string) => void
  onMarkWatched: (key: string) => void
  onForgetRecentChannel: (id: number) => void
}

interface RecentCardsProps {
  entries: RecentEntry[]
  layout?: CardLayout
  /** The provider's films and series, to find a title's own page. */
  vod: VodItem[]
  series: VodItem[]
  favorites: Favorites
  actions: RecentActions
}

interface OpenMenu {
  label: string
  items: CardMenuItem[]
  at: { x: number; y: number }
  origin: HTMLElement
}

/**
 * The channels and titles watched, with their menu: the row on Home and the page behind its "See all". A title
 * watched to the end, which only the page lists, plays from its start again and cannot be marked as seen twice.
 */
export function RecentCards({ entries, layout = 'rail', vod, series, favorites, actions }: RecentCardsProps): React.JSX.Element {
  const t = useT()
  const [menu, setMenu] = useState<OpenMenu | null>(null)
  const guide = useRecentGuide(entries.flatMap((entry) => (entry.kind === 'channel' ? [entry.channel.id] : [])))
  const closeMenu = useCallback(() => {
    setMenu((open) => {
      /* Back to the card it came from, as a menu does; after this render, so the card is still there. */
      if (open) window.requestAnimationFrame(() => open.origin.isConnected && open.origin.focus())
      return null
    })
  }, [])

  /* The provider's own page for a title in the row: a film by its id, a series by its name (progress keeps the episode). */
  const pageFor = (item: Progress): VodItem | null =>
    (item.kind === 'vod' ? vod.find((film) => film.id === item.id) : series.find((show) => show.name === item.title)) ?? null

  const favoriteItem = (kind: Favorite['kind'], id: number, title: string, image: string | null): CardMenuItem => ({
    key: 'favorite',
    label: t(favorites.has(favoriteKey(kind, id)) ? 'fav.remove' : 'fav.add'),
    run: () => favorites.toggle({ kind, id, title, image })
  })

  const play = (item: Progress): void => actions.onPlayProgress(isFinished(item) ? { ...item, position: 0 } : item)

  /** The phones' set (useCardActions.ts): play, details, favourite, and out of the row; plus counting it as seen. */
  const openProgressMenu = (item: Progress, at: OpenMenu['at'], origin: HTMLElement): void => {
    const page = pageFor(item)
    const isSeen = isFinished(item)
    const items: CardMenuItem[] = [{ key: 'play', label: t(isSeen ? 'common.play' : 'common.resume'), run: () => play(item) }]
    if (page) {
      items.push(
        { key: 'details', label: t('hero.details'), run: () => actions.onOpenVod(page) },
        favoriteItem(page.kind === 'series' ? 'series' : 'vod', page.id, page.name, page.cover)
      )
    }
    if (!isSeen) items.push({ key: 'watched', label: t('menu.markWatched'), run: () => actions.onMarkWatched(item.key) })
    items.push({ key: 'forget', label: t('menu.removeRecent'), danger: true, run: () => actions.onForgetProgress(item.key) })
    setMenu({ label: t('menu.cardOptions', { name: titleWithoutYear(item.title) }), items, at, origin })
  }

  const openChannelMenu = (channel: Channel, at: OpenMenu['at'], origin: HTMLElement): void =>
    setMenu({
      label: t('menu.cardOptions', { name: channel.name }),
      items: [
        { key: 'play', label: t('common.play'), run: () => actions.onPlayChannel(channel) },
        favoriteItem('live', channel.id, channel.name, channel.logo),
        { key: 'forget', label: t('menu.removeRecent'), danger: true, run: () => actions.onForgetRecentChannel(channel.id) }
      ],
      at,
      origin
    })

  return (
    <>
      {entries.map((entry) =>
        entry.kind === 'channel' ? (
          <RecentChannelCard
            key={entry.key}
            channel={entry.channel}
            guide={guide.get(entry.channel.id) ?? null}
            layout={layout}
            onPlay={() => actions.onPlayChannel(entry.channel)}
            onMenu={(at, origin) => openChannelMenu(entry.channel, at, origin)}
          />
        ) : (
          <ContinueCard
            key={entry.key}
            item={entry.progress}
            layout={layout}
            onPlay={() => play(entry.progress)}
            onMenu={(at, origin) => openProgressMenu(entry.progress, at, origin)}
          />
        )
      )}
      {menu ? <CardMenu label={menu.label} items={menu.items} at={menu.at} onClose={closeMenu} /> : null}
    </>
  )
}
