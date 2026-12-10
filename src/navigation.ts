import type { IconName } from '@blueprintjs/icons'

export type Role = 'admin' | 'moderator'
export type QueueKey = 'reports' | 'appeals' | 'waitlist' | 'flags' | 'contact' | 'safety'
export type QueueCounts = Record<QueueKey, number | null>
export type NavItem = { id: string; title: string; icon: IconName; path: string; queue?: QueueKey; adminOnly?: boolean }
export type NavGroup = { id: string; title: string; items: NavItem[] }

export const navGroups: NavGroup[] = [
  { id: 'home', title: '', items: [
    { id: 'overview', title: 'Overview', icon: 'dashboard', path: '/' },
  ] },
  { id: 'review', title: 'Needs review', items: [
    { id: 'reports', title: 'Reports', icon: 'warning-sign', path: '/reports', queue: 'reports' },
    { id: 'appeals', title: 'Appeals', icon: 'take-action', path: '/appeals', queue: 'appeals' },
    { id: 'safety', title: 'Safety incidents', icon: 'issue', path: '/safety', queue: 'safety', adminOnly: true },
    { id: 'waitlist', title: 'Waitlist', icon: 'time', path: '/waitlist', queue: 'waitlist' },
    { id: 'flags', title: 'Flags', icon: 'flag', path: '/flags', queue: 'flags' },
    { id: 'contact', title: 'Contact messages', icon: 'envelope', path: '/contact', queue: 'contact', adminOnly: true },
  ] },
  { id: 'community', title: 'Community', items: [
    { id: 'moderation', title: 'Content review', icon: 'document-open', path: '/moderation' },
    { id: 'users', title: 'Users', icon: 'people', path: '/users' },
    { id: 'voice-chats', title: 'Voice chats', icon: 'headset', path: '/voice-chats' },
  ] },
  { id: 'manage', title: 'Manage', items: [
    { id: 'features', title: 'Features', icon: 'cog', path: '/features' },
    { id: 'changelog', title: 'Changelog', icon: 'git-commit', path: '/changelog' },
    { id: 'payments', title: 'Payment calendar', icon: 'calendar', path: '/payments', adminOnly: true },
  ] },
  { id: 'monitor', title: 'Monitoring', items: [
    { id: 'activity', title: 'Activity history', icon: 'history', path: '/activity' },
    { id: 'system', title: 'System status', icon: 'pulse', path: '/system' },
  ] },
]

export const featureNav: { id: string; title: string; icon: IconName }[] = [
  { id: 'invites', title: 'Invites', icon: 'envelope' },
  { id: 'events', title: 'Events', icon: 'calendar' },
]

export const attentionOrder: QueueKey[] = ['safety', 'reports', 'appeals', 'waitlist', 'flags', 'contact']

export function visibleGroups(role: Role | null): NavGroup[] {
  return navGroups.map(group => ({ ...group, items: group.items.filter(item => !item.adminOnly || role === 'admin') }))
    .filter(group => group.items.length > 0)
}

export function visibleItems(role: Role | null): NavItem[] {
  return visibleGroups(role).flatMap(group => group.items)
}

export function sectionIdForPath(pathname: string): string {
  const segment = pathname.split('/')[1] ?? ''
  return navGroups.some(group => group.items.some(item => item.id === segment)) ? segment : 'overview'
}

export function activeNavId(pathname: string): string {
  return /^\/moderation\/user\//i.test(pathname) ? 'users' : sectionIdForPath(pathname)
}

export function badgeLabel(count: number | null | undefined): string | undefined {
  if (!count || count < 1) return undefined
  return count > 99 ? '99+' : String(count)
}

export function attentionItems(counts: QueueCounts | null, role: Role | null): { item: NavItem; count: number }[] {
  if (!counts) return []
  const items = visibleItems(role)
  return attentionOrder.flatMap(queue => {
    const item = items.find(entry => entry.queue === queue)
    const count = counts[queue]
    return item && count && count > 0 ? [{ item, count }] : []
  })
}

export function attentionTotal(counts: QueueCounts | null, role: Role | null): number {
  return attentionItems(counts, role).reduce((sum, entry) => sum + entry.count, 0)
}
