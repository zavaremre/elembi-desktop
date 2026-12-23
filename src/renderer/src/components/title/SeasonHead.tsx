import { useT } from '@/i18n'
import { PickerMenu } from './PickerMenu'
import type { VersionRow } from '@/lib/versions'

export interface SeasonChoice {
  number: number
  label: string
  count: number
}

/** The series' copies at the provider (4K, dubbed), when there are several. */
export interface CopyChoice {
  rows: readonly VersionRow[]
  picked: number
  onPick: (id: number) => void
}

interface SeasonHeadProps {
  seasons: readonly SeasonChoice[]
  active: number
  onSeason: (season: number) => void
  copies: CopyChoice | null
  isLoading: boolean
}

const nameOf = (row: VersionRow | undefined): string => [row?.quality, row?.label].filter(Boolean).join(' · ')

/** The head of the series' panel: the season, a choice only when there are several, and beside it the copy. */
export function SeasonHead({ seasons, active, onSeason, copies, isLoading }: SeasonHeadProps): React.JSX.Element {
  const t = useT()
  const shown = seasons.find((season) => season.number === active)
  const copy = copies?.rows.find((row) => row.id === copies.picked)
  const season = shown ? (
    <>
      <span className="truncate text-18 font-bold">{shown.label}</span>
      <span className="ml-[calc(var(--u)*13.33)] flex-none text-14 font-medium text-tx3">{t('season.episodeCount', { n: shown.count })}</span>
    </>
  ) : null

  return (
    <div className="title-panel-head">
      {shown && seasons.length > 1 ? (
        <PickerMenu
          name={t('season.pick', { name: shown.label })}
          listName={t('season.picker')}
          options={seasons.map((choice) => ({ id: choice.number, label: choice.label, note: t('season.episodeCount', { n: choice.count }) }))}
          picked={active}
          onPick={onSeason}
          className="flex-1"
        >
          {season}
        </PickerMenu>
      ) : (
        <h2 className="flex min-w-0 flex-1 items-center px-[calc(var(--u)*16)]">
          {season ??
            (isLoading ? (
              <span aria-hidden="true" className="h-5 w-[calc(var(--u)*200)] rounded-full bg-white/8 motion-safe:animate-pulse" />
            ) : (
              <span className="text-18 font-bold">{t('season.episodes')}</span>
            ))}
        </h2>
      )}
      {copies && copy ? (
        <PickerMenu
          name={t('title.versionPicker', { name: nameOf(copy) })}
          listName={t('detail.version')}
          options={copies.rows.map((row) => ({ id: row.id, label: nameOf(row) }))}
          picked={copies.picked}
          onPick={copies.onPick}
          className="is-copy"
        >
          <span className="truncate">{copy.quality ?? copy.label}</span>
        </PickerMenu>
      ) : null}
    </div>
  )
}
