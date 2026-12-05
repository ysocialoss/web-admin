import { useState } from 'react'
import { Button, Callout, Dialog, DialogBody, DialogFooter, FormGroup, InputGroup, Tag } from '@blueprintjs/core'
import { AdminAccessError, AdminRoleRequiredError, updateUsersBadges } from './adminApi'
import type { BadgeKey } from './adminApi'
import { BadgePreview } from './BadgePreview'
import { useBadgePresets } from './useBadgePresets'

type Saved = Awaited<ReturnType<typeof updateUsersBadges>>

export function BulkBadgeDialog({ ids, onClose, onSaved, onAccessLost }: {
  ids: string[]
  onClose: () => void
  onSaved: (result: Saved, action: 'add' | 'remove') => void
  onAccessLost: () => void
}) {
  const { presets, loadError } = useBadgePresets(onAccessLost)
  const [action, setAction] = useState<'add' | 'remove'>('add')
  const [key, setKey] = useState<BadgeKey | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [tooltip, setTooltip] = useState('')
  const target = `${ids.length} selected ${ids.length === 1 ? 'user' : 'users'}`

  async function submit() {
    if (!key || saving) return
    setSaving(true)
    setError('')
    try {
      onSaved(await updateUsersBadges(ids, action, key, action === 'add' && key === 'event-winner' ? tooltip.trim() || undefined : undefined), action)
    } catch (cause) {
      if (cause instanceof AdminAccessError) onAccessLost()
      else if (cause instanceof AdminRoleRequiredError) setError('Only admins can manage badges.')
      else setError(cause instanceof Error ? cause.message : 'Could not update badges.')
    } finally {
      setSaving(false)
    }
  }

  return <Dialog isOpen title="Change Badges" icon="badge" onClose={() => { if (!saving) onClose() }}
    isCloseButtonShown={!saving} canEscapeKeyClose={!saving} canOutsideClickClose={!saving}>
    <form onSubmit={event => { event.preventDefault(); void submit() }}>
      <DialogBody>
        <p>Add or remove one badge for {target}. Users who already match are left unchanged, and users at the 10 badge limit are skipped.</p>
        <div role="group" aria-label="Badge action" className="admin-badge-actions">
          <Button type="button" active={action === 'add'} icon="add" disabled={saving} onClick={() => setAction('add')}>Add badge</Button>
          <Button type="button" active={action === 'remove'} icon="remove" disabled={saving} onClick={() => setAction('remove')}>Remove badge</Button>
        </div>
        {presets ? <ul className="admin-badge-list" role="radiogroup" aria-label="Badge">
          {presets.map(preset => <li key={preset.key}>
            <label className="admin-badge-choice">
              <input type="radio" name="bulk-badge" value={preset.key} checked={key === preset.key} disabled={saving}
                onChange={() => setKey(preset.key)} />
              <BadgePreview badge={preset} />
              <span className="admin-badge-label">
                <strong>{preset.label}</strong>
                {preset.rare && <Tag minimal intent="warning">Rare</Tag>}
                <small>{preset.tooltip}</small>
              </span>
            </label>
          </li>)}
        </ul> : !loadError && <p role="status">Loading badges…</p>}
        {action === 'add' && key === 'event-winner' && <FormGroup label="Event Winner tooltip" labelFor="bulk-winner-tooltip" helperText="Shown when someone hovers the badge. Leave empty for the default.">
          <InputGroup id="bulk-winner-tooltip" value={tooltip} maxLength={80} placeholder="Won the logo contest" disabled={saving}
            onChange={event => setTooltip(event.currentTarget.value)} />
        </FormGroup>}
        {(loadError || error) && <Callout intent="danger" role="alert">{error || loadError}</Callout>}
      </DialogBody>
      <DialogFooter actions={<>
        <Button type="button" disabled={saving} onClick={onClose}>Cancel</Button>
        <Button type="submit" intent={action === 'remove' ? 'danger' : 'primary'} loading={saving} disabled={!key || saving}>
          {action === 'add' ? 'Add to' : 'Remove from'} {target}
        </Button>
      </>} />
    </form>
  </Dialog>
}
