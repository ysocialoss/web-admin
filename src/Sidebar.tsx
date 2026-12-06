import { Fragment, memo } from 'react'
import { Button, Menu, MenuDivider, MenuItem, Tag } from '@blueprintjs/core'
import type { IconName } from '@blueprintjs/icons'
import { badgeLabel, featureNav, type NavGroup, type NavItem, type QueueCounts } from './navigation'

function plainClick(event: { metaKey: boolean; ctrlKey: boolean; shiftKey: boolean; altKey: boolean }) {
  return !(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
}

type LinkProps = {
  intentId: string
  title: string
  icon: IconName
  path: string
  current: boolean
  collapsed: boolean
  className?: string
  count?: number | null
  danger?: boolean
  onNavigate: (path: string) => void
  onIntent: (id: string) => void
}

const NavLink = memo(function NavLink({ intentId, title, icon, path, current, collapsed, className, count, danger, onNavigate, onIntent }: LinkProps) {
  const label = badgeLabel(count)
  return <MenuItem className={className} icon={icon} text={title} htmlTitle={collapsed ? title : undefined}
    labelElement={label ? <Tag round minimal className="admin-nav-badge" intent={danger ? 'danger' : 'none'}>{label}</Tag> : undefined}
    active={current} aria-current={current ? 'page' : undefined}
    aria-label={count ? `${title}, ${count} waiting` : undefined}
    onMouseEnter={() => onIntent(intentId)} onFocus={() => onIntent(intentId)} onTouchStart={() => onIntent(intentId)}
    href={path} onClick={event => {
      if (!plainClick(event)) return
      event.preventDefault()
      onNavigate(path)
    }} />
})

export default function Sidebar({ groups, activeId, pathname, counts, collapsed, open, onNavigate, onIntent, onToggleCollapsed }: {
  groups: NavGroup[]
  activeId: string
  pathname: string
  counts: QueueCounts | null
  collapsed: boolean
  open: boolean
  onNavigate: (path: string) => void
  onIntent: (id: string) => void
  onToggleCollapsed: () => void
}) {
  const feature = pathname.split('/')[2]

  function count(item: NavItem) {
    return item.queue ? counts?.[item.queue] : null
  }

  return <nav id="admin-nav" className={'admin-sidebar' + (open ? ' is-open' : '')} aria-label="Moderation workspace">
    <Menu>
      {groups.map(group => <Fragment key={group.id}>
        {group.title && <MenuDivider title={group.title} />}
        {group.items.map(item => <Fragment key={item.id}>
          <NavLink intentId={item.id} title={item.title} icon={item.icon} path={item.path}
            current={activeId === item.id && !(item.id === 'features' && feature)} collapsed={collapsed}
            count={count(item)} danger={item.queue === 'safety'} onNavigate={onNavigate} onIntent={onIntent} />
          {item.id === 'features' && featureNav.map(page => <NavLink key={page.id} intentId="features"
            className="admin-subnav-item" title={page.title} icon={page.icon} path={'/features/' + page.id}
            current={activeId === 'features' && feature === page.id} collapsed={collapsed}
            onNavigate={onNavigate} onIntent={onIntent} />)}
        </Fragment>)}
      </Fragment>)}
    </Menu>
    <Button className="admin-collapse-toggle" variant="minimal" alignText="left"
      icon={collapsed ? 'double-chevron-right' : 'double-chevron-left'}
      aria-pressed={collapsed} aria-label={collapsed ? 'Expand navigation' : 'Collapse navigation'}
      onClick={onToggleCollapsed}>{collapsed ? undefined : 'Collapse'}</Button>
  </nav>
}
