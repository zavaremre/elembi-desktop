import { useMemo, useState } from 'react'
import { useT } from '@/i18n'
import { LiveCategoryItem } from '@/components/LiveCategoryItem'
import { LiveChannelDetail } from '@/components/LiveChannelDetail'
import { LiveChannelRow } from '@/components/LiveChannelRow'
import { useInfiniteScroll } from '@/hooks/useInfiniteScroll'
import { isNoticeGroup } from '@/lib/channels'
import type { Channel } from '@shared/types'

/**
 * Channels drawn at first, and added per step as the list scrolls. A provider
 * lists thousands, and a button per channel up front held the page for a
 * second on opening.
 */
const PAGE_SIZE = 120
/** The middle column scrolls on its own, so the sentinel watches it, not the page. */
const CHANNEL_LIST_ID = 'live-channels'

interface Category {
  key: string
  group: string | null
  label: string
  count: number
}

interface LiveTvPageProps {
  channels: Channel[]
  loading: boolean
  error: string | null
  onPlay: (channel: Channel) => void
}

/** Moves keyboard focus to the previous or next row of a list on the arrow keys. */
function handleArrows(event: React.KeyboardEvent<HTMLElement>): void {
  if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
  const rows = [...event.currentTarget.querySelectorAll<HTMLButtonElement>('button')]
  const at = rows.indexOf(document.activeElement as HTMLButtonElement)
  if (at === -1) return
  event.preventDefault()
  rows[at + (event.key === 'ArrowDown' ? 1 : -1)]?.focus()
}

/**
 * The Live TV page as on the TV: three columns, the categories, the channels
 * of the one chosen, and the guide of the channel the pointer rests on. The
 * grid of logo cards it replaces drew each logo as large as its card, with
 * what was on in small print under it, and a page of logos read as noise.
 */
export function LiveTvPage({ channels, loading, error, onPlay }: LiveTvPageProps): React.JSX.Element {
  const t = useT()
  const [group, setGroup] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [previewId, setPreviewId] = useState<number | null>(null)
  const [shown, setShown] = useState(PAGE_SIZE)
  const format = (n: number): string => n.toLocaleString(t('locale'))

  /* In the provider's own order, which is how its panel and every other
     player list them. The provider's notice group ("info": its account
     details) is no category to browse; its entries stay under "all". */
  const categories = useMemo((): Category[] => {
    const counts = new Map<string, number>()
    for (const channel of channels) {
      if (!isNoticeGroup(channel.group)) counts.set(channel.group, (counts.get(channel.group) ?? 0) + 1)
    }
    return [
      { key: 'all', group: null, label: t('live.all'), count: channels.length },
      ...[...counts].map(([name, count]) => ({ key: `group-${name}`, group: name, label: name || '—', count }))
    ]
  }, [channels, t])

  const listed = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase('tr-TR')
    return channels.filter(
      (channel) =>
        (group === null || channel.group === group) &&
        (!needle || channel.name.toLocaleLowerCase('tr-TR').includes(needle) || String(channel.num) === needle)
    )
  }, [channels, group, query])

  const current = categories.find((category) => category.group === group) ?? categories[0]
  const preview = listed.find((channel) => channel.id === previewId) ?? listed[0] ?? null
  const hasMore = shown < listed.length
  const sentinelRef = useInfiniteScroll({
    onMore: () => setShown((n) => n + PAGE_SIZE),
    enabled: hasMore,
    rootId: CHANNEL_LIST_ID
  })

  /* A new list starts at its top and at its first page. */
  const choose = (next: string | null): void => {
    setGroup(next)
    setPreviewId(null)
    setShown(PAGE_SIZE)
    document.getElementById(CHANNEL_LIST_ID)?.scrollTo({ top: 0 })
  }

  const label = (text: string): React.JSX.Element => (
    <span className="block h-[34px] truncate text-[10.5px] font-semibold tracking-[0.14em] text-tx3 uppercase">{text}</span>
  )

  if (error) {
    return <p className="shell px-[var(--pad)] pt-8 text-[14px] text-live">{error}</p>
  }
  if (loading && channels.length === 0) {
    return <p className="shell mono px-[var(--pad)] pt-8 text-[12px] tracking-[0.12em] text-acc uppercase">{t('search.loading')}</p>
  }

  return (
    <main className="shell flex h-[calc(100dvh-66px)] gap-7 px-[var(--pad)] pt-9">
      <nav className="flex w-[clamp(180px,17vw,250px)] flex-none flex-col" aria-label={t('browse.category')}>
        {label(t('browse.category'))}
        <div className="scroll-y -mx-1 flex min-h-0 flex-1 flex-col gap-0.5 px-1 pb-6" onKeyDown={handleArrows}>
          {categories.map((category) => (
            <LiveCategoryItem
              key={category.key}
              label={category.label}
              count={format(category.count)}
              selected={category.key === current.key}
              onSelect={() => choose(category.group)}
            />
          ))}
        </div>
      </nav>

      <span className="mb-10 w-px flex-none bg-line" aria-hidden="true" />

      <section className="flex w-[clamp(280px,29vw,420px)] flex-none flex-col" aria-label={current.label}>
        {label(`${current.label} · ${t('live.channelCount', { n: format(listed.length) })}`)}
        <input
          type="search"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value)
            setPreviewId(null)
            setShown(PAGE_SIZE)
          }}
          placeholder={t('browse.searchChannel')}
          aria-label={t('browse.searchChannel')}
          className="mb-3 h-10 flex-none rounded-[10px] border border-line bg-white/5 px-3.5 text-[14px] text-tx placeholder:text-tx3 focus:border-acc/50 focus:outline-none"
        />
        <div id={CHANNEL_LIST_ID} className="scroll-y -mx-1 flex min-h-0 flex-1 flex-col gap-1 px-1 pb-6" onKeyDown={handleArrows}>
          {listed.length === 0 ? (
            <p className="px-3 pt-2 text-[14px] text-tx3">{t('browse.none')}</p>
          ) : (
            listed.slice(0, shown).map((channel) => (
              <LiveChannelRow
                key={channel.id}
                channel={channel}
                active={channel.id === preview?.id}
                onPreview={() => setPreviewId(channel.id)}
                onPlay={() => onPlay(channel)}
              />
            ))
          )}
          <div ref={sentinelRef} className="h-px flex-none" aria-hidden="true" />
        </div>
      </section>

      <span className="mb-10 w-px flex-none bg-line" aria-hidden="true" />

      <section className="scroll-y min-w-0 flex-1 pt-[34px] pb-6" aria-label={preview?.name}>
        {preview ? <LiveChannelDetail channel={preview} onPlay={() => onPlay(preview)} /> : null}
      </section>
    </main>
  )
}
