import { useId } from 'react'
import type { ReactNode } from 'react'
import { SettingsRowText } from './SettingsRowText'

interface SettingsRowProps {
  label: string
  note?: string | null
  isLive?: boolean
  /** Stands before the label: the tick of the connection. */
  lead?: ReactNode
  /** The row's value and its controls. */
  children?: ReactNode
}

/** A row with its control at the right end. The label names the group, so "Değiştir" is heard with what it changes. */
export function SettingsRow({ label, note, isLive, lead, children }: SettingsRowProps): React.JSX.Element {
  const labelId = useId()
  return (
    <div role="group" aria-labelledby={labelId} className="settings-row">
      {lead}
      <SettingsRowText label={label} note={note} labelId={labelId} isLive={isLive} />
      {children ? <span className="flex flex-none items-center gap-3 text-14 font-medium text-tx2">{children}</span> : null}
    </div>
  )
}
