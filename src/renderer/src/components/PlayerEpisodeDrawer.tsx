import { useCallback, useLayoutEffect, useRef } from 'react'
import type { SeasonOption } from '@/hooks/usePlayback'
import { usePlayerSurface } from '@/hooks/usePlayerSurface'
import { useRailScroll } from '@/hooks/useRailScroll'
import { useSeriesProgress } from '@/hooks/useSeriesProgress'
import { useT } from '@/i18n'
import type { EpisodeTarget } from '@/lib/episodes'
import { playerEpisode } from '@/lib/playerEpisode'
import type { Progress } from '@shared/types'
import { PlayerEpisodeCard } from './PlayerEpisodeCard'
import { RailArrows } from './RailArrows'
import { PickerMenu } from './title/PickerMenu'

interface PlayerEpisodeDrawerProps {
  seasons: readonly SeasonOption[]
  season: number | null
  list: readonly EpisodeTarget[]
  loading: boolean
  currentKey: string
  progress: readonly Progress[]
  onSeason: (season: number) => void
  onPick: (index: number) => void
}

/** The left and right arrows walk along the cards. */
const walk = (event: React.KeyboardEvent): void => {
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
  const card = event.target instanceof HTMLElement ? event.target.closest('.player-card') : null
  const to = event.key === 'ArrowRight' ? card?.nextElementSibling : card?.previousElementSibling
  if (!(to instanceof HTMLElement)) return
  event.preventDefault()
  to.focus()
}

/** The season's episodes in a row under the line, with the picture still playing above them. */
export function PlayerEpisodeDrawer({
  seasons,
  season,
  list,
  loading,
  currentKey,
  progress,
  onSeason,
  onPick
}: PlayerEpisodeDrawerProps): React.JSX.Element {
  const t = useT()
  const surface = usePlayerSurface()
  const { ref: watchRail, canLeft, canRight, scroll } = useRailScroll()
  const railRef = useRef<HTMLElement | null>(null)
  const attachRail = useCallback(
    (node: HTMLElement | null): void => {
      railRef.current = node
      watchRail(node)
    },
    [watchRail]
  )
  const rows = new Map(useSeriesProgress(progress).map((row) => [row.key, row]))
  const picked = seasons.find((option) => option.number === season)
  const hasCards = !loading && list.length > 0

  /* The episode before the one playing stands first, so where the viewer is among them can be seen from both sides. */
  useLayoutEffect(() => {
    const rail = railRef.current
    const playing = rail?.querySelector('[aria-current="true"]')
    const lead = playing?.previousElementSibling
    const first = rail?.firstElementChild
    if (!rail || !(lead instanceof HTMLElement) || !(first instanceof HTMLElement)) return
    rail.scrollLeft = lead.offsetLeft - first.offsetLeft
  }, [season, hasCards])

  return (
    <div ref={surface.ref} role="group" aria-label={t('player.episodes')} className="player-drawer fadein" onKeyDown={surface.onKeyDown}>
      <div className="player-drawer-head">
        {seasons.length > 1 && picked ? (
          <div className="player-seasons">
            <PickerMenu
              name={t('season.pick', { name: picked.label })}
              listName={t('season.picker')}
              options={seasons.map((option) => ({
                id: option.number,
                label: option.label,
                note: t('season.episodeCount', { n: option.count })
              }))}
              picked={picked.number}
              onPick={onSeason}
            >
              {picked.label}
            </PickerMenu>
          </div>
        ) : (
          <h3 className="text-14 font-semibold">{t('player.episodes')}</h3>
        )}
        {hasCards && <RailArrows title={t('player.episodes')} canLeft={canLeft} canRight={canRight} onScroll={scroll} />}
      </div>

      {loading ? (
        <p role="status" className="text-14 text-tx2">
          {t('search.loading')}
        </p>
      ) : hasCards ? (
        <div key={season} ref={attachRail} className="player-rail" onKeyDown={walk}>
          {list.map((episode, index) => {
            const key = `series:${episode.episodeId}`
            return (
              <PlayerEpisodeCard
                key={key}
                view={playerEpisode(episode, index, rows.get(key), t)}
                picture={episode.still ?? episode.image}
                isPlaying={key === currentKey}
                onPlay={() => onPick(index)}
              />
            )
          })}
        </div>
      ) : (
        <p className="text-14 text-tx2">{t('player.noEpisodes')}</p>
      )}
    </div>
  )
}
