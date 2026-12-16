/** The TV's wordmark (SPEC header): "elembi" in bold with the brand's live dot after it. */
export function Wordmark({ size = 30 }: { size?: number }): React.JSX.Element {
  return (
    <span
      role="img"
      aria-label="Elembi"
      className="flex flex-none items-end leading-none font-bold tracking-[-0.02em] text-tx select-none"
      style={{ fontSize: `max(20px, calc(var(--u) * ${size}))` }}
    >
      elembi
      <span
        aria-hidden="true"
        className="block rounded-full bg-live"
        style={{ width: `max(6px, calc(var(--u) * ${size * 0.27}))`, height: `max(6px, calc(var(--u) * ${size * 0.27}))`, marginLeft: `calc(var(--u) * ${size * 0.13})`, marginBottom: `calc(var(--u) * ${size * 0.13})` }}
      />
    </span>
  )
}
