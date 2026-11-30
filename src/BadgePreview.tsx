import type { UserBadge } from './adminApi'
import { badgeArt } from './badgeArt'

type PreviewBadge = Pick<UserBadge, 'key' | 'label'> & { icon?: string | null }

export function BadgePreview({ badge }: { badge: PreviewBadge }) {
  const art = badge.key === 'custom' ? undefined : badgeArt[badge.key]
  return <span aria-hidden="true" className="admin-badge-face">
    {art
      ? <img src={art} alt="" width={24} height={24} decoding="sync" draggable={false} />
      : <span className="admin-badge-icon" style={{ maskImage: `url("/api/profiles/badge-icons/${badge.icon}")` }} />}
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
