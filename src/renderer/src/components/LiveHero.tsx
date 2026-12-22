import { useEffect, useState } from 'react'
import { useT } from '@/i18n'
import { clock } from '@/lib/fmt'
import liveHeroArt from '@/assets/heroes/live-hero.webp'
import type { Channel, EpgEntry } from '@shared/types'

/** What is on now and the programme after it, with room for a gap in the guide. */
const GUIDE_LIMIT = 4
/** A burst of choices settles before the guide is read. */
const SETTLE_MS = 120
/** The progress moves on each minute (LivePage.kt GUIDE_REFRESH_MS). */
const TICK_MS = 60_000

interface LiveHeroProps {
  channel: Channel | null
  favorite: boolean
  onPlay: () => void
  onToggleFavorite: () => void
}

/* The TV's scrims over the Live TV picture (LivePage.kt), in the page's colour. */
const SCRIMS = [
  'linear-gradient(to right, rgb(8 9 11) 0%, rgb(8 9 11) 20%, rgb(8 9 11 / .6) 32%, rgb(8 9 11 / 0) 50%)',
  'linear-gradient(to top, rgb(8 9 11) 0%, rgb(8 9 11 / .7) 22%, rgb(8 9 11 / 0) 50%)'
].join(', ')

/**
 * The Live TV hero as on the TV (apps/tv-android live/LivePage.kt): the TV's living-room picture from 380
 * px in, the LIVE chip with the channel and its number, what it airs now in 52 px, the hours with the
 * progress and what comes next, the programme's description, Watch and the heart. Read from the XMLTV
 * guide only, never the panel.
 */
export function LiveHero({ channel, favorite, onPlay, onToggleFavorite }: LiveHeroProps): React.JSX.Element {
  const t = useT()
  const [guide, setGuide] = useState<{ id: number; entries: EpgEntry[] } | null>(null)
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    if (!channel) return
    let alive = true
    const timer = window.setTimeout(() => {
      window.elembi.iptv
        .guide(channel.id, GUIDE_LIMIT)
        .catch(() => [])
        .then((entries) => {
          if (alive) setGuide({ id: channel.id, entries })
        })
    }, SETTLE_MS)
    return () => {
      alive = false
      window.clearTimeout(timer)
    }
  }, [channel])

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), TICK_MS)
    return () => window.clearInterval(timer)
  }, [])

  const entries = channel && guide?.id === channel.id ? guide.entries : []
  const current = entries.find((entry) => entry.start <= now && entry.stop > now) ?? null
  const next = current ? (entries.find((entry) => entry.start >= current.stop) ?? null) : null
  const progress = current ? Math.min(1, (now - current.start) / (current.stop - current.start)) : 0
  const description = current?.description.trim()

  return (
    <section aria-label={channel?.name ?? t('live.empty')} className="relative -mt-[var(--header)] h-[calc(var(--header)+var(--u)*510)] min-h-[440px] shrink-0">
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[calc(var(--u)*684)] min-h-[470px] overflow-hidden">
        <img src={liveHeroArt} alt="" draggable={false} className="absolute top-0 right-0 left-[calc(var(--u)*380)] h-full w-[calc(100%-var(--u)*380)] object-cover" />
        <div className="absolute inset-0" style={{ backgroundImage: SCRIMS }} />
      </div>

      {/* Room under Watch and the heart before the first row's title, as under Home's hero. */}
      <div className="relative flex h-full flex-col justify-end px-[var(--pad)] pb-[calc(var(--u)*72)]">
        {channel ? (
          <div key={channel.id} className="fadein flex flex-col items-start gap-[calc(var(--u)*18)]">
            <span className="flex items-center gap-[calc(var(--u)*12)]">
              <span className="live-badge">
                <i className="block h-[max(5px,calc(var(--u)*7))] w-[max(5px,calc(var(--u)*7))] rounded-full bg-white" aria-hidden="true" />
                {t('match.live')}
              </span>
              <span className="text-[max(13px,calc(var(--u)*18))] font-semibold text-white/70">
                {channel.name} · {t('live.channelNumber', { n: channel.num })}
              </span>
            </span>

            <h1 className="clamped-title line-clamp-2 w-[min(calc(var(--u)*720),100%)] text-[max(30px,calc(var(--u)*52))] leading-[1.1] font-bold tracking-[-0.025em]">
              {current?.title ?? channel.name}
            </h1>

            {current ? (
              <span className="flex items-center gap-[calc(var(--u)*14)] text-[max(13px,calc(var(--u)*18))] font-medium text-white/70 tabular-nums">
                {clock(current.start)}
                <span
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(progress * 100)}
                  className="flex h-[max(3px,calc(var(--u)*4))] w-[calc(var(--u)*220)] overflow-hidden rounded-full bg-white/14"
                >
                  <span className="rounded-full bg-live" style={{ width: `${progress * 100}%` }} />
                </span>
                {[clock(current.stop), next ? t('live.nextUp', { title: next.title }) : null].filter(Boolean).join(' · ')}
              </span>
            ) : null}

            {description && description !== current?.title ? (
              <p className="line-clamp-3 w-[min(calc(var(--u)*640),100%)] text-[max(14px,calc(var(--u)*22))] leading-[1.5] font-medium text-white/70">
                {description}
              </p>
            ) : null}

            <div className="mt-[calc(var(--u)*6)] flex gap-[calc(var(--u)*12)]">
              <button type="button" onClick={onPlay} aria-label={`${t('match.watch')}: ${channel.name}`} className="btn-primary">
                <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M7 4.5v15l12-7.5z" />
                </svg>
                {t('match.watch')}
              </button>
              <button type="button" onClick={onToggleFavorite} aria-pressed={favorite} className="btn-glass">
                <svg viewBox="0 0 24 24" fill={favorite ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <path d="M12 20.3 4.6 13a4.6 4.6 0 0 1 6.5-6.5l.9.9.9-.9A4.6 4.6 0 1 1 19.4 13Z" strokeLinejoin="round" />
                </svg>
                {favorite ? t('fav.remove') : t('fav.add')}
              </button>
            </div>
          </div>
        ) : (
          <h1 className="text-[max(30px,calc(var(--u)*52))] font-bold tracking-[-0.025em]">{t('live.empty')}</h1>
        )}
      </div>
    </section>
  )
}
