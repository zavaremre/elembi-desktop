import { SettingsIcon } from './SettingsIcon'
import { SettingsRowText } from './SettingsRowText'

interface SettingsOpenRowProps {
  label: string
  value?: string
  onOpen: () => void
}

/** A row that opens a page of its own inside Settings. */
export function SettingsOpenRow({ label, value, onOpen }: SettingsOpenRowProps): React.JSX.Element {
  return (
    <button type="button" onClick={onOpen} className="settings-row">
      <SettingsRowText label={label} />
      <span className="flex flex-none items-center gap-3 text-14 font-medium text-tx2">
        {value}
        <SettingsIcon icon="open" />
      </span>
    </button>
  )
}
