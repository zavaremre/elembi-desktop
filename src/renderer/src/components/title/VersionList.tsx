import { useT } from '@/i18n'
import { CheckGlyph } from './CheckGlyph'
import { TitleCard } from './TitleCard'
import type { VersionRow } from '@/lib/versions'

interface VersionListProps {
  rows: readonly VersionRow[]
  picked: number
  onPick: (id: number) => void
  className?: string
}

/** "Sürüm": the provider's copies of the film, the one Play opens white with a check. */
export function VersionList({ rows, picked, onPick, className = '' }: VersionListProps): React.JSX.Element {
  const t = useT()
  /* Two columns only where a copy fills both: "4K" over an indented "Standart" would read as two things missing. */
  const isTable = rows.some((row) => row.quality && row.label)
  return (
    <TitleCard title={t('detail.version')} className={className}>
      <ul className="scroll-list title-versions">
        {rows.map((row) => {
          const isPicked = row.id === picked
          return (
            <li key={row.id}>
              <button type="button" onClick={() => onPick(row.id)} aria-pressed={isPicked} title={row.label || undefined} className="title-version">
                {isTable ? <span className="w-[52px] flex-none font-bold">{row.quality}</span> : null}
                <span className="title-version-label">{isTable ? row.label : (row.quality ?? row.label)}</span>
                {isPicked ? <CheckGlyph /> : null}
              </button>
            </li>
          )
        })}
      </ul>
    </TitleCard>
  )
}
