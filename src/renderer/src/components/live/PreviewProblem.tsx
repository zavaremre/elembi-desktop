interface PreviewProblemProps {
  title: string
  message: string
  action: { label: string; onClick: () => void }
}

/** Why the preview has no picture, inside its frame: the full player's notice is taller than the frame. */
export function PreviewProblem({ title, message, action }: PreviewProblemProps): React.JSX.Element {
  return (
    <div role="alert" className="absolute inset-0 z-10 grid place-items-center overflow-y-auto bg-ink/85 px-6 py-4 text-center">
      <div className="flex max-w-[44ch] flex-col items-center">
        <p className="text-16 font-bold text-tx">{title}</p>
        <p className="mt-1 text-14 leading-[20px] text-tx2">{message}</p>
        <button type="button" onClick={action.onClick} className="btn-glass mt-4">
          {action.label}
        </button>
      </div>
    </div>
  )
}
