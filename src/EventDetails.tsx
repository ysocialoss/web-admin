import { useEffect, useMemo, useState } from 'react'
import { Alert, Button, Callout, Card, Classes, FormGroup, H4, HTMLSelect, InputGroup, NumericInput, Switch } from '@blueprintjs/core'
import { AdminAccessError } from './adminApi'
import { assetUrl, deleteEvent, previewImageUrl, publicAssetPath, updateEvent, uploadEventImage, visibilities } from './eventsApi'
import type { EventSettings, Visibility } from './eventsApi'
import type { EventTabProps } from './EventDetail'
import MarkdownEditor from './MarkdownEditor'
import CoverCropper from './CoverCropper'

type Form = {
  title: string
  tagline: string
  description: string
  rules: string
  reward: string
  visibility: Visibility
  settings: EventSettings
  coverAssetId: string | null
  coverSquareAssetId: string | null
}

const clamp = (value: number, min: number, max: number) => Number.isFinite(value) ? Math.max(min, Math.min(max, Math.round(value))) : min

function formOf(detail: EventTabProps['detail']): Form {
  const { event } = detail
  return {
    title: event.title,
    tagline: event.tagline,
    description: event.description,
    rules: event.rules,
    reward: event.reward,
    visibility: event.visibility,
    settings: event.settings,
    coverAssetId: event.cover?.id ?? null,
    coverSquareAssetId: event.coverSquare?.id ?? null,
  }
}

export default function EventDetails({ detail, onChange, onDirty, onAccessLost, onDeleted }: EventTabProps & { onDeleted: () => void }) {
  const { event, canEdit } = detail
  const [form, setForm] = useState<Form>(() => formOf(detail))
  const [saved, setSaved] = useState<Form>(form)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [deleting, setDeleting] = useState(false)
  const dirty = useMemo(() => JSON.stringify(form) !== JSON.stringify(saved), [form, saved])

  useEffect(() => {
    onDirty(dirty)
  }, [dirty, onDirty])

  useEffect(() => () => onDirty(false), [onDirty])

  const set = <K extends keyof Form>(key: K, value: Form[K]) => { setForm(current => ({ ...current, [key]: value })); setNotice('') }
  const setting = <K extends keyof EventSettings>(key: K, value: EventSettings[K]) => set('settings', { ...form.settings, [key]: value })

  const upload = async (file: File) => publicAssetPath(event.slug, (await uploadEventImage(event.id, file)).id)
  const resolve = (url: string) => previewImageUrl(event.id, event.slug, url)

  const [cropping, setCropping] = useState<{ file: File, url: string } | null>(null)

  function startCrop(file: File) {
    setCropping({ file, url: URL.createObjectURL(file) })
  }

  function stopCrop() {
    setCropping(current => {
      if (current) URL.revokeObjectURL(current.url)
      return null
    })
  }

  async function applyCover(wide: File, square: File) {
    try {
      const [first, second] = await Promise.all([uploadEventImage(event.id, wide), uploadEventImage(event.id, square)])
      setForm(current => ({ ...current, coverAssetId: first.id, coverSquareAssetId: second.id }))
      setNotice('')
      stopCrop()
    } catch (cause) {
      if (cause instanceof AdminAccessError) onAccessLost()
      throw new Error(cause instanceof Error ? cause.message : 'Could not upload the image.')
    }
  }

  async function save() {
    setSaving(true)
    setError('')
    try {
      const next = await updateEvent(event.id, form)
      onChange(next)
      const nextForm = formOf(next)
      setForm(nextForm)
      setSaved(nextForm)
      setNotice('Saved.')
    } catch (cause) {
      if (cause instanceof AdminAccessError) onAccessLost()
      else setError(cause instanceof Error ? cause.message : 'Could not save the event.')
    } finally {
      setSaving(false)
    }
  }

  async function remove() {
    try {
      await deleteEvent(event.id)
      onDirty(false)
      onDeleted()
    } catch (cause) {
      setDeleting(false)
      if (cause instanceof AdminAccessError) onAccessLost()
      else setError(cause instanceof Error ? cause.message : 'Could not delete the event.')
    }
  }

  const readOnly = !canEdit || saving
  const { settings } = form

  return <div className="admin-event-form">
    <Card>
      <FormGroup label="Address" labelFor="event-address" helperText="The address cannot be changed.">
        <InputGroup id="event-address" value={event.slug} readOnly leftElement={<span className="admin-slug-prefix">/events/</span>} />
      </FormGroup>
      <FormGroup label="Title" labelFor="event-title-edit">
        <InputGroup id="event-title-edit" value={form.title} maxLength={120} disabled={readOnly} onChange={e => set('title', e.currentTarget.value)} />
      </FormGroup>
      <FormGroup label="Tagline" labelFor="event-tagline" helperText="One line shown under the title and in link previews.">
        <InputGroup id="event-tagline" value={form.tagline} maxLength={200} disabled={readOnly} onChange={e => set('tagline', e.currentTarget.value)} />
      </FormGroup>
      <FormGroup label="Visibility" labelFor="event-visibility"
        helperText="Draft events are hidden. Published events show on the site. Archived events stay readable but are marked as ended.">
        <HTMLSelect id="event-visibility" value={form.visibility} disabled={readOnly}
          onChange={e => set('visibility', e.currentTarget.value as Visibility)}>
          {visibilities.map(value => <option key={value} value={value}>{value[0].toUpperCase() + value.slice(1)}</option>)}
        </HTMLSelect>
      </FormGroup>
      <CoverPicker eventId={event.id} wideId={form.coverAssetId} squareId={form.coverSquareAssetId} disabled={readOnly}
        onPick={startCrop} onClear={() => setForm(current => ({ ...current, coverAssetId: null, coverSquareAssetId: null }))} />
      {cropping && <CoverCropper file={cropping.file} url={cropping.url} onCancel={stopCrop} onApply={applyCover} />}
    </Card>

    <Card>
      <MarkdownEditor id="event-description" label="About" value={form.description} maxLength={20000} rows={10} disabled={readOnly}
        onChange={value => set('description', value)} onUploadImage={canEdit ? upload : undefined} resolveImage={resolve} />
      <MarkdownEditor id="event-rules" label="Rules" value={form.rules} maxLength={20000} rows={8} disabled={readOnly}
        onChange={value => set('rules', value)} onUploadImage={canEdit ? upload : undefined} resolveImage={resolve} />
      <MarkdownEditor id="event-reward" label="Reward" value={form.reward} maxLength={20000} rows={6} disabled={readOnly}
        onChange={value => set('reward', value)} onUploadImage={canEdit ? upload : undefined} resolveImage={resolve} />
    </Card>

    <Card>
      <H4>Rules of participation</H4>
      <div className="admin-event-settings">
        <FormGroup label="Entries per person" labelFor="event-max-entries">
          <NumericInput id="event-max-entries" min={1} max={10} value={settings.maxSubmissionsPerUser} disabled={readOnly}
            onValueChange={value => setting('maxSubmissionsPerUser', clamp(value, 1, 10))} />
        </FormGroup>
        <FormGroup label="Minimum account age in days" labelFor="event-account-age" helperText="0 lets everyone take part.">
          <NumericInput id="event-account-age" min={0} max={365} value={settings.minAccountAgeDays} disabled={readOnly}
            onValueChange={value => setting('minAccountAgeDays', clamp(value, 0, 365))} />
        </FormGroup>
        <FormGroup label="Votes per person" labelFor="event-votes">
          <Switch label="Unlimited votes" checked={settings.votesPerUser === null} disabled={readOnly}
            onChange={e => setting('votesPerUser', e.currentTarget.checked ? null : 3)} />
          {settings.votesPerUser !== null && <NumericInput id="event-votes" min={1} max={100} value={settings.votesPerUser} disabled={readOnly}
            onValueChange={value => setting('votesPerUser', clamp(value, 1, 100))} />}
        </FormGroup>
      </div>
      <Switch label="Review entries before they become public" checked={settings.requireReview} disabled={readOnly}
        onChange={e => setting('requireReview', e.currentTarget.checked)} />
      <Switch label="Show vote counts while voting is open" checked={settings.showLiveCounts} disabled={readOnly}
        onChange={e => setting('showLiveCounts', e.currentTarget.checked)} />
      <Switch label="Hide authors until results are published" checked={settings.anonymize} disabled={readOnly}
        onChange={e => setting('anonymize', e.currentTarget.checked)} />
    </Card>

    {error && <Callout intent="danger" role="alert">{error}</Callout>}
    {notice && <Callout intent="success" icon="tick" role="status">{notice}</Callout>}
    {canEdit && <div className="admin-heading-actions">
      <Button intent="primary" loading={saving} disabled={!dirty || !form.title.trim()} onClick={() => void save()}>Save changes</Button>
      <Button disabled={!dirty || saving} onClick={() => { setForm(saved); setNotice('') }}>Discard changes</Button>
      {event.visibility === 'draft' && detail.submissionCount === 0 &&
        <Button intent="danger" variant="minimal" icon="trash" onClick={() => setDeleting(true)}>Delete draft</Button>}
    </div>}
    <Alert isOpen={deleting} intent="danger" icon="trash" cancelButtonText="Cancel" confirmButtonText="Delete event"
      onCancel={() => setDeleting(false)} onConfirm={() => void remove()}>
      <p>Delete this draft event and its stages and images? This cannot be undone.</p>
    </Alert>
  </div>
}

function CoverPicker({ eventId, wideId, squareId, disabled, onPick, onClear }: {
  eventId: string
  wideId: string | null
  squareId: string | null
  disabled: boolean
  onPick: (file: File) => void
  onClear: () => void
}) {
  return <FormGroup label="Cover image" labelFor="event-cover" helperText="JPEG, PNG, or WebP. Up to 8 MB. You crop it for the events list and for link cards after choosing a file.">
    {wideId && <div className="admin-event-crops">
      <figure className="admin-event-crop">
        <div className="admin-event-crop-frame" style={{ aspectRatio: '5 / 2' }}>
          <img src={assetUrl(eventId, wideId)} alt="Cover as shown in the events list" />
        </div>
        <figcaption>Events list</figcaption>
      </figure>
      {squareId && <figure className="admin-event-crop">
        <div className="admin-event-crop-frame" style={{ aspectRatio: '1 / 1' }}>
          <img src={assetUrl(eventId, squareId)} alt="Cover as shown in link cards" />
        </div>
        <figcaption>Link card</figcaption>
      </figure>}
    </div>}
    <div className="admin-heading-actions">
      <input id="event-cover" type="file" accept="image/jpeg,image/png,image/webp" disabled={disabled}
        onChange={e => { const file = e.currentTarget.files?.[0]; e.currentTarget.value = ''; if (file) onPick(file) }} />
      {wideId && <Button className={Classes.MINIMAL} disabled={disabled} onClick={onClear}>Remove</Button>}
    </div>
  </FormGroup>
}
