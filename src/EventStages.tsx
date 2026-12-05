import { useEffect, useMemo, useState } from 'react'
import { Button, ButtonGroup, Callout, Card, Classes, FormGroup, H4, HTMLSelect, InputGroup, Tag, TextArea } from '@blueprintjs/core'
import { AdminAccessError } from './adminApi'
import { saveStages, setStageOverride, stageKindHints, stageKindLabels, stageKinds } from './eventsApi'
import type { EventDetail, StageKind } from './eventsApi'
import type { EventTabProps } from './EventDetail'
import { formatWhen, fromLocalInput, toLocalInput } from './eventTime'

type Row = { key: string; id?: string; kind: StageKind; title: string; blurb: string; startsAt: string; endsAt: string }

const day = 24 * 60 * 60 * 1000
let counter = 0
const nextKey = () => `row-${counter++}`

const rowsOf = (detail: EventDetail): Row[] => detail.stages.map(stage => ({
  key: nextKey(),
  id: stage.id,
  kind: stage.kind,
  title: stage.title,
  blurb: stage.blurb,
  startsAt: toLocalInput(stage.startsAt),
  endsAt: toLocalInput(stage.endsAt),
}))

const snapshot = (rows: Row[]) => JSON.stringify(rows.map(({ key: _key, ...row }) => row))

function problems(rows: Row[]) {
  const found = new Map<string, string>()
  const timed = rows.map(row => ({ row, start: new Date(row.startsAt).getTime(), end: new Date(row.endsAt).getTime() }))
  for (const { row, start, end } of timed) {
    if (!row.title.trim()) found.set(row.key, 'Give the stage a title.')
    else if (Number.isNaN(start) || Number.isNaN(end)) found.set(row.key, 'Choose a start and an end.')
    else if (end <= start) found.set(row.key, 'The end must be after the start.')
  }
  const ordered = timed.filter(item => !found.has(item.row.key)).sort((a, b) => a.start - b.start)
  for (let i = 1; i < ordered.length; i += 1) {
    if (ordered[i].start < ordered[i - 1].end) {
      found.set(ordered[i].row.key, 'This stage starts before the previous one ends.')
    }
  }
  return found
}

export default function EventStages({ detail, onChange, onDirty, onAccessLost }: EventTabProps) {
  const { canEdit } = detail
  const [rows, setRows] = useState<Row[]>(() => rowsOf(detail))
  const [saved, setSaved] = useState(() => snapshot(rows))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [overrideId, setOverrideId] = useState('')
  const [overriding, setOverriding] = useState(false)
  const dirty = snapshot(rows) !== saved
  const issues = useMemo(() => problems(rows), [rows])

  useEffect(() => {
    onDirty(dirty)
  }, [dirty, onDirty])

  useEffect(() => () => onDirty(false), [onDirty])

  const patch = (key: string, change: Partial<Row>) => {
    setRows(current => current.map(row => row.key === key ? { ...row, ...change } : row))
    setNotice('')
  }

  function add() {
    const last = rows.map(row => new Date(row.endsAt).getTime()).filter(Number.isFinite).sort((a, b) => b - a)[0]
    const start = new Date(last ?? Date.now())
    start.setSeconds(0, 0)
    const end = new Date(start.getTime() + 7 * day)
    const key = nextKey()
    setRows(current => [...current, {
      key,
      kind: current.length ? 'submission' : 'info',
      title: '',
      blurb: '',
      startsAt: toLocalInput(start.toISOString()),
      endsAt: toLocalInput(end.toISOString()),
    }])
    setNotice('')
  }

  function move(index: number, by: -1 | 1) {
    const other = index + by
    if (other < 0 || other >= rows.length) return
    setRows(current => {
      const next = [...current]
      const a = next[index]
      const b = next[other]
      next[index] = { ...b, startsAt: a.startsAt, endsAt: a.endsAt }
      next[other] = { ...a, startsAt: b.startsAt, endsAt: b.endsAt }
      return next
    })
    setNotice('')
  }

  async function save() {
    setSaving(true)
    setError('')
    try {
      const payload = rows.map(row => ({
        ...(row.id ? { id: row.id } : {}),
        kind: row.kind,
        title: row.title.trim(),
        blurb: row.blurb.trim(),
        startsAt: fromLocalInput(row.startsAt) ?? '',
        endsAt: fromLocalInput(row.endsAt) ?? '',
      }))
      const next = await saveStages(detail.event.id, payload)
      onChange(next)
      const fresh = rowsOf(next)
      setRows(fresh)
      setSaved(snapshot(fresh))
      setNotice('Stages saved.')
    } catch (cause) {
      if (cause instanceof AdminAccessError) onAccessLost()
      else setError(cause instanceof Error ? cause.message : 'Could not save the stages.')
    } finally {
      setSaving(false)
    }
  }

  async function override(stageId: string | null) {
    setOverriding(true)
    setError('')
    try {
      onChange(await setStageOverride(detail.event.id, stageId))
      setNotice(stageId ? 'The stage is now forced.' : 'Back to the schedule.')
    } catch (cause) {
      if (cause instanceof AdminAccessError) onAccessLost()
      else setError(cause instanceof Error ? cause.message : 'Could not change the stage.')
    } finally {
      setOverriding(false)
    }
  }

  const current = detail.stages.find(stage => stage.id === detail.currentStageId)
  const next = detail.stages.find(stage => stage.id === detail.nextStageId)
  const disabled = !canEdit || saving

  return <div className="admin-event-form">
    <Card>
      <H4>Right now</H4>
      <p>
        {current ? <>Current stage: <strong>{current.title}</strong> ({stageKindLabels[current.kind]}), until {formatWhen(current.endsAt)}.</> : 'No stage is active.'}
        {' '}{next && <>Next: <strong>{next.title}</strong> at {formatWhen(next.startsAt)}.</>}
      </p>
      {detail.overridden && <Callout intent="warning" icon="lock">
        A stage is forced. The schedule is ignored until you return to it.
      </Callout>}
      {canEdit && detail.stages.length > 0 && <div className="admin-heading-actions">
        <HTMLSelect aria-label="Stage to force" value={overrideId} disabled={overriding} onChange={e => setOverrideId(e.currentTarget.value)}>
          <option value="">Choose a stage</option>
          {detail.stages.map(stage => <option key={stage.id} value={stage.id}>{stage.title}</option>)}
        </HTMLSelect>
        <Button disabled={!overrideId} loading={overriding} onClick={() => void override(overrideId)}>Force this stage now</Button>
        <Button disabled={!detail.overridden} loading={overriding} onClick={() => void override(null)}>Return to schedule</Button>
      </div>}
      <p className={Classes.TEXT_MUTED}>The current stage normally follows the clock. Forcing a stage lets you open or close a phase early.</p>
    </Card>

    {rows.map((row, index) => <Card key={row.key} className="admin-event-stage">
      <div className="admin-event-stage-head">
        <Tag minimal>{index + 1}</Tag>
        <ButtonGroup variant="minimal">
          <Button icon="arrow-up" aria-label={`Move ${row.title || 'stage'} up`} disabled={disabled || index === 0} onClick={() => move(index, -1)} />
          <Button icon="arrow-down" aria-label={`Move ${row.title || 'stage'} down`} disabled={disabled || index === rows.length - 1} onClick={() => move(index, 1)} />
          <Button icon="trash" intent="danger" aria-label={`Remove ${row.title || 'stage'}`} disabled={disabled}
            onClick={() => { setRows(current => current.filter(item => item.key !== row.key)); setNotice('') }} />
        </ButtonGroup>
      </div>
      <div className="admin-event-stage-grid">
        <FormGroup label="Title" labelFor={`${row.key}-title`}>
          <InputGroup id={`${row.key}-title`} value={row.title} maxLength={80} disabled={disabled} onChange={e => patch(row.key, { title: e.currentTarget.value })} />
        </FormGroup>
        <FormGroup label="Kind" labelFor={`${row.key}-kind`} helperText={stageKindHints[row.kind]}>
          <HTMLSelect id={`${row.key}-kind`} value={row.kind} disabled={disabled} onChange={e => patch(row.key, { kind: e.currentTarget.value as StageKind })}>
            {stageKinds.map(kind => <option key={kind} value={kind}>{stageKindLabels[kind]}</option>)}
          </HTMLSelect>
        </FormGroup>
        <FormGroup label="Starts" labelFor={`${row.key}-start`}>
          <input id={`${row.key}-start`} type="datetime-local" className={Classes.INPUT} value={row.startsAt} disabled={disabled}
            onChange={e => patch(row.key, { startsAt: e.currentTarget.value })} />
        </FormGroup>
        <FormGroup label="Ends" labelFor={`${row.key}-end`}>
          <input id={`${row.key}-end`} type="datetime-local" className={Classes.INPUT} value={row.endsAt} disabled={disabled}
            onChange={e => patch(row.key, { endsAt: e.currentTarget.value })} />
        </FormGroup>
      </div>
      <FormGroup label="Short description" labelFor={`${row.key}-blurb`}>
        <TextArea id={`${row.key}-blurb`} fill rows={2} maxLength={500} value={row.blurb} disabled={disabled}
          onChange={e => patch(row.key, { blurb: e.currentTarget.value })} />
      </FormGroup>
      {issues.get(row.key) && <Callout intent="danger" role="alert">{issues.get(row.key)}</Callout>}
    </Card>)}

    {!rows.length && <Callout icon="info-sign">This event has no stages yet. It cannot be published until it has at least one.</Callout>}
    {error && <Callout intent="danger" role="alert">{error}</Callout>}
    {notice && <Callout intent="success" icon="tick" role="status">{notice}</Callout>}
    {canEdit && <div className="admin-heading-actions">
      <Button icon="add" disabled={disabled || rows.length >= 12} onClick={add}>Add stage</Button>
      <Button intent="primary" loading={saving} disabled={!dirty || issues.size > 0} onClick={() => void save()}>Save stages</Button>
      <Button disabled={!dirty || saving} onClick={() => { setRows(rowsOf(detail)); setNotice('') }}>Discard changes</Button>
    </div>}
  </div>
}
