import { useState } from 'react'
import { Button, Callout, Dialog, DialogBody, DialogFooter, FormGroup, InputGroup, Tag } from '@blueprintjs/core'
import { AdminAccessError, AdminRoleRequiredError, updateUserBadges } from './adminApi'
import type { BadgeChange, ManagedUser, UserBadge } from './adminApi'
import { BadgePreview } from './BadgePreview'
import { useBadgePresets } from './useBadgePresets'

const adminRequiredMessage = 'Only admins can manage badges.'

export function UserBadgesDialog({ user, onClose, onSaved, onAccessLost }: {
  user: Pick<ManagedUser, 'id' | 'handle' | 'badges' | 'github'>
  onClose: () => void
  onSaved: (badges: UserBadge[]) => void
  onAccessLost: () => void
}) {
  const { presets, loadError } = useBadgePresets(onAccessLost)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [winnerTooltip, setWinnerTooltip] = useState('')
  const assigned = new Set(user.badges.map(badge => badge.key))

  async function save(change: BadgeChange) {
    if (saving) return
    setSaving(true)
    setSaveError('')
    try {
      onSaved(await updateUserBadges(user.id, change))
    } catch (cause) {
      if (cause instanceof AdminAccessError) onAccessLost()
      else if (cause instanceof AdminRoleRequiredError) setSaveError(adminRequiredMessage)
      else setSaveError(cause instanceof Error ? cause.message : 'Could not save badges.')
    } finally {
      setSaving(false)
    }
  }

  return <Dialog isOpen title={`Manage badges for ${user.handle}`} icon="badge"
    onClose={() => { if (!saving) onClose() }}
    isCloseButtonShown={!saving} canEscapeKeyClose={!saving} canOutsideClickClose={!saving}>
    <DialogBody>
      {!!user.github?.contributionCount && <Callout icon="git-pull" title="Contributor badge">
        {user.github.contributionCount.toLocaleString()} public ysocialoss {user.github.contributionCount === 1 ? 'contribution' : 'contributions'} · Awarded automatically
      </Callout>}
      <h4 className="bp6-heading admin-badge-heading">Assigned</h4>
      {user.badges.length > 0 ? <ul className="admin-badge-list" aria-label="Assigned badges">
        {user.badges.map(badge => <li key={badge.id}>
          <BadgePreview badge={badge} />
          <span className="admin-badge-label">
            <strong>{badge.label}</strong>
            {badge.key !== 'custom' && badge.rare && <Tag minimal intent="warning">Rare</Tag>}
            {badge.key === 'custom' && <Tag minimal>Legacy</Tag>}
            <small>{badge.tooltip}</small>
          </span>
          <Button type="button" variant="minimal" icon="cross" disabled={saving}
            aria-label={`Remove badge: ${badge.label}`}
            onClick={() => void save({ action: 'remove', id: badge.id })} />
        </li>)}
      </ul> : <p>No assigned badges.</p>}
      <h4 className="bp6-heading admin-badge-heading">Add a badge</h4>
      {presets ? <ul className="admin-badge-list" aria-label="Available badges">
        {presets.map(preset => <li key={preset.key}>
          <BadgePreview badge={preset} />
          <span className="admin-badge-label">
            <strong>{preset.label}</strong>
            {preset.rare && <Tag minimal intent="warning">Rare</Tag>}
            <small>{preset.tooltip}</small>
          </span>
          <Button type="button" small icon="add" disabled={saving || assigned.has(preset.key)}
            aria-label={`Add badge: ${preset.label}`}
            onClick={() => void save({ action: 'add', key: preset.key, tooltip: preset.key === 'event-winner' ? winnerTooltip.trim() || undefined : undefined })}>
            {assigned.has(preset.key) ? 'Added' : 'Add'}
          </Button>
        </li>)}
      </ul> : !loadError && <p role="status">Loading badges…</p>}
      {!assigned.has('event-winner') && <FormGroup label="Event Winner tooltip" labelFor="winner-tooltip" helperText="Shown when someone hovers the badge. Leave empty for the default.">
        <InputGroup id="winner-tooltip" value={winnerTooltip} maxLength={80} placeholder="Won the logo contest" disabled={saving}
          onChange={event => setWinnerTooltip(event.currentTarget.value)} />
      </FormGroup>}
      {(loadError || saveError) && <Callout intent="danger" role="alert">{saveError || loadError}</Callout>}
    </DialogBody>
    <DialogFooter actions={<Button type="button" disabled={saving} onClick={onClose}>Done</Button>} />
  </Dialog>
}

