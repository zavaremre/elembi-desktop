import { useId, type ReactNode } from 'react'
import { CheckGlyph } from './CheckGlyph'
import { usePickerMenu } from '@/hooks/usePickerMenu'

export interface PickerOption {
  id: number
  label: string
  /** After the label, quieter: "7 bölüm". */
  note?: string
}

interface PickerMenuProps {
  /** What is chosen now and that it can be changed: "Sezon seç: 1. Sezon". */
  name: string
  /** What the list is of: "Sezonlar". */
  listName: string
  /** What the button shows. */
  children: ReactNode
  options: readonly PickerOption[]
  picked: number
  onPick: (id: number) => void
  className?: string
}

/** A choice in the head of the series' panel. Its list opens over the episodes, as wide as the panel. */
export function PickerMenu({ name, listName, children, options, picked, onPick, className = '' }: PickerMenuProps): React.JSX.Element {
  const id = useId()
  const menu = usePickerMenu({
    count: options.length,
    picked: options.findIndex((option) => option.id === picked),
    onPick: (index) => onPick(options[index].id)
  })
  const optionId = (index: number): string => `${id}-${index}`

  return (
    <div ref={menu.rootRef} className="contents">
      <button
        ref={menu.buttonRef}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={menu.isOpen}
        aria-label={name}
        onClick={menu.toggle}
        onKeyDown={menu.handleButtonKey}
        className={`title-picker ${className}`}
      >
        {children}
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="m6 9.5 6 6 6-6" />
        </svg>
      </button>
      {menu.isOpen ? (
        <ul
          ref={menu.listRef}
          role="listbox"
          tabIndex={-1}
          aria-label={listName}
          aria-activedescendant={optionId(menu.active)}
          onKeyDown={menu.handleListKey}
          className="title-options scroll-list fadein"
        >
          {options.map((option, index) => {
            const isPicked = option.id === picked
            return (
              <li
                key={option.id}
                id={optionId(index)}
                role="option"
                aria-selected={isPicked}
                onPointerMove={() => menu.hover(index)}
                onClick={() => menu.choose(index)}
                className={`title-option ${index === menu.active ? 'is-active' : ''}`}
              >
                <span className="truncate">{option.label}</span>
                {option.note ? <span className="flex-none font-medium text-tx2">{option.note}</span> : null}
                {isPicked ? <CheckGlyph className="ml-auto size-4" /> : null}
              </li>
            )
          })}
        </ul>
      ) : null}
    </div>
  )
}
