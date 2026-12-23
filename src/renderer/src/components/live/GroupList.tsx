import { useId, useLayoutEffect, useRef } from 'react'
import type { KeyboardEvent } from 'react'
import { useT } from '@/i18n'
import type { ChannelGroup, LiveGroups } from '@/lib/liveGroups'

interface GroupListProps {
  groups: LiveGroups
  openKey: string | null
  onOpen: (key: string) => void
}

/** Where a key moves to in a list of [count], null for any other key. */
function nextIndex(key: string, index: number, count: number): number | null {
  if (key === 'ArrowDown') return Math.min(count - 1, index + 1)
  if (key === 'ArrowUp') return Math.max(0, index - 1)
  if (key === 'Home') return 0
  if (key === 'End') return count - 1
  return null
}

/**
 * The page's left column: the viewer's own lists, the provider's groups and, under their own heading, the foreign
 * ones. One stop for Tab, as a provider can have fifty groups; the arrows go through them and open each.
 */
export function GroupList({ groups, openKey, onOpen }: GroupListProps): React.JSX.Element {
  const t = useT()
  const foreignId = useId()
  const listRef = useRef<HTMLDivElement>(null)

  /* The page may open on a group far down the list. */
  useLayoutEffect(() => {
    const list = listRef.current
    const open = list?.querySelector<HTMLElement>('[aria-selected="true"]')
    if (list && open) list.scrollTop = open.offsetTop - (list.clientHeight - open.offsetHeight) / 2
  }, [])

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    const options = [...event.currentTarget.querySelectorAll<HTMLElement>('[role="option"]')]
    const all = [...groups.home, ...groups.foreign]
    const index = nextIndex(event.key, all.findIndex((group) => group.key === openKey), all.length)
    const group = index === null ? undefined : all[index]
    if (index === null || !group || event.altKey || event.ctrlKey || event.metaKey) return
    event.preventDefault()
    onOpen(group.key)
    options[index]?.focus()
  }

  const option = (group: ChannelGroup): React.JSX.Element => {
    const isOpen = group.key === openKey
    return (
      <button
        key={group.key}
        type="button"
        role="option"
        aria-selected={isOpen}
        aria-label={`${group.title}, ${t('live.channelCount', { n: group.channels.length })}`}
        tabIndex={isOpen ? 0 : -1}
        onClick={() => onOpen(group.key)}
        className="live-group"
      >
        <span className="truncate" title={group.title}>
          {group.title}
        </span>
        <span className="flex-none font-medium text-tx3 tabular-nums">{group.channels.length}</span>
      </button>
    )
  }

  return (
    <div className="flex min-h-0 flex-col">
      <h1 className="live-heading px-3 pb-3.5">{t('nav.live')}</h1>
      <div ref={listRef} role="listbox" aria-label={t('live.groups')} onKeyDown={handleKeyDown} className="live-scroll relative -mr-3 min-h-0 flex-1 pr-1">
        {groups.home.map(option)}
        {groups.foreign.length > 0 ? (
          <div role="group" aria-labelledby={foreignId}>
            <div id={foreignId} role="presentation" className="px-3 pt-5 pb-1.5 text-14 font-semibold text-tx3">
              {t('live.foreign')}
            </div>
            {groups.foreign.map(option)}
          </div>
        ) : null}
      </div>
    </div>
  )
}
