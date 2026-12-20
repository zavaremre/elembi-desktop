import { useEffect, useId, useRef, useState } from 'react'
import { useT } from '@/i18n'
import { useNow } from '@/hooks/useNow'
import { countdown } from '@/lib/fmt'
import { problemCause, problemView, type ProblemActionId, type ProblemInput } from '@/lib/pageProblem'
import { NoticeCard, type NoticeAction } from './NoticeCard'

interface PageProblemProps {
  /** What the cause is read from; the clock is this component's own, so a pause counts down and ends here. */
  input: Omit<ProblemInput, 'now'>
  /** What each button does; a button without one is left out. */
  actions: Partial<Record<ProblemActionId, () => void>>
}

/* The time left is shown to the second, as on the bottom notice. */
const TICK_MS = 1_000
/* Where focus may not be taken from: someone typing, or a dialog over the page. */
const KEEP_FOCUS = 'input, textarea, select, [contenteditable="true"], [role="dialog"], [role="alertdialog"]'

/**
 * The one notice that stands in for a page with nothing to show (decision 2026-12-20, "bir neden, bir mesaj"): the
 * phones' stacked notice, larger, in the middle of the window, instead of an error card per row and a notice at the
 * bottom. Its title and text are one polite live region, filled after the first frame so it is heard, and heard
 * once: the countdown and the buttons stay out of it. Focus goes to the card itself when it appears, never to a
 * button: an Enter or Space pressed for something else as the window comes forward, or Space to scroll, must not press
 * "Bilgileri güncelle" (a test window once opened setup that way). The next Tab reaches the strong button.
 */
export function PageProblem({ input, actions }: PageProblemProps): React.JSX.Element | null {
  const t = useT()
  const now = useNow(TICK_MS)
  const cause = problemCause({ ...input, now })
  const card = useRef<HTMLDivElement>(null)
  const [ready, setReady] = useState(false)
  const seen = useRef(false)
  const titleId = useId()

  /* A live region announces what is added to it, not what it was born with. */
  useEffect(() => {
    setReady(true)
  }, [])

  const kind = cause?.kind ?? null
  useEffect(() => {
    const box = card.current
    if (!box || !kind) return
    const active = document.activeElement
    const busyElsewhere = active instanceof HTMLElement && active.closest(KEEP_FOCUS) !== null
    /* First shown: the card. A later change of cause (a pause running out) only when focus was nowhere. */
    const free = !active || active === document.body || box.contains(active)
    const first = !seen.current
    seen.current = true
    if (busyElsewhere || (!first && !free) || box.contains(active)) return
    box.focus({ preventScroll: true })
  }, [kind])

  if (!cause) return null
  const view = problemView(cause)
  const labels: Record<ProblemActionId, string> = { update: t('line.update'), retryLine: t('common.retry'), refresh: t('common.retry') }
  const buttons = view.actions.flatMap((action): NoticeAction[] => {
    const run = actions[action.id]
    return run ? [{ label: labels[action.id], onClick: run, disabled: action.disabled }] : []
  })
  const minutes = Math.max(1, Math.ceil(view.waitMs / 60_000))

  return (
    <main className="shell grid min-h-[calc(100vh-var(--header))] place-items-center px-[var(--pad)] pt-[calc(var(--u)*24)] pb-[var(--header)]">
      {/* Focusable only by script, with no ring: it holds focus without being a control. */}
      <div ref={card} tabIndex={-1} role="region" aria-labelledby={titleId} className="fadeup w-full outline-none focus-visible:outline-none">
        <NoticeCard
          layout="page"
          live
          titleId={titleId}
          icon={view.icon}
          title={ready ? t(view.title) : null}
          message={ready ? ('key' in view.body ? t(view.body.key) : view.body.text) : null}
          actions={buttons}
        >
          {view.waitMs > 0 ? (
            <p className="mt-[max(12px,calc(var(--u)*18))] text-[max(14px,calc(var(--u)*20))] leading-[1.4] font-semibold text-tx">
              {/* To the second on screen, by the minute for a screen reader, and never in the live region. */}
              <span className="tabular-nums" aria-hidden="true">
                {t('line.hint.wait', { time: countdown(view.waitMs) })}
              </span>
              <span className="sr-only">{t('line.hint.waitMinutes', { n: minutes })}</span>
            </p>
          ) : null}
        </NoticeCard>
      </div>
    </main>
  )
}
