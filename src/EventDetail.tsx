import { useCallback, useEffect, useState } from 'react'
import { Alert, Button, Callout, H1, Tab, Tabs, Tag } from '@blueprintjs/core'
import { AdminAccessError } from './adminApi'
import { loadEvent, phaseIntents, phaseLabels, visibilityIntents } from './eventsApi'
import type { EventDetail } from './eventsApi'
import EventDetails from './EventDetails'
import EventFields from './EventFields'
import EventReview from './EventReview'
import EventStages from './EventStages'
import EventWinners from './EventWinners'
import { LoadingStatus } from './LoadingState'

export type EventTabProps = {
  detail: EventDetail
  onChange: (detail: EventDetail) => void
  onDirty: (dirty: boolean) => void
  onAccessLost: () => void
}

export default function EventDetailPage({ id, tab, onNavigate, onAccessLost }: {
  id: string
  tab: string
  onNavigate: (path: string) => void
  onAccessLost: () => void
}) {
  const [detail, setDetail] = useState<EventDetail | null>(null)
  const [error, setError] = useState('')
  const [revision, setRevision] = useState(0)
  const [dirty, setDirty] = useState(false)
  const [leaving, setLeaving] = useState<string | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    loadEvent(id, controller.signal)
      .then(result => { if (!controller.signal.aborted) { setDetail(result); setError('') } })
      .catch(cause => {
        if (controller.signal.aborted) return
        if (cause instanceof AdminAccessError) onAccessLost()
        else setError(cause instanceof Error ? cause.message : 'Could not load the event.')
      })
    return () => controller.abort()
  }, [id, revision, onAccessLost])

  useEffect(() => {
    if (!dirty) return
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  const go = useCallback((path: string) => {
    if (dirty) setLeaving(path)
    else onNavigate(path)
  }, [dirty, onNavigate])

  const known = ['details', 'stages', 'fields', 'review', 'winners']
  const selected = known.includes(tab) ? tab : 'details'

  const props = detail && { detail, onChange: setDetail, onDirty: setDirty, onAccessLost }

  return <section className="overview" aria-labelledby="event-heading">
    <header className="overview-heading">
      <div>
        <Button variant="minimal" icon="arrow-left" onClick={() => go('/features/events')}>All events</Button>
        <H1 id="event-heading">{detail?.event.title ?? 'Event'}</H1>
      </div>
      {detail && <div className="admin-heading-actions">
        <Tag minimal intent={visibilityIntents[detail.event.visibility]}>{detail.event.visibility}</Tag>
        <Tag minimal intent={phaseIntents[detail.phase]}>{phaseLabels[detail.phase]}</Tag>
      </div>}
    </header>
    {error && <Callout intent="danger" role="alert">{error} <Button onClick={() => { setError(''); setRevision(next => next + 1) }}>Retry</Button></Callout>}
    {!detail && !error && <LoadingStatus label="Loading event..." />}
    {detail && props && <>
      {!detail.canEdit && <Callout intent="primary" icon="lock">Only admins can change event settings. You can review entries.</Callout>}
      <Tabs id="event-tabs" selectedTabId={selected} onChange={next => go(`/features/events/${id}/${next}`)} renderActiveTabPanelOnly>
        <Tab id="details" title="Details" panel={<EventDetails {...props} onDeleted={() => onNavigate('/features/events')} />} />
        <Tab id="stages" title="Stages" panel={<EventStages {...props} />} />
        <Tab id="fields" title="Entry form" panel={<EventFields {...props} />} />
        <Tab id="review" title={detail.pendingCount > 0 ? `Review (${detail.pendingCount})` : 'Review'} panel={<EventReview {...props} />} />
        <Tab id="winners" title="Winners" panel={<EventWinners {...props} />} />
      </Tabs>
    </>}
    <Alert isOpen={leaving !== null} intent="danger" icon="warning-sign" cancelButtonText="Keep editing" confirmButtonText="Discard changes"
      onCancel={() => setLeaving(null)}
      onConfirm={() => { const path = leaving; setLeaving(null); setDirty(false); if (path) onNavigate(path) }}>
      <p>You have unsaved changes. Leaving now discards them.</p>
    </Alert>
  </section>
}
