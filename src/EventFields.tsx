import { useEffect, useMemo, useState } from 'react'
import { Button, ButtonGroup, Callout, Card, Checkbox, FormGroup, HTMLSelect, InputGroup, NumericInput, TextArea } from '@blueprintjs/core'
import { AdminAccessError } from './adminApi'
import { fieldTypeLabels, fieldTypes, updateEvent } from './eventsApi'
import type { EventField, FieldType } from './eventsApi'
import type { EventTabProps } from './EventDetail'

type Row = { key: string; uid: string; label: string; type: FieldType; required: boolean; help: string; maxLength: number | null; choices: string; existing: boolean }

const keyPattern = /^[a-z][a-z0-9_]{0,31}$/
let counter = 0
const nextUid = () => `field-${counter++}`

const toRows = (fields: EventField[]): Row[] => fields.map(field => ({
  key: field.key,
  uid: nextUid(),
  label: field.label,
  type: field.type,
  required: field.required,
  help: field.help ?? '',
  maxLength: field.maxLength ?? null,
  choices: (field.choices ?? []).join('\n'),
  existing: true,
}))

const choicesOf = (value: string) => value.split('\n').map(choice => choice.trim()).filter(Boolean)

function toFields(rows: Row[]): EventField[] {
  return rows.map(row => ({
    key: row.key,
    label: row.label.trim(),
    type: row.type,
    required: row.required,
    ...(row.help.trim() ? { help: row.help.trim() } : {}),
    ...((row.type === 'text' || row.type === 'longtext') && row.maxLength ? { maxLength: row.maxLength } : {}),
    ...(row.type === 'select' ? { choices: choicesOf(row.choices) } : {}),
  }))
}

function problems(rows: Row[]) {
  const found = new Map<string, string>()
  const seen = new Set<string>()
  for (const row of rows) {
    const choices = choicesOf(row.choices)
    if (!keyPattern.test(row.key)) found.set(row.uid, 'The key starts with a letter and uses lowercase letters, numbers and underscores.')
    else if (seen.has(row.key)) found.set(row.uid, 'Another field already uses this key.')
    else if (!row.label.trim()) found.set(row.uid, 'Give the field a label.')
    else if (row.type === 'select' && (choices.length < 2 || new Set(choices).size !== choices.length)) found.set(row.uid, 'Add at least two different choices, one per line.')
    seen.add(row.key)
  }
  return found
}

export default function EventFields({ detail, onChange, onDirty, onAccessLost }: EventTabProps) {
  const { canEdit, submissionCount } = detail
  const locked = submissionCount > 0
  const [rows, setRows] = useState<Row[]>(() => toRows(detail.event.fields))
  const [saved, setSaved] = useState(() => JSON.stringify(toFields(rows)))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const dirty = JSON.stringify(toFields(rows)) !== saved
  const issues = useMemo(() => problems(rows), [rows])

  useEffect(() => {
    onDirty(dirty)
  }, [dirty, onDirty])

  useEffect(() => () => onDirty(false), [onDirty])

  const patch = (uid: string, change: Partial<Row>) => {
    setRows(current => current.map(row => row.uid === uid ? { ...row, ...change } : row))
    setNotice('')
  }

  function add() {
    let index = rows.length + 1
    while (rows.some(row => row.key === `field_${index}`)) index += 1
    const uid = nextUid()
    setRows(current => [...current, { key: `field_${index}`, uid, label: '', type: 'text', required: false, help: '', maxLength: null, choices: '', existing: false }])
    setNotice('')
  }

  function move(index: number, by: -1 | 1) {
    const other = index + by
    if (other < 0 || other >= rows.length) return
    setRows(current => {
      const next = [...current]
      ;[next[index], next[other]] = [next[other], next[index]]
      return next
    })
    setNotice('')
  }

  async function save() {
    setSaving(true)
    setError('')
    try {
      const next = await updateEvent(detail.event.id, { fields: toFields(rows) })
      onChange(next)
      const fresh = toRows(next.event.fields)
      setRows(fresh)
      setSaved(JSON.stringify(toFields(fresh)))
      setNotice('Entry form saved.')
    } catch (cause) {
      if (cause instanceof AdminAccessError) onAccessLost()
      else setError(cause instanceof Error ? cause.message : 'Could not save the entry form.')
    } finally {
      setSaving(false)
    }
  }

  const disabled = !canEdit || saving

  return <div className="admin-event-form">
    <Callout icon="info-sign">
      These are the questions members answer when they enter. {locked
        ? 'Entries already exist, so fields that were already in use cannot be removed or change type. You can still rename them, reorder them and add new ones.'
        : 'Once the first entry arrives, existing fields can no longer be removed or change type.'}
    </Callout>
    {rows.map((row, index) => {
      const fixed = locked && row.existing
      return <Card key={row.uid} className="admin-event-stage">
        <div className="admin-event-stage-head">
          <strong>{row.label.trim() || 'New field'}</strong>
          <ButtonGroup variant="minimal">
            <Button icon="arrow-up" aria-label={`Move ${row.label || 'field'} up`} disabled={disabled || index === 0} onClick={() => move(index, -1)} />
            <Button icon="arrow-down" aria-label={`Move ${row.label || 'field'} down`} disabled={disabled || index === rows.length - 1} onClick={() => move(index, 1)} />
            <Button icon="trash" intent="danger" aria-label={`Remove ${row.label || 'field'}`} disabled={disabled || fixed}
              onClick={() => { setRows(current => current.filter(item => item.uid !== row.uid)); setNotice('') }} />
          </ButtonGroup>
        </div>
        <div className="admin-event-stage-grid">
          <FormGroup label="Label" labelFor={`${row.uid}-label`}>
            <InputGroup id={`${row.uid}-label`} value={row.label} maxLength={80} disabled={disabled} onChange={e => patch(row.uid, { label: e.currentTarget.value })} />
          </FormGroup>
          <FormGroup label="Key" labelFor={`${row.uid}-key`} helperText="Stored with each entry. It cannot change after the field was in use.">
            <InputGroup id={`${row.uid}-key`} value={row.key} maxLength={32} disabled={disabled || row.existing}
              onChange={e => patch(row.uid, { key: e.currentTarget.value })} />
          </FormGroup>
          <FormGroup label="Type" labelFor={`${row.uid}-type`}>
            <HTMLSelect id={`${row.uid}-type`} value={row.type} disabled={disabled || fixed} onChange={e => patch(row.uid, { type: e.currentTarget.value as FieldType })}>
              {fieldTypes.map(type => <option key={type} value={type}>{fieldTypeLabels[type]}</option>)}
            </HTMLSelect>
          </FormGroup>
          <FormGroup label="Help text" labelFor={`${row.uid}-help`}>
            <InputGroup id={`${row.uid}-help`} value={row.help} maxLength={300} disabled={disabled} onChange={e => patch(row.uid, { help: e.currentTarget.value })} />
          </FormGroup>
        </div>
        {(row.type === 'text' || row.type === 'longtext') && <FormGroup label="Maximum length" labelFor={`${row.uid}-max`} helperText="Leave at 0 for the default.">
          <NumericInput id={`${row.uid}-max`} min={0} max={20000} value={row.maxLength ?? 0} disabled={disabled}
            onValueChange={value => patch(row.uid, { maxLength: Number.isFinite(value) && value > 0 ? Math.min(20000, Math.round(value)) : null })} />
        </FormGroup>}
        {row.type === 'select' && <FormGroup label="Choices" labelFor={`${row.uid}-choices`} helperText="One choice per line.">
          <TextArea id={`${row.uid}-choices`} fill rows={4} value={row.choices} disabled={disabled} onChange={e => patch(row.uid, { choices: e.currentTarget.value })} />
        </FormGroup>}
        <Checkbox label="Required" checked={row.required} disabled={disabled} onChange={e => patch(row.uid, { required: e.currentTarget.checked })} />
        {issues.get(row.uid) && <Callout intent="danger" role="alert">{issues.get(row.uid)}</Callout>}
      </Card>
    })}
    {!rows.length && <Callout>No fields yet. Without fields members cannot send an entry.</Callout>}
    {error && <Callout intent="danger" role="alert">{error}</Callout>}
    {notice && <Callout intent="success" icon="tick" role="status">{notice}</Callout>}
    {canEdit && <div className="admin-heading-actions">
      <Button icon="add" disabled={disabled || rows.length >= 20} onClick={add}>Add field</Button>
      <Button intent="primary" loading={saving} disabled={!dirty || issues.size > 0} onClick={() => void save()}>Save entry form</Button>
      <Button disabled={!dirty || saving} onClick={() => { setRows(toRows(detail.event.fields)); setNotice('') }}>Discard changes</Button>
    </div>}
  </div>
}
