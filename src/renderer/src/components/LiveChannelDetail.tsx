import { useEffect, useState } from 'react'
import { useT } from '@/i18n'
import { clock } from '@/lib/fmt'
import { ChannelLogo } from './ChannelLogo'
import type { Channel, EpgEntry } from '@shared/types'

/** How many of the programmes after the one on now the column lists. */
const UPCOMING = 6
/** Enough for what is on now and the six after it, with room for a gap in the guide. */
const GUIDE_LIMIT = 10
/**
 * The pointer crosses several rows on its way to the one it stops at; asking
 * only once it has rested this long keeps those from each sending a request.
 */
const SETTLE_MS = 120
/** How often the progress bar and the time left move on. */
const TICK_MS = 30_000
const MINUTE_MS = 60_000

/**
 * The Live TV page's third column: the channel, what it shows now with how far
 * it has run, and what follows. Read from the XMLTV guide only, never the
 * panel: the column follows the pointer down the list, and a panel request per
 * channel passed is the rate that gets an address banned.
 */
export function LiveChannelDetail({ channel, onPlay }: { channel: Channel; onPlay: () => void }): React.JSX.Element {
  const t = useT()
  const [guide, setGuide] = useState<{ id: number; entries: EpgEntry[] } | null>(null)
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    let alive = true
    const timer = window.setTimeout(() => {
      window.elembi.iptv
        .guide(channel.id, GUIDE_LIMIT)
        /* A guide that cannot be read reads as no guide, which is what the
           column then says; there is nothing more useful to show. */
        .catch(() => [])
        .then((entries) => {
          if (alive) setGuide({ id: channel.id, entries })
        })
    }, SETTLE_MS)
    return () => {
      alive = false
      window.clearTimeout(timer)
    }
  }, [channel.id])

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), TICK_MS)
    return () => window.clearInterval(timer)
  }, [])

  /* Another channel's programmes are never shown under this one's name. */
  const entries = guide?.id === channel.id ? guide.entries : null
  const current = entries?.find((entry) => entry.start <= now && entry.stop > now) ?? null
  const upcoming = (entries ?? []).filter((entry) => entry.start >= (current?.stop ?? now)).slice(0, UPCOMING)
  const progress = current ? (now - current.start) / (current.stop - current.start) : 0
  const leftMinutes = current ? Math.max(1, Math.round((current.stop - now) / MINUTE_MS)) : 0
  const left =
    leftMinutes >= 60
      ? t('time.leftHm', { h: Math.floor(leftMinutes / 60), m: leftMinutes % 60 })
      : t('time.leftM', { m: leftMinutes })

  return (
    <div className="flex flex-col gap-[18px]">
      <div className="flex items-center gap-4">
        <span className="flex h-[92px] w-[144px] flex-none items-center justify-center overflow-hidden rounded-[14px] bg-plate px-5 py-4">
          <ChannelLogo name={channel.name} logo={channel.logo} size={28} />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <h2 className="truncate font-disp text-[24px] font-extrabold">{channel.name}</h2>
          <p className="truncate text-[12.5px] text-tx3">
            {t('live.channelNumber', { n: channel.num })} · {channel.group}
          </p>
        </div>
        <button
          type="button"
          onClick={onPlay}
          className="flex h-[42px] flex-none items-center gap-2 rounded-[12px] bg-tx px-5 text-[14px] font-bold text-ink"
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M7 4.5v15l13-7.5z" />
          </svg>
          {t('common.play')}
        </button>
      </div>

      {current ? (
        <section className="flex flex-col gap-2.5 rounded-[16px] border border-line bg-ink2 p-5" aria-label={t('guide.now', { time: clock(current.start) })}>
          <div className="flex items-center gap-2">
            <i className="h-[7px] w-[7px] rounded-full bg-live" aria-hidden="true" />
            <span className="text-[10.5px] font-semibold tracking-[0.14em] text-tx3 uppercase">
              {t('guide.now', { time: clock(current.start) })}
            </span>
          </div>
          <h3 className="line-clamp-2 font-disp text-[26px] leading-tight font-extrabold">{current.title}</h3>
          <p className="text-[13px] text-tx2 tabular-nums">
            {clock(current.start)}–{clock(current.stop)} · {left}
          </p>
          <div
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(progress * 100)}
            className="h-[3px] overflow-hidden rounded-full bg-white/15"
          >
            <i className="block h-full bg-acc" style={{ width: `${progress * 100}%` }} />
          </div>
          {current.description ? (
            <p className="line-clamp-3 text-[13px] leading-[1.5] text-tx2">{current.description}</p>
          ) : null}
        </section>
      ) : entries ? (
        /* Nothing while the guide is read, so a channel with one does not
           flash "no guide" first. */
        <p className="text-[14px] text-tx3">{t('guide.none')}</p>
      ) : null}

      {upcoming.length > 0 ? (
        <section className="flex flex-col gap-0.5" aria-label={t('guide.upNext')}>
          <span className="text-[10.5px] font-semibold tracking-[0.14em] text-tx3 uppercase">{t('guide.upNext')}</span>
          {upcoming.map((entry) => (
            <div key={`${entry.start}-${entry.title}`} className="flex gap-[18px] border-b border-line py-2.5">
              <span className="w-[52px] flex-none text-[13.5px] font-bold text-tx3 tabular-nums">{clock(entry.start)}</span>
              <span className="truncate text-[14.5px] font-semibold text-tx2">{entry.title}</span>
            </div>
          ))}
        </section>
      ) : null}
    </div>
  )
}
