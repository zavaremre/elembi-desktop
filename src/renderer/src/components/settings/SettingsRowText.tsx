interface SettingsRowTextProps {
  label: string
  note?: string | null
  labelId?: string
  /** Read out as it changes: a download, a check, the lists being read again. */
  isLive?: boolean
}

/** What a row is about, with its grey note under it. */
export function SettingsRowText({ label, note, labelId, isLive = false }: SettingsRowTextProps): React.JSX.Element {
  return (
    <span className="min-w-0 flex-1">
      <span id={labelId} className="block text-16 leading-6 font-[550]">
        {label}
      </span>
      {/* Kept while empty when it is a live region, which only reads what changes inside it. */}
      {note || isLive ? (
        <span role={isLive ? 'status' : undefined} className="block text-14 leading-5 font-[450] text-pretty text-tx3 empty:hidden">
          {note}
        </span>
      ) : null}
    </span>
  )
}
