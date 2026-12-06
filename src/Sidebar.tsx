import { Fragment } from 'react'
import { Button, Menu, MenuDivider, MenuItem, Tag } from '@blueprintjs/core'
import { badgeLabel, featureNav, type NavGroup, type NavItem, type QueueCounts } from './navigation'

function plainClick(event: { metaKey: boolean; ctrlKey: boolean; shiftKey: boolean; altKey: boolean }) {
  return !(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
}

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

  function badge(item: NavItem) {
    const label = item.queue ? badgeLabel(counts?.[item.queue]) : undefined
    return label
      ? <Tag round minimal className="admin-nav-badge" intent={item.queue === 'safety' ? 'danger' : 'none'}>{label}</Tag>
      : undefined
  }

  return <nav id="admin-nav" className={'admin-sidebar' + (open ? ' is-open' : '')} aria-label="Moderation workspace">
    <Menu>
      {groups.map(group => <Fragment key={group.id}>
        {group.title && <MenuDivider title={group.title} />}
        {group.items.map(item => {
          const current = activeId === item.id && !(item.id === 'features' && feature)
          const count = item.queue ? counts?.[item.queue] : null
          return <Fragment key={item.id}>
            <MenuItem icon={item.icon} text={item.title} htmlTitle={collapsed ? item.title : undefined}
              labelElement={badge(item)}
              active={current} aria-current={current ? 'page' : undefined}
              aria-label={count ? `${item.title}, ${count} waiting` : undefined}
              onMouseEnter={() => onIntent(item.id)} onFocus={() => onIntent(item.id)} onTouchStart={() => onIntent(item.id)}
              href={item.path} onClick={event => {
                if (!plainClick(event)) return
                event.preventDefault()
                onNavigate(item.path)
              }} />
            {item.id === 'features' && featureNav.map(page => {
              const path = '/features/' + page.id
              const selected = activeId === 'features' && feature === page.id
              return <MenuItem key={page.id} className="admin-subnav-item" icon={page.icon} text={page.title}
                htmlTitle={collapsed ? page.title : undefined}
                active={selected} aria-current={selected ? 'page' : undefined}
                onMouseEnter={() => onIntent('features')} onFocus={() => onIntent('features')} onTouchStart={() => onIntent('features')}
                href={path} onClick={event => {
                  if (!plainClick(event)) return
                  event.preventDefault()
                  onNavigate(path)
                }} />
            })}
          </Fragment>
        })}
      </Fragment>)}
    </Menu>
    <Button className="admin-collapse-toggle" variant="minimal" alignText="left"
      icon={collapsed ? 'double-chevron-right' : 'double-chevron-left'}
      aria-pressed={collapsed} aria-label={collapsed ? 'Expand navigation' : 'Collapse navigation'}
      onClick={onToggleCollapsed}>{collapsed ? undefined : 'Collapse'}</Button>
  </nav>
}
