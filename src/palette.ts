import type { IconName } from '@blueprintjs/icons'
import { featureNav, visibleItems, type Role } from './navigation.ts'

export type Command = { id: string; title: string; icon: IconName; path: string; keywords: string; section: string }

const keywords: Record<string, string> = {
  overview: 'home dashboard summary',
  reports: 'flagged abuse reported queue',
  appeals: 'ban dispute review',
  safety: 'csam incidents illegal',
  waitlist: 'approve signups pending registrations',
  flags: 'images nsfw flagged media',
  contact: 'messages inbox support mail',
  moderation: 'posts replies content',
  users: 'accounts members people',
  features: 'flags toggles',
  changelog: 'release notes updates',
  activity: 'audit log staff history actions',
  system: 'status health services uptime',
  invites: 'codes',
  events: 'competitions calendar',
}

export function commandsFor(role: Role | null): Command[] {
  const pages = visibleItems(role).map(item => ({
    id: item.id, title: item.title, icon: item.icon, path: item.path, keywords: keywords[item.id] ?? '', section: 'Go to',
  }))
  const features = featureNav.map(page => ({
    id: 'features/' + page.id, title: page.title, icon: page.icon, path: '/features/' + page.id,
    keywords: 'features ' + (keywords[page.id] ?? ''), section: 'Go to',
  }))
  return [...pages, ...features]
}

export function scoreText(query: string, text: string): number {
  const needle = query.trim().toLowerCase()
  const hay = text.toLowerCase()
  if (!needle) return 1
  if (hay === needle) return 1000
  if (hay.startsWith(needle)) return 800 - Math.min(hay.length - needle.length, 100)
  const wordStart = hay.search(new RegExp('(?:^|[^a-z0-9])' + needle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')))
  if (wordStart >= 0) return 600 - Math.min(wordStart, 100)
  const position = hay.indexOf(needle)
  if (position >= 0) return 400 - Math.min(position, 100)
  if (needle.length < 3) return 0
  let cursor = 0
  let gaps = 0
  let last = -1
  for (const char of needle) {
    const found = hay.indexOf(char, cursor)
    if (found < 0) return 0
    if (last >= 0) gaps += found - last - 1
    last = found
    cursor = found + 1
  }
  return Math.max(1, 200 - gaps * 10 - (hay.length - needle.length))
}

export function rankCommands(query: string, commands: Command[], limit = 8): Command[] {
  if (!query.trim()) return commands.slice(0, limit)
  return commands
    .map((command, index) => ({
      command,
      index,
      score: Math.max(scoreText(query, command.title), Math.floor(scoreText(query, command.keywords) / 4)),
    }))
    .filter(entry => entry.score > 0)
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .slice(0, limit)
    .map(entry => entry.command)
}

export function isPaletteShortcut(event: { key: string; metaKey: boolean; ctrlKey: boolean; altKey: boolean; shiftKey: boolean }): boolean {
  return (event.metaKey || event.ctrlKey) && !event.altKey && !event.shiftKey && event.key.toLowerCase() === 'k'
}

export function moveSelection(current: number, delta: number, length: number): number {
  if (length <= 0) return 0
  return (((current + delta) % length) + length) % length
}
