import { useEffect, useMemo, useRef, useState } from 'react'
import type { RefObject } from 'react'
import { useLocale, useT } from '@/i18n'
import { AdultLockedCard } from '@/components/AdultLockedCard'
import { ChannelDay } from '@/components/live/ChannelDay'
import { ChannelList } from '@/components/live/ChannelList'
import { GroupList } from '@/components/live/GroupList'
import { LiveTvSkeleton } from '@/components/live/LiveTvSkeleton'
import { PreviewFrame } from '@/components/live/PreviewFrame'
import { ProgrammeDetails } from '@/components/live/ProgrammeDetails'
import { useAdultGate } from '@/hooks/useAdultGate'
import { useChannelDay } from '@/hooks/useChannelDay'
import type { Favorites } from '@/hooks/useFavorites'
import { useLivePreview } from '@/hooks/useLivePreview'
import { useNow } from '@/hooks/useNow'
import type { Playback } from '@/hooks/usePlayback'
import type { PreviewDock } from '@/hooks/usePreviewDock'
import type { Reminders } from '@/hooks/useReminders'
import { useTitleMeta } from '@/hooks/useTitleMeta'
import { firstChannel, liveGroups, openGroup } from '@/lib/liveGroups'
import { programmeFilm } from '@/lib/programmeFilm'
import type { ProviderIndex } from '@/lib/providerIndex'
import { nowNextAt } from '@/lib/recent'
import { regionName, regionNames } from '@/lib/regionName'
import type { Channel, Genre, RecentChannel, VodItem } from '@shared/types'

/** How often the times left and the progress lines move on. */
const CLOCK_MS = 30_000
/** A country's name past this many letters is cut in the groups' column: "ABD" then, though never "BK" for Britain. */
const LONG_COUNTRY = 20

interface LiveTvPageProps {
  /** The group to start with, when another page opened its channels here; else the first one. */
  initialGroup: string | null
  /** The channel to stand on, when a reminder or a card opened the page for its guide. It is not played. */
  initialChannelId: number | null
  channels: Channel[]
  recentChannels: RecentChannel[]
  favorites: Favorites
  /* A failed or held channel list with nothing to show is App's one notice in place of the page (PageProblem). */
  loading: boolean
  playback: Pick<Playback, 'target' | 'mode' | 'previewFull' | 'previewChannel' | 'closePreview' | 'close' | 'tryAnyway'>
  /** Where the player finds the page's preview frame. */
  dock: RefObject<PreviewDock | null>
  reminders: Reminders
  /** The provider's catalogue, to tell which film a programme is. */
  providerIndex: Pick<ProviderIndex, 'findAll'>
  genres: readonly Genre[]
  /** Plays a channel in full. */
  onWatch: (channel: Channel) => void
  onOpenFilm: (film: VodItem) => void
}

/**
 * Live TV as a guide to go through: the groups, the open group's channels with what each shows now, and the picked
 * channel's picture, programme and evening. Opening the page and pointing at things ask the panel for nothing; a
 * picked channel opens the line's one stream, in the page's frame (useLivePreview).
 */
export function LiveTvPage(props: LiveTvPageProps): React.JSX.Element {
  const { initialGroup, initialChannelId, channels, recentChannels, favorites, loading, playback, dock, reminders, providerIndex, genres, onWatch, onOpenFilm } = props
  const t = useT()
  const locale = useLocale()
  const adult = useAdultGate()
  const now = useNow(CLOCK_MS)
  const titleMeta = useTitleMeta(genres)
  const preview = useLivePreview(playback, onWatch)
  const [openKey, setOpenKey] = useState(initialGroup)
  const [pickedId, setPickedId] = useState(initialChannelId)

  /* Thousands of channels: sorted into groups only when one of these changes, not on every tick of the clock. */
  const groups = useMemo(() => {
    const regions = regionNames(locale)
    const shortRegions = regionNames(locale, 'short')
    const country = (code: string): string | null => {
      const name = regionName(regions, code)
      return name && name.length > LONG_COUNTRY ? (regionName(shortRegions, code) ?? name) : name
    }
    return liveGroups({
      channels,
      favouriteIds: new Set(favorites.rows.filter((row) => row.kind === 'live').map((row) => row.id)),
      recentIds: recentChannels.map((entry) => entry.id),
      hideAdult: !adult.confirmed,
      labels: {
        favourites: t('fav.title'),
        recent: t('live.recent'),
        sport: t('nav.sports'),
        unnamed: t('live.channels'),
        /* A panel's "AR" is the Arabic channels, not Argentina's. */
        country: (code) => (code === 'ar' ? t('live.arabic') : country(code))
      }
    })
  }, [channels, favorites.rows, recentChannels, adult.confirmed, locale, t])

  const visible = useMemo(
    () => new Map([...groups.home, ...groups.foreign].filter((group) => !group.isLocked).flatMap((group) => group.channels.map((channel) => [channel.id, channel]))),
    [groups]
  )
  /* Nothing picked, or its channel is gone: the channel in the small window, else the one watched last, else the first one. */
  const playingId = playback.target?.kind === 'live' ? playback.target.id : null
  const selected = visible.get(pickedId ?? -1) ?? visible.get(playingId ?? -1) ?? firstChannel(groups)
  const group = openGroup(groups, openKey, selected?.id ?? null)
  const entries = useChannelDay(selected?.id ?? null, now)

  const isFull = playback.target !== null && playback.mode === 'full'
  const focused = useRef<HTMLElement | null>(null)
  /* The page is inert under the full player; coming back, the keyboard goes on from where it was. */
  useEffect(() => {
    if (!isFull) return
    return () => focused.current?.focus({ preventScroll: true })
  }, [isFull])

  if (loading && channels.length === 0) return <LiveTvSkeleton />
  if (!group || (!selected && !group.isLocked)) {
    return (
      <main className="shell px-[var(--pad)] pt-3">
        <h1 className="live-heading">{t('nav.live')}</h1>
        <p className="mt-3 text-14 text-tx2">{t('live.empty')}</p>
      </main>
    )
  }

  const pick = (channel: Channel): void => {
    setPickedId(channel.id)
    preview.pick(channel)
  }
  const watch = (channel: Channel): void => {
    setPickedId(channel.id)
    preview.watch(channel)
  }

  const programme = selected && !selected.adult ? nowNextAt(entries ?? [], now).now : null
  const film = programme ? programmeFilm(programme, providerIndex) : null
  const held = playback.previewFull && playback.previewFull.channelId === selected?.id ? playback.previewFull : null

  return (
    <main inert={isFull} onFocus={(event) => (focused.current = event.target)} className="live-page shell">
      <GroupList groups={groups} openKey={group.key} onOpen={setOpenKey} />

      <div className="live-panel">
        {group.isLocked ? (
          <AdultLockedCard count={group.channels.length} onAsk={() => adult.request(() => undefined)} />
        ) : (
          <ChannelList key={group.key} group={group} selectedId={selected?.id ?? null} now={now} onPick={pick} onWatch={watch} />
        )}
      </div>

      {selected ? (
        <div className="flex min-h-0 min-w-0 flex-col">
          <PreviewFrame
            channelId={selected.id}
            channelName={selected.name}
            dock={dock}
            isPlaying={playback.mode === 'preview' && preview.isPlaying(selected.id)}
            isWaiting={preview.waitingId === selected.id}
            held={held}
            onStart={() => pick(selected)}
            onRetry={playback.tryAnyway}
          />
          <div key={selected.id} className="live-scroll live-details">
            <ProgrammeDetails
              channel={selected}
              entries={entries}
              now={now}
              filmMeta={film ? titleMeta(film) : null}
              isFavorite={favorites.has({ kind: 'live', id: selected.id })}
              onToggleFavorite={() => favorites.toggle({ kind: 'live', id: selected.id, title: selected.name, image: selected.logo })}
              onWatch={() => watch(selected)}
              onOpenFilm={film ? () => onOpenFilm(film) : null}
            />
            {entries ? <ChannelDay channel={selected} entries={entries} now={now} reminders={reminders} /> : null}
          </div>
        </div>
      ) : null}
    </main>
  )
}
