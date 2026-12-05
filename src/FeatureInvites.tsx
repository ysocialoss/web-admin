import { useEffect, useState } from 'react'
import { Alert, Button, Callout, Card, Classes, FormGroup, H1, NumericInput } from '@blueprintjs/core'
import { AdminAccessError, AdminRoleRequiredError, adminRequest, inviteDefault, setInviteDefault } from './adminApi'
import type { InviteDefault } from './adminApi'
import { LoadingStatus } from './LoadingState'

const clamp = (value: number) => Number.isFinite(value) ? Math.max(0, Math.min(1000, Math.round(value))) : 0

export default function FeatureInvites({ onAccessLost }: { onAccessLost: () => void }) {
  const [data, setData] = useState<InviteDefault | null>(null)
  const [value, setValue] = useState(0)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [saving, setSaving] = useState(false)
  const [pending, setPending] = useState<number | null | undefined>(undefined)
  const [revision, setRevision] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    adminRequest('/api/admin/features/invites', controller.signal)
      .then(result => {
        if (controller.signal.aborted) return
        const loaded = inviteDefault.parse(result)
        setData(loaded)
        setValue(loaded.allowance)
      })
      .catch(cause => {
        if (controller.signal.aborted) return
        if (cause instanceof AdminAccessError) onAccessLost()
        else setError(cause instanceof Error ? cause.message : 'Could not load the invite settings.')
      })
    return () => controller.abort()
  }, [revision, onAccessLost])

  async function save(allowance: number | null) {
    setSaving(true)
    setError('')
    try {
      const saved = await setInviteDefault(allowance)
      setData(saved)
      setValue(saved.allowance)
      setNotice(allowance === null
        ? `Back to the server default of ${saved.standard} invites.`
        : `Every member without a custom allowance can now send ${saved.allowance} invites.`)
      setPending(undefined)
    } catch (cause) {
      setPending(undefined)
      if (cause instanceof AdminAccessError) onAccessLost()
      else if (cause instanceof AdminRoleRequiredError) setError('Only admins can change the default invite allowance.')
      else setError(cause instanceof Error ? cause.message : 'Could not save the default invite allowance.')
    } finally {
      setSaving(false)
    }
  }

  return <section className="overview" aria-labelledby="feature-invites-heading">
    <header className="overview-heading">
      <H1 id="feature-invites-heading">Invites</H1>
    </header>
    {error && <Callout intent="danger" role="alert">{error} {!data && <Button onClick={() => { setError(''); setRevision(next => next + 1) }}>Retry</Button>}</Callout>}
    {!data && !error && <LoadingStatus label="Loading invite settings…" />}
    {data && <Card>
      <p>
        Every member can send <strong>{data.allowance}</strong> {data.allowance === 1 ? 'invite' : 'invites'} unless an admin gave them
        a custom allowance. Changing the number applies to all {data.followingUsers} members who follow the default at once.
        {' '}{data.customUsers} {data.customUsers === 1 ? 'member has' : 'members have'} a custom allowance and keep it.
      </p>
      <p className={Classes.TEXT_MUTED}>
        {data.changed ? `The server default is ${data.standard}. The value below replaces it.` : `Using the server default of ${data.standard}.`}
        {' '}Open and redeemed invites count towards the allowance. Lowering it never removes invites that were already sent.
      </p>
      {!data.canEdit && <Callout intent="primary" icon="lock">Only admins can change the default invite allowance.</Callout>}
      {notice && <Callout intent="success" icon="tick" role="status">{notice}</Callout>}
      <form onSubmit={event => { event.preventDefault(); if (value !== data.allowance) setPending(value) }}>
        <FormGroup label="Default invite allowance" labelFor="default-invite-allowance">
          <NumericInput id="default-invite-allowance" min={0} max={1000} value={value} fill
            disabled={!data.canEdit || saving} onValueChange={next => { setValue(clamp(next)); setNotice('') }} />
        </FormGroup>
        <div className="admin-heading-actions">
          <Button type="submit" intent="primary" loading={saving} disabled={!data.canEdit || saving || value === data.allowance}>Save</Button>
          <Button disabled={!data.canEdit || saving || !data.changed} onClick={() => setPending(null)}>Use server default</Button>
        </div>
      </form>
    </Card>}
    {data && pending !== undefined && <Alert isOpen intent="primary" icon="envelope" loading={saving}
      cancelButtonText="Cancel" confirmButtonText="Change for everyone"
      onCancel={() => setPending(undefined)} onConfirm={() => void save(pending)}>
      <p>
        {pending === null ? `Go back to the server default of ${data.standard}` : `Set the default to ${pending}`} for
        the {data.followingUsers} members who follow the default? Members with a custom allowance are not affected.
      </p>
    </Alert>}
  </section>
}
