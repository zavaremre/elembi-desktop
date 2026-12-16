import { useEffect, useMemo, useRef, useState } from 'react'
import { useT } from '@/i18n'
import { ChannelCard } from '@/components/ChannelCard'
import { LiveHero } from '@/components/LiveHero'
import { NoticeCard } from '@/components/NoticeCard'
import { Row } from '@/components/Row'
import { useInfiniteScroll } from '@/hooks/useInfiniteScroll'
import { useRecentGuide } from '@/hooks/useRecentGuide'
import { isNoticeGroup } from '@/lib/channels'
import type { Channel, RecentChannel } from '@shared/types'

/** Cards in one category's row; the rest are a click away in its full list. */
const ROW_LIMIT = 24
/** Cards drawn at first in a full list or a search, and added per step as it scrolls. */
const PAGE_SIZE = 60
/** The last channels watched, as the TV's first row. */
const RECENT_LIMIT = 12
/** A row is drawn once it comes this close to the window, so a provider's hundreds of rows cost nothing. */
const ROW_MARGIN = '600px 0px'

interface Category {
  group: string
  label: string
  channels: Channel[]
}

interface LiveTvPageProps {
  channels: Channel[]
  recentChannels: RecentChannel[]
  loading: boolean
  error: string | null
  onRetry: () => void
  onPlay: (channel: Channel) => void
}

/**
 * The Live TV page as on the TV (elembi-mobile apps/native/src/tv/TvChannelBrowser.tsx): a hero with what
 * the chosen channel shows now and its guide, then calm rows of channel cards, the last watched first and
 * then one row per provider category. A card plays; its calendar button puts its guide in the hero.
 * Searching or opening a category's full list swaps the rows for a grid.
 */
export function LiveTvPage({ channels, recentChannels, loading, error, onRetry, onPlay }: LiveTvPageProps): React.JSX.Element {
  const t = useT()
  const [group, setGroup] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [chosenId, setChosenId] = useState<number | null>(null)
  const [shown, setShown] = useState(PAGE_SIZE)
  const format = (n: number): string => n.toLocaleString(t('locale'))

  /* In the provider's own order. The provider's notice group ("info": its account details) is no
     category to browse. */
  const categories = useMemo((): Category[] => {
    const byGroup = new Map<string, Channel[]>()
    for (const channel of channels) {
      if (isNoticeGroup(channel.group)) continue
      const list = byGroup.get(channel.group)
      if (list) list.push(channel)
      else byGroup.set(channel.group, [channel])
    }
    return [...byGroup].map(([name, list]) => ({ group: name, label: name || '—', channels: list }))
  }, [channels])

  const recent = useMemo(() => {
    const byId = new Map(channels.map((channel) => [channel.id, channel]))
    return recentChannels.flatMap((entry) => byId.get(entry.id) ?? []).slice(0, RECENT_LIMIT)
  }, [channels, recentChannels])

  const needle = query.trim().toLocaleLowerCase('tr-TR')
  const listing = needle !== '' || group !== null
  const listed = useMemo(
    () =>
      listing
        ? channels.filter(
            (channel) =>
              (group === null || channel.group === group) &&
              (!needle || channel.name.toLocaleLowerCase('tr-TR').includes(needle) || String(channel.num) === needle)
          )
        : [],
    [channels, group, needle, listing]
  )

  const chosen = channels.find((channel) => channel.id === chosenId) ?? recent[0] ?? channels[0] ?? null
  const hasMore = listing && shown < listed.length
  const sentinelRef = useInfiniteScroll({ onMore: () => setShown((n) => n + PAGE_SIZE), enabled: hasMore })

  const showGuide = (channel: Channel): void => {
    setChosenId(channel.id)
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    document.getElementById('page')?.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' })
  }

  const openGroup = (next: string | null): void => {
    setGroup(next)
    setShown(PAGE_SIZE)
  }

  if (error) {
    return (
      <main className="shell px-[var(--pad)] pt-10">
        <NoticeCard icon="offline" title={t('live.errorTitle')} message={error} actions={[{ label: t('common.retry'), onClick: onRetry }]} />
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
      {chosen ? <LiveHero channel={chosen} onPlay={() => onPlay(chosen)} /> : null}

      <main className="shell relative pb-24">
        <div className="flex flex-wrap items-center gap-3 px-[var(--pad)] pb-8">
          <label className="relative flex h-11 w-[min(360px,100%)] items-center">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="pointer-events-none absolute left-4 text-tx3" aria-hidden="true">
              <circle cx="11" cy="11" r="7" />
              <path d="M20 20l-4-4" />
            </svg>
            <input
              type="search"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value)
                setShown(PAGE_SIZE)
              }}
              placeholder={t('browse.searchChannel')}
              aria-label={t('browse.searchChannel')}
              className="h-full w-full rounded-full border border-white/14 bg-white/8 pr-4 pl-11 text-[15px] font-medium text-tx placeholder:text-tx3 focus:border-white/40 focus:outline-none"
            />
          </label>
          {group !== null ? (
            <>
              <button type="button" className="chip" onClick={() => openGroup(null)}>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" aria-hidden="true">
                  <path d="m15 6-6 6 6 6" />
                </svg>
                {t('live.allCategories')}
              </button>
              <span className="chip is-on" aria-current="true">
                {group || '—'}
              </span>
            </>
          ) : null}
          <span className="ml-auto text-[13.5px] font-medium text-tx3 tabular-nums">
            {t('live.channelCount', { n: format(listing ? listed.length : channels.length) })}
          </span>
        </div>

        {listing ? (
          listed.length === 0 ? (
            <p className="px-[var(--pad)] text-[14.5px] font-medium text-tx3">{t('browse.none')}</p>
          ) : (
            <ChannelGrid channels={listed.slice(0, shown)} onPlay={onPlay} onShowGuide={showGuide} />
          )
        ) : (
          <>
            {recent.length > 0 ? (
              <ChannelRow title={t('live.recent')} channels={recent} onPlay={onPlay} onShowGuide={showGuide} eager />
            ) : null}
            {categories.map((category) => (
              <ChannelRow
                key={category.group}
                title={category.label}
                meta={format(category.channels.length)}
                channels={category.channels.slice(0, ROW_LIMIT)}
                onSeeAll={category.channels.length > ROW_LIMIT ? () => openGroup(category.group) : undefined}
                onPlay={onPlay}
                onShowGuide={showGuide}
              />
            ))}
          </>
        )}
        <div ref={sentinelRef} className="h-px" aria-hidden="true" />
      </main>
    </>
  )
}

interface ChannelRowProps {
  title: string
  meta?: string
  channels: Channel[]
  /** Drawn at once; other rows wait until they come near the window. */
  eager?: boolean
  onSeeAll?: () => void
  onPlay: (channel: Channel) => void
  onShowGuide: (channel: Channel) => void
}

/** One category's row. Its cards and their guide are only drawn once the row nears the window. */
function ChannelRow({ title, meta, channels, eager, onSeeAll, onPlay, onShowGuide }: ChannelRowProps): React.JSX.Element {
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
    <div ref={holder} className={near ? undefined : 'min-h-[clamp(200px,15vw,300px)]'}>
      {near ? (
        <GuidedRow title={title} meta={meta} channels={channels} onSeeAll={onSeeAll} onPlay={onPlay} onShowGuide={onShowGuide} seeAll={t('common.seeAll')} />
      ) : (
        <h2 className="section-title px-[var(--pad)]">{title}</h2>
      )}
    </div>
  )
}

function GuidedRow({
  title,
  meta,
  channels,
  seeAll,
  onSeeAll,
  onPlay,
  onShowGuide
}: Omit<ChannelRowProps, 'eager'> & { seeAll: string }): React.JSX.Element {
  /* What each card shows now, from the XMLTV guide on disk: never a panel request. */
  const guide = useRecentGuide(channels.map((channel) => channel.id))
  return (
    <Row title={title} meta={meta} skeleton="still" action={onSeeAll ? seeAll : undefined} onAction={onSeeAll}>
      {channels.map((channel) => (
        <ChannelCard
          key={channel.id}
          channel={channel}
          guide={guide.get(channel.id) ?? null}
          onPlay={() => onPlay(channel)}
          onShowGuide={() => onShowGuide(channel)}
        />
      ))}
    </Row>
  )
}

/** A search's or a category's channels, as a grid of the same cards. */
function ChannelGrid({
  channels,
  onPlay,
  onShowGuide
}: {
  channels: Channel[]
  onPlay: (channel: Channel) => void
  onShowGuide: (channel: Channel) => void
}): React.JSX.Element {
  const guide = useRecentGuide(channels.map((channel) => channel.id))
  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(250px,1fr))] gap-4 px-[var(--pad)] min-[1800px]:grid-cols-[repeat(auto-fill,minmax(320px,1fr))]">
      {channels.map((channel) => (
        <ChannelCard
          key={channel.id}
          channel={channel}
          guide={guide.get(channel.id) ?? null}
          layout="grid"
          onPlay={() => onPlay(channel)}
          onShowGuide={() => onShowGuide(channel)}
        />
      ))}
    </div>
  )
}
