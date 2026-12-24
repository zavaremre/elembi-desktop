import { SettingsIcon } from './SettingsIcon'
import { SettingsRowText } from './SettingsRowText'

interface SettingsLinkRowProps {
  href: string
  label: string
  note?: string
  /** What it opens, in grey before the arrow. */
  value?: string
}

/** A row that leaves the app: the main process hands the address to the system's browser. */
export function SettingsLinkRow({ href, label, note, value }: SettingsLinkRowProps): React.JSX.Element {
  return (
    <a href={href} target="_blank" rel="noreferrer" className="settings-row">
      <SettingsRowText label={label} note={note} />
      <span className="flex flex-none items-center gap-3 text-14 font-medium text-tx2">
        {value}
        <SettingsIcon icon="leave" />
      </span>
    </a>
  )
}
