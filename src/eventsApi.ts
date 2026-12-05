import { z } from 'zod'
import { AdminAccessError, AdminRoleRequiredError } from './adminApi'

export const stageKinds = ['info', 'submission', 'review', 'voting', 'results'] as const
export type StageKind = (typeof stageKinds)[number]
export const stageKindLabels: Record<StageKind, string> = {
  info: 'Info',
  submission: 'Submissions open',
  review: 'Review',
  voting: 'Voting',
  results: 'Results',
}
export const stageKindHints: Record<StageKind, string> = {
  info: 'Nothing can be done yet. Use it for announcements and countdowns.',
  submission: 'Members can send, edit and withdraw entries.',
  review: 'Entries are frozen while moderators review them.',
  voting: 'Approved entries are public and members can vote.',
  results: 'Approved entries stay public and winners are shown.',
}

export const fieldTypes = ['text', 'longtext', 'url', 'image', 'select', 'checkbox'] as const
export type FieldType = (typeof fieldTypes)[number]
export const fieldTypeLabels: Record<FieldType, string> = {
  text: 'Short text',
  longtext: 'Long text',
  url: 'Link',
  image: 'Image',
  select: 'Choice',
  checkbox: 'Checkbox',
}

const stage = z.object({
  id: z.uuid(),
  kind: z.enum(stageKinds),
  title: z.string(),
  blurb: z.string(),
  startsAt: z.string(),
  endsAt: z.string(),
})
export type EventStage = z.infer<typeof stage>

const image = z.object({ id: z.uuid(), width: z.number(), height: z.number(), blurhash: z.string().nullable() })
export type EventImage = z.infer<typeof image>

const field = z.object({
  key: z.string(),
  label: z.string(),
  type: z.enum(fieldTypes),
  required: z.boolean(),
  help: z.string().optional(),
  maxLength: z.number().optional(),
  choices: z.array(z.string()).optional(),
})
export type EventField = z.infer<typeof field>

const settings = z.object({
  maxSubmissionsPerUser: z.number(),
  votesPerUser: z.number().nullable(),
  showLiveCounts: z.boolean(),
  anonymize: z.boolean(),
  requireReview: z.boolean(),
  minAccountAgeDays: z.number(),
})
export type EventSettings = z.infer<typeof settings>

export const visibilities = ['draft', 'published', 'archived'] as const
export type Visibility = (typeof visibilities)[number]
const phase = z.enum(['upcoming', 'live', 'judging', 'ended'])
export type Phase = z.infer<typeof phase>

const eventContent = z.object({
  id: z.uuid(),
  slug: z.string(),
  title: z.string(),
  tagline: z.string(),
  description: z.string(),
  rules: z.string(),
  reward: z.string(),
  visibility: z.enum(visibilities),
  settings,
  fields: z.array(field),
  cover: image.nullable(),
  coverSquare: image.nullable(),
  resultsPublished: z.boolean(),
})

export const eventDetail = z.object({
  now: z.string(),
  canEdit: z.boolean(),
  event: eventContent,
  stages: z.array(stage),
  currentStageId: z.uuid().nullable(),
  nextStageId: z.uuid().nullable(),
  overridden: z.boolean(),
  phase,
  submissionCount: z.number(),
  pendingCount: z.number(),
})
export type EventDetail = z.infer<typeof eventDetail>

export const eventList = z.object({
  canEdit: z.boolean(),
  events: z.array(z.object({
    id: z.uuid(),
    slug: z.string(),
    title: z.string(),
    visibility: z.enum(visibilities),
    phase,
    stageTitle: z.string().nullable(),
    submissionCount: z.number(),
    pendingCount: z.number(),
    resultsPublished: z.boolean(),
  })),
})

const author = z.object({
  id: z.uuid(),
  handle: z.string(),
  displayName: z.string().nullable().optional(),
  avatarUrl: z.string().nullable().optional(),
}).nullable()

const entryData = z.record(z.string(), z.union([z.string(), z.boolean()]))

export const submissionStatuses = ['pending', 'approved', 'rejected', 'withdrawn'] as const
export type SubmissionStatus = (typeof submissionStatuses)[number]

const submission = z.object({
  id: z.uuid(),
  status: z.enum(submissionStatuses),
  data: entryData,
  reviewNote: z.string().nullable(),
  feedback: z.string().nullable(),
  reviewedAt: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
  images: z.array(image),
  author,
  votes: z.number(),
})
export type EventSubmission = z.infer<typeof submission>

export const submissionPage = z.object({
  page: z.number(),
  pageSize: z.number(),
  total: z.number(),
  submissions: z.array(submission),
})

const ranked = z.object({
  id: z.uuid(),
  data: entryData,
  images: z.array(image),
  author,
  votes: z.number(),
  place: z.number().nullable(),
  note: z.string().nullable(),
})
export type RankedSubmission = z.infer<typeof ranked>

export const winnersList = z.object({
  canEdit: z.boolean(),
  resultsPublishedAt: z.string().nullable(),
  submissions: z.array(ranked),
})

const published = z.object({ skippedBadges: z.number(), submissions: z.array(ranked) })

export const phaseLabels: Record<Phase, string> = { upcoming: 'Upcoming', live: 'Live', judging: 'Judging', ended: 'Ended' }
export const phaseIntents: Record<Phase, 'none' | 'success' | 'warning'> = { upcoming: 'none', live: 'success', judging: 'warning', ended: 'none' }
export const visibilityIntents: Record<Visibility, 'none' | 'primary'> = { draft: 'none', published: 'primary', archived: 'none' }

const messages = new Map([
  ['event_not_found', 'This event was not found.'],
  ['event_slug_taken', 'Another event already uses this address.'],
  ['invalid_event', 'Check the event details and try again.'],
  ['invalid_event_stages', 'The stages overlap or end before they start.'],
  ['event_needs_stages', 'Add at least one stage before publishing.'],
  ['event_fields_locked', 'Entries already exist, so fields cannot be removed or change type.'],
  ['invalid_event_asset', 'That image does not belong to this event.'],
  ['event_not_deletable', 'Only draft events without entries can be deleted.'],
  ['submission_not_found', 'This entry was not found.'],
  ['submission_withdrawn', 'The author withdrew this entry.'],
  ['invalid_review', 'That review decision is not valid.'],
  ['feedback_required', 'Rejecting an entry needs a reason that the author will see.'],
  ['invalid_results', 'Choose approved entries and give each a placement.'],
  ['invalid_post_image', 'Choose a static JPEG, PNG, or WebP image.'],
  ['post_image_busy', 'Image uploads are busy. Try again shortly.'],
  ['post_image_rejected', 'The image did not pass the NSFW check.'],
  ['post_image_check_unavailable', 'The NSFW check is unavailable. Try again shortly.'],
])

async function request(path: string, options?: RequestInit, signal?: AbortSignal): Promise<unknown> {
  const response = await fetch(path, { ...options, credentials: 'same-origin', signal, cache: 'no-store' })
  if (!response.ok) {
    if (response.status === 401) throw new AdminAccessError('Your session expired. Sign in again.')
    const code = z.object({ error: z.string() }).safeParse(await response.json().catch(() => null)).data?.error ?? ''
    if (code === 'admin_required') throw new AdminRoleRequiredError()
    const message = messages.get(code)
    if (message) throw new Error(message)
    if (response.status === 403) {
      if (code === 'invalid_origin') throw new Error('The dashboard origin is not configured for moderation actions.')
      throw new AdminAccessError('You do not have permission to access the admin dashboard.')
    }
    if (response.status === 404) throw new Error('This item was not found.')
    if (response.status === 503) throw new Error('Admin API unavailable. Check API configuration and database connectivity.')
    throw new Error(`API request failed (${response.status}).`)
  }
  return response.status === 204 ? null : response.json()
}

const base = '/api/admin/features/events'

const send = (path: string, method: string, body?: unknown) => request(base + path, {
  method,
  headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
  body: body === undefined ? undefined : JSON.stringify(body),
})

export async function loadEvents(signal: AbortSignal) {
  return eventList.parse(await request(base, undefined, signal))
}

export async function loadEvent(id: string, signal: AbortSignal) {
  return eventDetail.parse(await request(`${base}/${id}`, undefined, signal))
}

export async function createEvent(slug: string, title: string) {
  return eventDetail.parse(await send('', 'POST', { slug, title }))
}

export type EventChanges = Partial<{
  title: string
  tagline: string
  description: string
  rules: string
  reward: string
  visibility: Visibility
  settings: EventSettings
  fields: EventField[]
  coverAssetId: string | null
  coverSquareAssetId: string | null
}>

export async function updateEvent(id: string, changes: EventChanges) {
  return eventDetail.parse(await send('/' + id, 'PATCH', changes))
}

export async function deleteEvent(id: string) {
  await send('/' + id, 'DELETE')
}

export type StageInput = { id?: string; kind: StageKind; title: string; blurb: string; startsAt: string; endsAt: string }

export async function saveStages(id: string, stages: StageInput[]) {
  return eventDetail.parse(await send(`/${id}/stages`, 'PUT', { stages }))
}

export async function setStageOverride(id: string, stageId: string | null) {
  return eventDetail.parse(await send(`/${id}/override`, 'PUT', { stageId }))
}

export async function uploadEventImage(id: string, file: File) {
  return image.parse(await request(`${base}/${id}/assets`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/octet-stream', 'X-Post-Image-Name': encodeURIComponent(file.name) },
    body: file,
  }))
}

export const assetUrl = (eventId: string, assetId: string) => `${base}/${eventId}/assets/${assetId}`
export const submissionImageUrl = (eventId: string, submissionId: string, imageId: string) =>
  `${base}/${eventId}/submissions/${submissionId}/images/${imageId}`

export function previewImageUrl(eventId: string, slug: string, url: string) {
  const match = new RegExp(`^/api/events/${slug}/assets/([0-9a-f-]{36})$`).exec(url)
  return match ? assetUrl(eventId, match[1]) : url
}

export const publicAssetPath = (slug: string, assetId: string) => `/api/events/${slug}/assets/${assetId}`

export async function loadSubmissions(id: string, status: SubmissionStatus | null, page: number, signal: AbortSignal) {
  const params = new URLSearchParams({ page: String(page) })
  if (status) params.set('status', status)
  return submissionPage.parse(await request(`${base}/${id}/submissions?${params}`, undefined, signal))
}

export type ReviewDecision = { status: 'pending' | 'approved' | 'rejected'; reviewNote: string | null; feedback: string | null }

export async function reviewSubmission(id: string, submissionId: string, decision: ReviewDecision) {
  await send(`/${id}/submissions/${submissionId}`, 'PATCH', decision)
}

export async function loadWinners(id: string, signal: AbortSignal) {
  return winnersList.parse(await request(`${base}/${id}/winners`, undefined, signal))
}

export type WinnerInput = { submissionId: string; place: number; note: string | null }

export async function publishWinners(id: string, results: WinnerInput[], badgeMaxPlace: number | null, badgeReason: string | null) {
  return published.parse(await send(`/${id}/winners`, 'POST', { results, badgeMaxPlace, badgeReason }))
}

export async function unpublishWinners(id: string) {
  await send(`/${id}/winners`, 'DELETE')
}
