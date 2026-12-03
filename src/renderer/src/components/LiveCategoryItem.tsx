interface LiveCategoryItemProps {
  label: string
  count: string
  selected: boolean
  onSelect: () => void
}

/** A category in the Live TV page's first column, with how many channels it holds. */
export function LiveCategoryItem({ label, count, selected, onSelect }: LiveCategoryItemProps): React.JSX.Element {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={`flex h-11 w-full flex-none items-center justify-between gap-2.5 rounded-[10px] px-3.5 text-left transition-colors ${
        selected ? 'bg-tab-open text-tx' : 'text-tx2 hover:bg-white/6 hover:text-tx'
      }`}
    >
      <span className="truncate text-[15px] font-semibold">{label}</span>
      <span className="text-[11.5px] text-tx3 tabular-nums">{count}</span>
    </button>
  )
}
