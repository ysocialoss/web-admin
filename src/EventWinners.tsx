import { useEffect, useMemo, useState } from 'react'
import { Alert, Button, Callout, Card, Checkbox, FormGroup, InputGroup, NonIdealState, NumericInput, Tag } from '@blueprintjs/core'
import { AdminAccessError } from './adminApi'
import { loadEvent, loadWinners, publishWinners, unpublishWinners } from './eventsApi'
import type { RankedSubmission } from './eventsApi'
import type { EventTabProps } from './EventDetail'
import { formatWhen } from './eventTime'
import { LoadingRows } from './LoadingState'

type Placement = { place: number | null; note: string }
type Loaded = Awaited<ReturnType<typeof loadWinners>>

function titleOf(entry: RankedSubmission, firstKey: string | undefined) {
  const value = firstKey ? entry.data[firstKey] : undefined
  return typeof value === 'string' && value ? value : 'Entry'
}

function initial(entries: RankedSubmission[]) {
  const published = entries.some(entry => entry.place !== null)
  return new Map(entries.map((entry, index) => [entry.id, {
    place: published ? entry.place : index < 3 && entry.votes > 0 ? index + 1 : null,
    note: entry.note ?? '',
  }]))
}

export default function EventWinners({ detail, onChange, onDirty, onAccessLost }: EventTabProps) {
  const id = detail.event.id
  const [data, setData] = useState<Loaded | null>(null)
  const [placements, setPlacements] = useState<Map<string, Placement>>(new Map())
  const [saved, setSaved] = useState('')
  const [badge, setBadge] = useState(false)
  const [badgePlace, setBadgePlace] = useState(1)
  const [badgeReason, setBadgeReason] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [revision, setRevision] = useState(0)
  const [confirming, setConfirming] = useState(false)
  const [unpublishing, setUnpublishing] = useState(false)
  const [busy, setBusy] = useState(false)

  const textKey = detail.event.fields.find(field => field.type === 'text')?.key

  useEffect(() => {
    const controller = new AbortController()
    loadWinners(id, controller.signal)
      .then(result => {
        if (controller.signal.aborted) return
        const start = initial(result.submissions)
        setData(result)
        setPlacements(start)
        setSaved(JSON.stringify([...start]))
        setError('')
      })
      .catch(cause => {
        if (controller.signal.aborted) return
        if (cause instanceof AdminAccessError) onAccessLost()
        else setError(cause instanceof Error ? cause.message : 'Could not load the entries.')
      })
    return () => controller.abort()
  }, [id, revision, onAccessLost])

  const dirty = data !== null && JSON.stringify([...placements]) !== saved

  useEffect(() => {
    onDirty(dirty)
  }, [dirty, onDirty])

  useEffect(() => () => onDirty(false), [onDirty])

  const chosen = useMemo(() => [...placements].filter(([, value]) => value.place !== null), [placements])

  const patch = (entryId: string, change: Partial<Placement>) => {
    setPlacements(current => new Map(current).set(entryId, { ...(current.get(entryId) ?? { place: null, note: '' }), ...change }))
    setNotice('')
  }

  async function refresh() {
    setRevision(next => next + 1)
    try {
      onChange(await loadEvent(id, new AbortController().signal))
    } catch (cause) {
      if (cause instanceof AdminAccessError) onAccessLost()
    }
  }

  async function publish() {
    setConfirming(false)
    setBusy(true)
    setError('')
    try {
      const results = chosen.map(([submissionId, value]) => ({ submissionId, place: value.place ?? 1, note: value.note.trim() || null }))
      const outcome = await publishWinners(id, results, badge ? badgePlace : null, badge ? badgeReason.trim() || null : null)
      setNotice(`Results published.${outcome.skippedBadges ? ` ${outcome.skippedBadges} winner${outcome.skippedBadges === 1 ? '' : 's'} could not get the badge because they already have it or have no free badge slot.` : ''}`)
      await refresh()
    } catch (cause) {
      if (cause instanceof AdminAccessError) onAccessLost()
      else setError(cause instanceof Error ? cause.message : 'Could not publish the results.')
    } finally {
      setBusy(false)
    }
  }

  async function unpublish() {
    setUnpublishing(false)
    setBusy(true)
    setError('')
    try {
      await unpublishWinners(id)
      setNotice('Results unpublished.')
      await refresh()
    } catch (cause) {
      if (cause instanceof AdminAccessError) onAccessLost()
      else setError(cause instanceof Error ? cause.message : 'Could not unpublish the results.')
    } finally {
      setBusy(false)
    }
  }

  const canEdit = detail.canEdit && data?.canEdit !== false

  return <div className="admin-event-form">
    {error && <Callout intent="danger" role="alert">{error} {!data && <Button onClick={() => { setError(''); setRevision(next => next + 1) }}>Retry</Button>}</Callout>}
    {!data && !error && <LoadingRows />}
    {data?.resultsPublishedAt && <Callout intent="success" icon="endorsed">Results were published on {formatWhen(data.resultsPublishedAt)}. Saving again updates them.</Callout>}
    {data && !data.submissions.length && <NonIdealState icon="timeline-bar-chart" title="No approved entries" description="Approve entries in the Review tab first." />}
    {data && data.submissions.length > 0 && <>
      <Callout icon="info-sign">
        Entries are ranked by votes. Give each winner a placement; the same placement can be used twice for a tie. Entries without a placement are not listed.
      </Callout>
      {data.submissions.map((entry, index) => {
        const value = placements.get(entry.id) ?? { place: null, note: '' }
        return <Card key={entry.id} className="admin-event-entry">
          <div className="admin-event-stage-head">
            <div>
              <Tag minimal>#{index + 1}</Tag>{' '}
              <strong>{titleOf(entry, textKey)}</strong>{' '}
              <span className="bp6-text-muted">by {entry.author ? '@' + entry.author.handle : 'a deleted account'}</span>
            </div>
            <Tag intent="primary" round>{entry.votes} {entry.votes === 1 ? 'vote' : 'votes'}</Tag>
          </div>
          <div className="admin-event-stage-grid">
            <FormGroup label="Placement" labelFor={`place-${entry.id}`} helperText="Empty means not a winner.">
              <NumericInput id={`place-${entry.id}`} min={1} max={100} value={value.place ?? ''} placeholder="None" disabled={!canEdit || busy}
                onValueChange={(number, text) => patch(entry.id, { place: text === '' || !Number.isFinite(number) ? null : Math.max(1, Math.min(100, Math.round(number))) })} />
            </FormGroup>
            <FormGroup label="Note shown with the result" labelFor={`note-${entry.id}`}>
              <InputGroup id={`note-${entry.id}`} value={value.note} maxLength={500} disabled={!canEdit || busy}
                onChange={e => patch(entry.id, { note: e.currentTarget.value })} />
            </FormGroup>
          </div>
        </Card>
      })}
      {canEdit && <Card>
        <Checkbox label="Give the winner badge to members placed up to" checked={badge} disabled={busy} onChange={e => setBadge(e.currentTarget.checked)} />
        {badge && <FormGroup label="Highest placement that gets the badge" labelFor="badge-place">
          <NumericInput id="badge-place" min={1} max={100} value={badgePlace} disabled={busy}
            onValueChange={value => setBadgePlace(Number.isFinite(value) ? Math.max(1, Math.min(100, Math.round(value))) : 1)} />
        </FormGroup>}
        {badge && <FormGroup label="Badge tooltip" labelFor="badge-reason" helperText="Shown when someone hovers the badge. Leave empty for the default, Won a community event.">
          <InputGroup id="badge-reason" value={badgeReason} maxLength={80} placeholder="Won the logo contest" disabled={busy}
            onChange={e => setBadgeReason(e.currentTarget.value)} />
        </FormGroup>}
      </Card>}
      {notice && <Callout intent="success" icon="tick" role="status">{notice}</Callout>}
      {canEdit && <div className="admin-heading-actions">
        <Button intent="primary" loading={busy} disabled={!chosen.length || (!dirty && Boolean(data.resultsPublishedAt))} onClick={() => setConfirming(true)}>
          {data.resultsPublishedAt ? 'Update results' : 'Publish results'}
        </Button>
        {data.resultsPublishedAt && <Button intent="danger" variant="minimal" disabled={busy} onClick={() => setUnpublishing(true)}>Unpublish results</Button>}
      </div>}
    </>}
    {data && !data.submissions.length && notice && <Callout intent="success" icon="tick" role="status">{notice}</Callout>}
    <Alert isOpen={confirming} intent="primary" cancelButtonText="Cancel" confirmButtonText="Publish" onCancel={() => setConfirming(false)} onConfirm={() => void publish()}>
      <p>Publish results for {chosen.length} {chosen.length === 1 ? 'entry' : 'entries'}? Members will see the winners right away.{badge && ` Members placed up to ${badgePlace} also get the winner badge.`}</p>
    </Alert>
    <Alert isOpen={unpublishing} intent="danger" cancelButtonText="Cancel" confirmButtonText="Unpublish" onCancel={() => setUnpublishing(false)} onConfirm={() => void unpublish()}>
      <p>Hide the results again? Badges that were already given stay.</p>
    </Alert>
  </div>
}
