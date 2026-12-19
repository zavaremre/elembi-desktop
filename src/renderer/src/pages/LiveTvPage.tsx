import { useEffect, useMemo, useRef, useState } from 'react'
import { useT } from '@/i18n'
import { ChannelCard } from '@/components/ChannelCard'
import { LiveHero } from '@/components/LiveHero'
import { NoticeCard } from '@/components/NoticeCard'
import { Row } from '@/components/Row'
import { AdultLockedCard } from '@/components/AdultLockedCard'
import { useAdultGate } from '@/hooks/useAdultGate'
import { adultGroups } from '@/lib/adult'
import { useInfiniteScroll } from '@/hooks/useInfiniteScroll'
import { useRecentGuide } from '@/hooks/useRecentGuide'
import { favoriteKey, type Favorites } from '@/hooks/useFavorites'
import { isNoticeGroup, isRealChannel, isSportChannel } from '@/lib/channels'
import type { Channel, RecentChannel } from '@shared/types'

/** Cards in one row; a longer category ends in "See all" for its full grid. */
const ROW_LIMIT = 30
/** Cards drawn at first in a category's full grid, and added per step as it scrolls. */
const PAGE_SIZE = 60
/** A row is drawn once it comes this close to the window, so a provider's hundreds of rows cost nothing. */
const ROW_MARGIN = '600px 0px'
/** The pointer rests this long on a card before the hero follows it (LivePage.kt HERO_FOLLOW_MS). */
const HERO_FOLLOW_MS = 250

interface Section {
  key: string
  title: string
  channels: Channel[]
  /** An adult group before the over-18 answer: one asking card in place of its channels. */
  locked?: boolean
}

interface LiveTvPageProps {
  channels: Channel[]
  recentChannels: RecentChannel[]
  favorites: Favorites
  loading: boolean
  error: string | null
  onRetry: () => void
  onPlay: (channel: Channel) => void
}

/**
 * The Live TV page as on the TV (apps/tv-android live/LivePage.kt): the channel watched last as the hero,
 * then rows of channel cards: the favourite channels, the sport channels, and one row per provider
 * category, a sport channel not shown again under its category. The hero follows the card the pointer
 * rests on, as it follows focus on the TV; a click plays.
 */
export function LiveTvPage({ channels, recentChannels, favorites, loading, error, onRetry, onPlay }: LiveTvPageProps): React.JSX.Element {
  const t = useT()
  const adult = useAdultGate()
  const hideAdult = !adult.confirmed
  const [group, setGroup] = useState<string | null>(null)
  const [heroId, setHeroId] = useState<number | null>(null)
  const [shown, setShown] = useState(PAGE_SIZE)
  const follow = useRef<number | undefined>(undefined)

  useEffect(() => () => window.clearTimeout(follow.current), [])

  const sections = useMemo((): Section[] => {
    const real = channels.filter((channel) => isRealChannel(channel.name))
    /* Until the over-18 answer an adult channel is in no mixed row; a group of nothing else keeps its row, locked. */
    const lockedGroups = hideAdult ? adultGroups(real) : new Set<string>()
    const shown = hideAdult ? real.filter((channel) => !channel.adult) : real
    const sport = shown.filter(isSportChannel)
    const sportIds = new Set(sport.map((channel) => channel.id))
    const starred = new Set(favorites.rows.filter((row) => row.kind === 'live').map((row) => row.id))
    const byGroup = new Map<string, Channel[]>()
    for (const channel of real) {
      if (sportIds.has(channel.id) || isNoticeGroup(channel.group)) continue
      if (hideAdult && channel.adult && !lockedGroups.has(channel.group)) continue
      const list = byGroup.get(channel.group)
      if (list) list.push(channel)
      else byGroup.set(channel.group, [channel])
    }
    const favourite = shown.filter((channel) => starred.has(channel.id))
    return [
      ...(favourite.length ? [{ key: '\u0000favourites', title: t('live.favouriteChannels'), channels: favourite }] : []),
      ...(sport.length ? [{ key: '\u0000sport', title: t('row.sportChannels'), channels: sport }] : []),
      ...[...byGroup].map(([name, list]) => ({ key: name, title: name || t('live.channels'), channels: list, locked: lockedGroups.has(name) }))
    ]
  }, [channels, favorites.rows, t, hideAdult])

  const last = useMemo(() => {
    const byId = new Map(channels.map((channel) => [channel.id, channel]))
    return (
      recentChannels
        .flatMap((entry) => byId.get(entry.id) ?? [])
        .find((channel) => isRealChannel(channel.name) && !(hideAdult && channel.adult)) ?? null
    )
  }, [channels, recentChannels, hideAdult])

  const hovered = channels.find((channel) => channel.id === heroId)
  const hero =
    (hovered && !(hideAdult && hovered.adult) ? hovered : null) ?? last ?? sections.find((section) => !section.locked)?.channels[0] ?? null
  const heroFavorite = hero ? favorites.has(favoriteKey('live', hero.id)) : false

  const followWith = (channel: Channel): void => {
    window.clearTimeout(follow.current)
    follow.current = window.setTimeout(() => setHeroId(channel.id), HERO_FOLLOW_MS)
  }

  const listed = useMemo(
    () => sections.find((section) => section.key === group && !section.locked)?.channels ?? [],
    [sections, group]
  )
  const hasMore = group !== null && shown < listed.length
  const sentinelRef = useInfiniteScroll({ onMore: () => setShown((n) => n + PAGE_SIZE), enabled: hasMore })

  if (error) {
    return (
      <main className="shell px-[var(--pad)] pt-[12vh]">
        <NoticeCard layout="stacked" icon="offline" title={t('live.errorTitle')} message={error} actions={[{ label: t('common.retry'), onClick: onRetry }]} />
      </main>
    )
  }
  if (loading && channels.length === 0) {
    return (
      <main aria-busy="true" className="shell px-[var(--pad)] pt-8">
        <p className="text-[14px] font-medium text-tx3">{t('search.loading')}</p>
      </main>
    )
  }

  return (
    <>
      <LiveHero
        channel={hero}
        favorite={heroFavorite}
        onPlay={() => hero && onPlay(hero)}
        onToggleFavorite={() => hero && favorites.toggle({ kind: 'live', id: hero.id, title: hero.name, image: hero.logo })}
      />

      <main className="shell relative pb-[calc(var(--u)*96)]">
        {group !== null ? (
          <>
            <div className="flex items-center gap-[calc(var(--u)*12)] px-[var(--pad)] pt-[calc(var(--u)*40)] pb-[calc(var(--u)*20)]">
              <button
                type="button"
                className="chip"
                onClick={() => {
                  setGroup(null)
                  setShown(PAGE_SIZE)
                }}
              >
                {t('live.allCategories')}
              </button>
              <span className="chip is-on" aria-current="true">
                {sections.find((section) => section.key === group)?.title}
              </span>
            </div>
            <ChannelGrid channels={listed.slice(0, shown)} onPlay={onPlay} onHover={followWith} />
          </>
        ) : (
          sections.map((section, index) =>
            section.locked ? (
              <div key={section.key} className="pt-[calc(var(--u)*12)]">
                <Row title={section.title} skeleton="still">
                  <AdultLockedCard count={section.channels.length} onAsk={() => adult.request(() => undefined)} />
                </Row>
              </div>
            ) : (
            <ChannelRow
              key={section.key}
              title={section.title}
              channels={section.channels.slice(0, ROW_LIMIT)}
              eager={index < 2}
              onSeeAll={
                section.channels.length > ROW_LIMIT
                  ? () => {
                      setGroup(section.key)
                      setShown(PAGE_SIZE)
                    }
                  : undefined
              }
              onPlay={onPlay}
              onHover={followWith}
            />
            )
          )
        )}
        <div ref={sentinelRef} className="h-px" aria-hidden="true" />
      </main>
    </>
  )
}

interface ChannelRowProps {
  title: string
  channels: Channel[]
  /** Drawn at once; other rows wait until they come near the window. */
  eager?: boolean
  onSeeAll?: () => void
  onPlay: (channel: Channel) => void
  onHover: (channel: Channel) => void
}

/** One row, 40 below the last (LivePage.kt; 28 of it is the row's own foot). Its cards and their guide are drawn once it nears the window. */
function ChannelRow({ title, channels, eager, onSeeAll, onPlay, onHover }: ChannelRowProps): React.JSX.Element {
  const t = useT()
  const [near, setNear] = useState(Boolean(eager))
  const holder = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const node = holder.current
    if (near || !node) return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) setNear(true)
      },
      { root: document.getElementById('page'), rootMargin: ROW_MARGIN }
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [near])

  return (
    <div ref={holder} className={`pt-[calc(var(--u)*12)] ${near ? '' : 'min-h-[calc(var(--u)*330)]'}`}>
      {near ? (
        <GuidedRow title={title} channels={channels} onSeeAll={onSeeAll} onPlay={onPlay} onHover={onHover} seeAll={t('common.seeAll')} />
      ) : (
        <h2 className="section-title px-[var(--pad)]">{title}</h2>
      )}
    </div>
  )
}

function GuidedRow({ title, channels, seeAll, onSeeAll, onPlay, onHover }: Omit<ChannelRowProps, 'eager'> & { seeAll: string }): React.JSX.Element {
  /* What each card shows now, from the XMLTV guide on disk: never a panel request. */
  const guide = useRecentGuide(channels.map((channel) => channel.id))
  return (
    <Row title={title} skeleton="still" action={onSeeAll ? seeAll : undefined} onAction={onSeeAll}>
      {channels.map((channel) => (
        <ChannelCard
          key={channel.id}
          channel={channel}
          guide={guide.get(channel.id) ?? null}
          onPlay={() => onPlay(channel)}
          onHover={() => onHover(channel)}
        />
      ))}
    </Row>
  )
}

/** A category's full list, as a grid of the same cards. */
function ChannelGrid({ channels, onPlay, onHover }: { channels: Channel[]; onPlay: (channel: Channel) => void; onHover: (channel: Channel) => void }): React.JSX.Element {
  const guide = useRecentGuide(channels.map((channel) => channel.id))
  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(var(--wide-w),1fr))] gap-[calc(var(--u)*20)] px-[var(--pad)]">
      {channels.map((channel) => (
        <ChannelCard
          key={channel.id}
          channel={channel}
          guide={guide.get(channel.id) ?? null}
          layout="grid"
          onPlay={() => onPlay(channel)}
          onHover={() => onHover(channel)}
        />
      ))}
    </div>
  )
}
