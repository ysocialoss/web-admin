import type { UserBadge } from './adminApi'

type PreviewBadge = Pick<UserBadge, 'icon' | 'tone' | 'rare' | 'label'>

export function BadgePreview({ badge }: { badge: PreviewBadge }) {
  return <span aria-hidden="true" className="admin-badge-face" data-badge-tone={badge.tone} data-rare={badge.rare || undefined}>
    <span className="admin-badge-icon" style={{ maskImage: `url("/api/profiles/badge-icons/${badge.icon}")` }} />
  </span>
}

export function BadgeStrip({ badges }: { badges: UserBadge[] }) {
  if (badges.length === 0) return null
  return <span className="admin-badge-strip" role="list" aria-label="Badges">
    {badges.map(badge => <span key={badge.id} role="listitem" title={`${badge.label}: ${badge.tooltip}`}>
      <BadgePreview badge={badge} />
      <span className="admin-visually-hidden">{badge.label}</span>
    </span>)}
  </span>
}
