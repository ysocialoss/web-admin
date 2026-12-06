import { useEffect, useMemo, useRef, useState } from 'react'
import { Dialog, Icon, InputGroup } from '@blueprintjs/core'
import type { IconName } from '@blueprintjs/icons'
import { useAdminOverview, voiceLabel } from './adminApi'
import type { ModerationTarget } from './Moderation'
import { commandsFor, moveSelection, rankCommands } from './palette'
import type { Role } from './navigation'
import UserAvatar from './UserAvatar'
import { LoadingStatus } from './LoadingState'

type Row = { key: string; section: string; icon: IconName | null; avatar?: string | null; text: string; hint?: string; run: () => void }

const minimumSearch = 2
const maxUsers = 5
const maxPosts = 6

export default function CommandPalette({ isOpen, role, onClose, onNavigate, onOpenResult, onAccessLost }: {
  isOpen: boolean
  role: Role | null
  onClose: () => void
  onNavigate: (path: string) => void
  onOpenResult: (target: ModerationTarget) => void
  onAccessLost: () => void
}) {
  const [query, setQuery] = useState('')
  const [term, setTerm] = useState('')
  const [active, setActive] = useState(0)
  const list = useRef<HTMLUListElement>(null)

  const trimmed = query.trim()
  const wanted = trimmed.length >= minimumSearch ? trimmed : ''

  useEffect(() => {
    if (!wanted) return
    const timer = window.setTimeout(() => setTerm(wanted), 250)
    return () => window.clearTimeout(timer)
  }, [wanted])

  const searchTerm = isOpen && term === wanted ? term : ''
  const result = useAdminOverview(searchTerm, onAccessLost)
  const settled = searchTerm !== '' && !result.loading && !result.error
  const commands = useMemo(() => commandsFor(role), [role])

  const rows = useMemo(() => {
    const out: Row[] = rankCommands(query, commands).map(command => ({
      key: 'go-' + command.id, section: command.section, icon: command.icon, text: command.title,
      run: () => onNavigate(command.path),
    }))
    if (settled) {
      for (const user of result.data.recentUsers.slice(0, maxUsers)) {
        out.push({
          key: 'user-' + user.id, section: 'Users', icon: null, avatar: user.avatarUrl, text: user.name || user.handle, hint: user.handle,
          run: () => onOpenResult({ kind: 'user', id: user.id }),
        })
      }
      for (const post of result.data.recentPosts.slice(0, maxPosts)) {
        out.push({
          key: 'post-' + post.id, section: 'Posts',
          icon: post.gif || post.imageIds.length ? 'media' : post.song ? 'music' : post.voiceUrl ? (post.voiceKind === 'audio' ? 'music' : 'volume-up') : 'document',
          text: post.content || post.gif?.title || (post.imageIds.length ? 'Image attachment' : post.song ? `${post.song.title} by ${post.song.artist}` : post.voiceUrl ? voiceLabel(post) : post.kind),
          hint: post.author, run: () => onOpenResult({ kind: 'post', id: post.id }),
        })
      }
    }
    return out
  }, [query, commands, settled, result.data, onNavigate, onOpenResult])

  const index = Math.min(active, Math.max(rows.length - 1, 0))

  useEffect(() => {
    list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' })
  }, [index, rows])

  function close() {
    setQuery('')
    setTerm('')
    setActive(0)
    onClose()
  }

  function choose(row: Row | undefined) {
    if (!row) return
    close()
    row.run()
  }

  function onKeyDown(event: React.KeyboardEvent) {
    if (event.nativeEvent.isComposing) return
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setActive(moveSelection(index, 1, rows.length))
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActive(moveSelection(index, -1, rows.length))
    } else if (event.key === 'Enter') {
      event.preventDefault()
      choose(rows[index])
    }
  }

  const searching = wanted !== '' && (term !== wanted || result.loading)

  return <Dialog isOpen={isOpen} onClose={close} className="admin-palette" aria-label="Search and jump to"
    canOutsideClickClose transitionDuration={0}>
    <InputGroup autoFocus large leftIcon="search" placeholder="Search pages, users and posts…" type="text" role="combobox"
      aria-label="Search pages, users and posts" aria-expanded="true" aria-controls="palette-list" aria-autocomplete="list"
      aria-activedescendant={rows[index] ? 'palette-' + rows[index].key : undefined}
      maxLength={255} value={query}
      onChange={event => { setQuery(event.currentTarget.value); setActive(0) }} onKeyDown={onKeyDown} />
    <ul id="palette-list" role="listbox" aria-label="Results" ref={list} className="admin-palette-list">
      {rows.map((row, position) => {
        const heading = position === 0 || rows[position - 1].section !== row.section ? row.section : ''
        return <li key={row.key} role="presentation">
          {heading && <div className="admin-palette-section" role="presentation">{heading}</div>}
          <div id={'palette-' + row.key} role="option" aria-selected={position === index} className="admin-palette-row"
            onMouseMove={() => position !== index && setActive(position)} onClick={() => choose(row)}>
            {row.avatar !== undefined ? <UserAvatar src={row.avatar} /> : row.icon && <Icon icon={row.icon} />}
            <span className="admin-palette-text">{row.text}</span>
            {row.hint && <span className="admin-palette-hint">{row.hint}</span>}
          </div>
        </li>
      })}
    </ul>
    <div className="admin-palette-status" role="status">
      {searching && <LoadingStatus label="Searching…" />}
      {result.error && <span>{result.error} <button type="button" className="admin-palette-retry" onClick={result.refresh}>Retry</button></span>}
      {settled && rows.length === 0 && 'No results found'}
      {!searching && !result.error && trimmed.length > 0 && !wanted && 'Keep typing to search users and posts'}
      {!trimmed && rows.length > 0 && 'Type to search users and posts'}
    </div>
  </Dialog>
}
