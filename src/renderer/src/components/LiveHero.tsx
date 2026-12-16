import { useEffect, useState } from 'react'
import { useT } from '@/i18n'
import { clock } from '@/lib/fmt'
import liveHeroArt from '@/assets/heroes/live-hero.webp'
import { ChannelLogo } from './ChannelLogo'
import type { Channel, EpgEntry } from '@shared/types'

/** How many of the programmes after the one on now the hero lists. */
const UPCOMING = 5
/** Enough for what is on now and the ones after it, with room for a gap in the guide. */
const GUIDE_LIMIT = 10
/** A burst of choices (keyboard arrows) settles before the guide is read. */
const SETTLE_MS = 120
/** How often the progress bar and the time left move on. */
const TICK_MS = 30_000
const MINUTE_MS = 60_000

interface LiveHeroProps {
  channel: Channel
  onPlay: () => void
}

/**
 * The Live TV page's hero, as on the TV (board "03 · Canlı TV"): the chosen channel live, what it shows
 * now and how far in, and the guide's next programmes beside it. Read from the XMLTV guide only, never
 * the panel, so choosing channels costs the line nothing.
 */
export function LiveHero({ channel, onPlay }: LiveHeroProps): React.JSX.Element {
  const t = useT()
  const [guide, setGuide] = useState<{ id: number; entries: EpgEntry[] } | null>(null)
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    let alive = true
    const timer = window.setTimeout(() => {
      window.elembi.iptv
        .guide(channel.id, GUIDE_LIMIT)
        /* A guide that cannot be read reads as no guide, which is what the hero then says. */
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
    <section aria-label={channel.name} className="relative -mt-[var(--header)] shrink-0 overflow-hidden">
      {/* The TV's Live TV picture: a channel has none of its own. */}
      <img src={liveHeroArt} alt="" aria-hidden="true" draggable={false} className="absolute inset-y-0 right-0 h-full w-[80%] object-cover object-[50%_60%]" />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-[linear-gradient(90deg,var(--color-ink)_20%,rgba(8,9,11,.6)_32%,rgba(8,9,11,0)_50%),linear-gradient(0deg,var(--color-ink)_0%,rgba(8,9,11,.7)_22%,rgba(8,9,11,0)_50%),linear-gradient(180deg,rgba(8,9,11,.7)_0%,rgba(8,9,11,0)_20%)]"
      />

      <div className="shell relative flex min-h-[clamp(380px,50vh,520px)] items-end gap-10 px-[var(--pad)] pt-[108px] pb-[clamp(28px,4vh,48px)]">
        <div key={channel.id} className="fadeup flex min-w-0 flex-1 flex-col gap-4">
          <span className="flex items-center gap-3 text-[14px] font-semibold text-white/80">
            <span className="live-badge">
              <i className="h-1.5 w-1.5 rounded-full bg-white" />
              {t('badge.live')}
            </span>
            <span className="truncate">
              {channel.name} · {t('live.channelNumber', { n: channel.num })}
            </span>
          </span>

          <h1 className="line-clamp-2 max-w-[720px] text-[clamp(32px,2.7vw,50px)] leading-[1.08] font-bold tracking-[-0.025em]">
            {current?.title ?? channel.name}
          </h1>

          {current ? (
            <span className="flex flex-wrap items-center gap-3.5 text-[14px] font-medium text-white/70 tabular-nums">
              {clock(current.start)}
              <span
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(progress * 100)}
                aria-label={left}
                className="flex h-1 w-[clamp(140px,12vw,220px)] overflow-hidden rounded-full bg-white/18"
              >
                <span className="rounded-full bg-live" style={{ width: `${progress * 100}%` }} />
              </span>
              {clock(current.stop)} · {left}
            </span>
          ) : entries ? (
            /* Nothing while the guide is read, so a channel with one does not flash "no guide" first. */
            <span className="text-[14px] font-medium text-white/60">{t('guide.none')}</span>
          ) : (
            <span className="h-5" />
          )}

          {current?.description ? (
            <p className="line-clamp-2 max-w-[640px] text-[clamp(14.5px,0.85vw,17px)] leading-[1.5] font-medium text-white/70">
              {current.description}
            </p>
          ) : null}

          <div className="mt-1 flex gap-3">
            <button type="button" onClick={onPlay} className="btn-primary pr-6 pl-5">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M7 4.5v15l12-7.5z" />
              </svg>
              {t('match.watch')}
            </button>
          </div>
        </div>

        <div className="hidden w-[clamp(280px,26vw,420px)] flex-none flex-col gap-3 lg:flex">
          <span className="plate h-[clamp(64px,5vw,92px)] w-[clamp(110px,8.5vw,156px)] self-end p-3">
            <ChannelLogo name={channel.name} logo={channel.logo} size={24} />
          </span>
          {upcoming.length > 0 ? (
            <section aria-label={t('guide.upNext')} className="flex flex-col">
              <span className="mb-1 text-[13px] font-semibold text-tx3">{t('guide.upNext')}</span>
              {upcoming.map((entry) => (
                <div key={`${entry.start}-${entry.title}`} className="flex gap-4 border-b border-white/8 py-2 last:border-b-0">
                  <span className="w-[46px] flex-none text-[14px] font-semibold text-tx3 tabular-nums">{clock(entry.start)}</span>
                  <span className="truncate text-[14.5px] font-medium text-tx2">{entry.title}</span>
                </div>
              ))}
            </section>
          ) : null}
        </div>
      </div>
    </section>
  )
}
