import { useCallback, useEffect, useState } from 'react'
import { Button, ButtonGroup, Callout, Card, Dialog, DialogBody, DialogFooter, FormGroup, NonIdealState, SegmentedControl, Tag, TextArea } from '@blueprintjs/core'
import type { Intent } from '@blueprintjs/core'
import { AdminAccessError } from './adminApi'
import { loadEvent, loadSubmissions, reviewSubmission, submissionImageUrl, submissionStatuses } from './eventsApi'
import type { EventDetail, EventField, EventSubmission, ReviewDecision, SubmissionStatus } from './eventsApi'
import type { EventTabProps } from './EventDetail'
import { formatWhen } from './eventTime'
import { LoadingRows } from './LoadingState'

type Filter = SubmissionStatus | 'all'
type Page = Awaited<ReturnType<typeof loadSubmissions>>

const statusIntents: Record<SubmissionStatus, Intent> = { pending: 'warning', approved: 'success', rejected: 'danger', withdrawn: 'none' }

export default function EventReview({ detail, onChange, onAccessLost }: EventTabProps) {
  const [filter, setFilter] = useState<Filter>('pending')
  const [page, setPage] = useState(1)
  const [data, setData] = useState<Page | null>(null)
  const [error, setError] = useState('')
  const [revision, setRevision] = useState(0)
  const [reviewing, setReviewing] = useState<{ entry: EventSubmission; status: ReviewDecision['status'] } | null>(null)
  const id = detail.event.id

  useEffect(() => {
    const controller = new AbortController()
    loadSubmissions(id, filter === 'all' ? null : filter, page, controller.signal)
      .then(result => { if (!controller.signal.aborted) { setData(result); setError('') } })
      .catch(cause => {
        if (controller.signal.aborted) return
        if (cause instanceof AdminAccessError) onAccessLost()
        else setError(cause instanceof Error ? cause.message : 'Could not load the entries.')
      })
    return () => controller.abort()
  }, [id, filter, page, revision, onAccessLost])

  const refresh = useCallback(async () => {
    setRevision(next => next + 1)
    try {
      onChange(await loadEvent(id, new AbortController().signal))
    } catch (cause) {
      if (cause instanceof AdminAccessError) onAccessLost()
    }
  }, [id, onChange, onAccessLost])

  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1

  return <div className="admin-event-form">
    <SegmentedControl aria-label="Entry status" value={filter} onValueChange={value => { setData(null); setPage(1); setFilter(value as Filter) }}
      options={[...submissionStatuses, 'all'].map(value => ({ value, label: value[0].toUpperCase() + value.slice(1) }))} />
    {error && <Callout intent="danger" role="alert">{error} <Button onClick={() => { setError(''); setRevision(next => next + 1) }}>Retry</Button></Callout>}
    {!data && !error && <LoadingRows />}
    {data && !data.submissions.length && <NonIdealState icon="inbox" title="No entries" description={filter === 'pending' ? 'Nothing is waiting for review.' : 'No entries with this status.'} />}
    {data?.submissions.map(entry => <EntryCard key={entry.id} entry={entry} eventId={id} fields={detail.event.fields} anonymize={detail.event.settings.anonymize} onReview={status => setReviewing({ entry, status })} />)}
    {data && pages > 1 && <div className="admin-heading-actions">
      <Button disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button>
      <span>Page {page} of {pages}</span>
      <Button disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</Button>
    </div>}
    {reviewing && <ReviewDialog entry={reviewing.entry} status={reviewing.status} eventId={id} onClose={() => setReviewing(null)} onAccessLost={onAccessLost}
      onDone={() => { setReviewing(null); void refresh() }} />}
  </div>
}

function Value({ field, entry, eventId }: { field: EventField; entry: EventSubmission; eventId: string }) {
  const value = entry.data[field.key]
  if (value === undefined) return <span className="bp6-text-muted">Not answered</span>
  if (field.type === 'checkbox') return <>{value ? 'Yes' : 'No'}</>
  if (field.type === 'image' && typeof value === 'string') {
    const image = entry.images.find(item => item.id === value)
    return image ? <a href={submissionImageUrl(eventId, entry.id, image.id)} target="_blank" rel="noopener noreferrer">
      <img className="admin-event-entry-image" src={submissionImageUrl(eventId, entry.id, image.id)} alt={field.label}
        width={image.width} height={image.height} loading="lazy" />
    </a> : <span className="bp6-text-muted">Image missing</span>
  }
  if (field.type === 'url' && typeof value === 'string') return <a href={value} target="_blank" rel="noopener noreferrer">{value}</a>
  return <span className="admin-event-entry-text">{String(value)}</span>
}

function EntryCard({ entry, eventId, fields, anonymize, onReview }: {
  entry: EventSubmission
  eventId: string
  fields: EventDetail['event']['fields']
  anonymize: boolean
  onReview: (status: ReviewDecision['status']) => void
}) {
  const editable = entry.status !== 'withdrawn'
  return <Card className="admin-event-entry">
    <div className="admin-event-stage-head">
      <div>
        <Tag intent={statusIntents[entry.status]} minimal>{entry.status}</Tag>{' '}
        <strong>{entry.author ? '@' + entry.author.handle : 'Deleted account'}</strong>
        {anonymize && <span className="bp6-text-muted"> (hidden from the public)</span>}
        <div className="bp6-text-muted">Sent {formatWhen(entry.createdAt)}{entry.updatedAt !== entry.createdAt && `, edited ${formatWhen(entry.updatedAt)}`} · {entry.votes} {entry.votes === 1 ? 'vote' : 'votes'}</div>
      </div>
      {editable && <ButtonGroup>
        <Button intent="success" icon="tick" disabled={entry.status === 'approved'} onClick={() => onReview('approved')}>Approve</Button>
        <Button intent="danger" icon="cross" disabled={entry.status === 'rejected'} onClick={() => onReview('rejected')}>Reject</Button>
        {entry.status !== 'pending' && <Button icon="undo" onClick={() => onReview('pending')}>Back to pending</Button>}
      </ButtonGroup>}
    </div>
    <dl className="admin-event-answers">
      {fields.map(field => <div key={field.key}>
        <dt>{field.label}</dt>
        <dd><Value field={field} entry={entry} eventId={eventId} /></dd>
      </div>)}
    </dl>
    {entry.feedback && <Callout intent="danger" icon="comment" title="Shown to the author">{entry.feedback}</Callout>}
    {entry.reviewNote && <Callout icon="lock" title="Private note">{entry.reviewNote}</Callout>}
  </Card>
}

function ReviewDialog({ entry, status, eventId, onClose, onDone, onAccessLost }: {
  entry: EventSubmission
  status: ReviewDecision['status']
  eventId: string
  onClose: () => void
  onDone: () => void
  onAccessLost: () => void
}) {
  const [feedback, setFeedback] = useState(status === 'rejected' ? entry.feedback ?? '' : '')
  const [note, setNote] = useState(entry.reviewNote ?? '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const title = status === 'approved' ? 'Approve entry' : status === 'rejected' ? 'Reject entry' : 'Move back to pending'
  const valid = status !== 'rejected' || feedback.trim().length > 0

  async function submit() {
    if (!valid || saving) return
    setSaving(true)
    setError('')
    try {
      await reviewSubmission(eventId, entry.id, { status, reviewNote: note.trim() || null, feedback: status === 'rejected' ? feedback.trim() : null })
      onDone()
    } catch (cause) {
      setSaving(false)
      if (cause instanceof AdminAccessError) onAccessLost()
      else setError(cause instanceof Error ? cause.message : 'Could not save the decision.')
    }
  }

  return <Dialog isOpen title={title} isCloseButtonShown={!saving} canEscapeKeyClose={!saving} canOutsideClickClose={!saving} onClose={onClose}>
    <form onSubmit={event => { event.preventDefault(); void submit() }}>
      <DialogBody>
        {status === 'rejected' && <FormGroup label="Reason shown to the author" labelFor="review-feedback" helperText="The author sees this. Explain what was wrong so they can fix it.">
          <TextArea id="review-feedback" fill rows={4} maxLength={1000} value={feedback} disabled={saving} autoFocus onChange={e => setFeedback(e.currentTarget.value)} />
        </FormGroup>}
        <FormGroup label="Private note" labelFor="review-note" helperText="Only staff can see this.">
          <TextArea id="review-note" fill rows={3} maxLength={2000} value={note} disabled={saving} onChange={e => setNote(e.currentTarget.value)} />
        </FormGroup>
        {error && <Callout intent="danger" role="alert">{error}</Callout>}
      </DialogBody>
      <DialogFooter actions={<>
        <Button disabled={saving} onClick={onClose}>Cancel</Button>
        <Button type="submit" loading={saving} disabled={!valid} intent={status === 'rejected' ? 'danger' : status === 'approved' ? 'success' : 'primary'}>{title}</Button>
      </>} />
    </form>
  </Dialog>
}
