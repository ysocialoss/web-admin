import { useState } from 'react'
import { Button, Callout, Dialog, DialogBody, DialogFooter, FormGroup, NumericInput } from '@blueprintjs/core'
import { AdminAccessError, AdminRoleRequiredError, setInviteAllowance } from './adminApi'
import type { ManagedUser } from './adminApi'

type Invites = { allowance: number, override: number | null, used: number, remaining: number }

export function UserInvitesDialog({ user, invites, onClose, onSaved, onAccessLost }: {
  user: Pick<ManagedUser, 'id' | 'handle'>
  invites: Invites
  onClose: () => void
  onSaved: () => void
  onAccessLost: () => void
}) {
  const [value, setValue] = useState(invites.allowance)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  async function save(allowance: number | null) {
    if (saving) return
    setSaving(true)
    setError('')
    try {
      await setInviteAllowance(user.id, allowance)
      onSaved()
    } catch (cause) {
      if (cause instanceof AdminAccessError) onAccessLost()
      else if (cause instanceof AdminRoleRequiredError) setError('Only admins can change invite allowances.')
      else setError(cause instanceof Error ? cause.message : 'Could not save the invite allowance.')
    } finally {
      setSaving(false)
    }
  }

  return <Dialog isOpen title={`Invites for ${user.handle}`} icon="envelope"
    onClose={() => { if (!saving) onClose() }}
    isCloseButtonShown={!saving} canEscapeKeyClose={!saving} canOutsideClickClose={!saving}>
    <form onSubmit={event => { event.preventDefault(); void save(value) }}>
      <DialogBody>
        <p>
          {invites.used} of {invites.allowance} invites used, {invites.remaining} remaining.
          {invites.override === null ? ' This account uses the default allowance.' : ' This account has a custom allowance.'}
        </p>
        <FormGroup label="Invite allowance" labelFor="invite-allowance"
          helperText="Every invite link the member ever created counts: open, used, expired and revoked.">
          <NumericInput id="invite-allowance" min={0} max={1000} value={value} disabled={saving} fill
            onValueChange={next => setValue(Number.isFinite(next) ? Math.max(0, Math.min(1000, Math.round(next))) : 0)} />
        </FormGroup>
        {error && <Callout intent="danger" role="alert">{error}</Callout>}
      </DialogBody>
      <DialogFooter actions={<>
        <Button disabled={saving} onClick={onClose}>Cancel</Button>
        <Button type="submit" intent="primary" loading={saving} disabled={saving || value === invites.allowance && invites.override !== null}>Save</Button>
      </>}>
        <Button disabled={saving || invites.override === null} onClick={() => void save(null)}>Reset to default</Button>
      </DialogFooter>
    </form>
  </Dialog>
}
