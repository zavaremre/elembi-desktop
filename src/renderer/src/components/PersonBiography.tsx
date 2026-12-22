import { useState } from 'react'
import { useT } from '@/i18n'

/** Past this many characters the biography folds, as six lines hold about that much. */
const FOLD_AT = 560

/** Someone's biography, folded to a few lines until asked for in full. */
export function PersonBiography({ text }: { text: string }): React.JSX.Element {
  const t = useT()
  const [open, setOpen] = useState(false)
  const long = text.length > FOLD_AT
  const folded = long && !open

  return (
    <div className="mt-6 max-w-[72ch]">
      <p className={`text-16 leading-[1.65] whitespace-pre-line text-white/82 ${folded ? 'line-clamp-6' : ''}`}>
        {/* Folded, a blank line between paragraphs would be the last one kept: an ellipsis on its own. */}
        {folded ? text.replace(/\n{2,}/g, '\n') : text}
      </p>
      {long ? (
        <button
          type="button"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          className="mt-2 text-14 font-semibold text-tx underline-offset-4 hover:underline"
        >
          {open ? t('person.less') : t('person.more')}
        </button>
      ) : null}
    </div>
  )
}
