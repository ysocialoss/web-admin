import { useEffect, useState } from 'react'
import { Button, Callout, Dialog, DialogBody, DialogFooter, FormGroup, H1, HTMLTable, InputGroup, NonIdealState, SegmentedControl, Tag } from '@blueprintjs/core'
import { AdminAccessError, AdminRoleRequiredError } from './adminApi'
import { createEvent, loadEvents, phaseIntents, phaseLabels, visibilityIntents } from './eventsApi'
import { slugPattern, slugify } from './eventTime'
import EventDetailPage from './EventDetail'
import { LoadingRows } from './LoadingState'

const routePattern = /^\/features\/events(?:\/([0-9a-f-]{36}))?(?:\/([a-z]+))?\/?$/
const filters = ['all', 'draft', 'published', 'archived'] as const

type Loaded = Awaited<ReturnType<typeof loadEvents>>

export default function Events({ pathname, onNavigate, onAccessLost }: {
  pathname: string
  onNavigate: (path: string) => void
  onAccessLost: () => void
}) {
  const match = routePattern.exec(pathname)
  if (match?.[1]) return <EventDetailPage key={match[1]} id={match[1]} tab={match[2] ?? 'details'} onNavigate={onNavigate} onAccessLost={onAccessLost} />
  return <EventList onNavigate={onNavigate} onAccessLost={onAccessLost} />
}

function EventList({ onNavigate, onAccessLost }: { onNavigate: (path: string) => void; onAccessLost: () => void }) {
  const [data, setData] = useState<Loaded | null>(null)
  const [error, setError] = useState('')
  const [revision, setRevision] = useState(0)
  const [filter, setFilter] = useState<(typeof filters)[number]>('all')
  const [creating, setCreating] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    loadEvents(controller.signal)
      .then(result => { if (!controller.signal.aborted) { setData(result); setError('') } })
      .catch(cause => {
        if (controller.signal.aborted) return
        if (cause instanceof AdminAccessError) onAccessLost()
        else setError(cause instanceof Error ? cause.message : 'Could not load the events.')
      })
    return () => controller.abort()
  }, [revision, onAccessLost])

  const rows = data?.events.filter(event => filter === 'all' || event.visibility === filter) ?? []

  return <section className="overview" aria-labelledby="events-heading">
    <header className="overview-heading">
      <H1 id="events-heading">Events</H1>
      <div className="admin-heading-actions">
        <SegmentedControl aria-label="Event visibility" value={filter} onValueChange={value => setFilter(value as typeof filter)}
          options={filters.map(value => ({ value, label: value === 'all' ? 'All' : value[0].toUpperCase() + value.slice(1) }))} />
        {data?.canEdit && <Button intent="primary" icon="add" onClick={() => setCreating(true)}>New event</Button>}
      </div>
    </header>
    {error && <Callout intent="danger" role="alert">{error} <Button onClick={() => { setError(''); setRevision(next => next + 1) }}>Retry</Button></Callout>}
    {!data && !error && <LoadingRows />}
    {data && !rows.length && <NonIdealState icon="calendar" title="No events" description={filter === 'all' ? 'Create the first event.' : 'No events with this visibility.'} />}
    {data && rows.length > 0 && <HTMLTable striped interactive className="overview-table">
      <thead><tr><th>Event</th><th>Visibility</th><th>Phase</th><th>Stage</th><th>Entries</th></tr></thead>
      <tbody>{rows.map(event => <tr key={event.id} tabIndex={0}
        onClick={() => onNavigate(`/features/events/${event.id}`)}
        onKeyDown={key => { if (key.key === 'Enter') onNavigate(`/features/events/${event.id}`) }}>
        <td><strong>{event.title}</strong><br /><span className="bp6-text-muted">{event.slug}</span></td>
        <td><Tag minimal intent={visibilityIntents[event.visibility]}>{event.visibility}</Tag></td>
        <td><Tag minimal intent={phaseIntents[event.phase]}>{phaseLabels[event.phase]}</Tag></td>
        <td>{event.stageTitle ?? 'None'}</td>
        <td>{event.submissionCount}{event.pendingCount > 0 && <> <Tag intent="warning" round>{event.pendingCount} to review</Tag></>}</td>
      </tr>)}</tbody>
    </HTMLTable>}
    {creating && <CreateDialog onClose={() => setCreating(false)} onAccessLost={onAccessLost}
      onCreated={id => { setCreating(false); onNavigate(`/features/events/${id}`) }} />}
  </section>
}

function CreateDialog({ onClose, onCreated, onAccessLost }: { onClose: () => void; onCreated: (id: string) => void; onAccessLost: () => void }) {
  const [title, setTitle] = useState('')
  const [slug, setSlug] = useState('')
  const [edited, setEdited] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const valid = title.trim().length > 0 && slugPattern.test(slug)

  async function submit() {
    if (!valid || saving) return
    setSaving(true)
    setError('')
    try {
      onCreated((await createEvent(slug, title.trim())).event.id)
    } catch (cause) {
      if (cause instanceof AdminAccessError) onAccessLost()
      else if (cause instanceof AdminRoleRequiredError) setError('Only admins can create events.')
      else setError(cause instanceof Error ? cause.message : 'Could not create the event.')
      setSaving(false)
    }
  }

  return <Dialog isOpen title="New event" isCloseButtonShown={!saving} canEscapeKeyClose={!saving} canOutsideClickClose={!saving} onClose={onClose}>
    <form onSubmit={event => { event.preventDefault(); void submit() }}>
      <DialogBody>
        <FormGroup label="Title" labelFor="event-title">
          <InputGroup id="event-title" value={title} maxLength={120} autoFocus disabled={saving}
            onChange={event => { setTitle(event.currentTarget.value); if (!edited) setSlug(slugify(event.currentTarget.value)) }} />
        </FormGroup>
        <FormGroup label="Address" labelFor="event-slug" helperText="Lowercase letters, numbers and hyphens. It cannot be changed later.">
          <InputGroup id="event-slug" value={slug} maxLength={49} disabled={saving} leftElement={<span className="admin-slug-prefix">/events/</span>}
            intent={slug && !slugPattern.test(slug) ? 'danger' : 'none'}
            onChange={event => { setEdited(true); setSlug(event.currentTarget.value.toLowerCase()) }} />
        </FormGroup>
        {error && <Callout intent="danger" role="alert">{error}</Callout>}
      </DialogBody>
      <DialogFooter actions={<>
        <Button disabled={saving} onClick={onClose}>Cancel</Button>
        <Button type="submit" intent="primary" loading={saving} disabled={!valid}>Create draft</Button>
      </>} />
    </form>
  </Dialog>
}
