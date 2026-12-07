import { useEffect, useState } from 'react'
import { Alert, Button, Callout, Card, Classes, H1, H2, HTMLTable, NonIdealState, Tag } from '@blueprintjs/core'
import { z } from 'zod'
import { AdminAccessError, adminRequest } from './adminApi'
import { LoadingRows, LoadingStatus } from './LoadingState'
import { formatAge, statusIntent, statusText } from './systemApi'

const chat = z.object({
  postId: z.uuid(),
  title: z.string(),
  audience: z.enum(['people', 'friends', 'public']),
  participantCount: z.number(),
  startedAt: z.string(),
  endedAt: z.string().nullable(),
  hidden: z.boolean(),
  host: z.object({ id: z.uuid(), handle: z.string(), name: z.string() }),
})
type Chat = z.infer<typeof chat>
const overview = z.object({
  available: z.boolean(),
  server: z.object({ status: z.string(), checkedAt: z.string(), latencyMs: z.number(), rooms: z.number().nullable() }),
  maxParticipants: z.number(),
  live: z.array(chat),
  recent: z.array(chat),
})
type Overview = z.infer<typeof overview>

const audienceLabels: Record<Chat['audience'], string> = {
  people: 'Invited people', friends: 'Friends', public: 'Everyone',
}

type Props = { onAccessLost: () => void; onOpenUser: (id: string) => void; onOpenPost: (id: string) => void }

export default function VoiceChats({ onAccessLost, onOpenUser, onOpenPost }: Props) {
  const [revision, setRevision] = useState(0)
  const [state, setState] = useState<{ revision: number; data?: Overview; error?: string }>()
  const [ending, setEnding] = useState<Chat | null>(null)
  const [busy, setBusy] = useState(false)
  const [endError, setEndError] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    adminRequest('/api/admin/voice-chats', controller.signal)
      .then(value => setState({ revision, data: overview.parse(value) }))
      .catch(cause => {
        if (controller.signal.aborted) return
        if (cause instanceof AdminAccessError) onAccessLost()
        else setState({ revision, error: cause instanceof Error ? cause.message : 'Could not load voice chats.' })
      })
    const timer = window.setTimeout(() => setRevision(value => value + 1), 15_000)
    return () => {
      controller.abort()
      window.clearTimeout(timer)
    }
  }, [revision, onAccessLost])
  const current = state?.data ? state : undefined

  async function end(target: Chat) {
    setBusy(true)
    setEndError('')
    try {
      await adminRequest(`/api/admin/voice-chats/${target.postId}/end`, undefined, { method: 'POST' })
      setEnding(null)
      setRevision(value => value + 1)
    } catch (cause) {
      if (cause instanceof AdminAccessError) onAccessLost()
      else setEndError(cause instanceof Error ? cause.message : 'Could not end the voice chat.')
    } finally {
      setBusy(false)
    }
  }

  const table = (chats: Chat[], live: boolean) => <div className="overview-table-scroll">
    <HTMLTable striped className="overview-table">
      <thead><tr>
        <th scope="col">Title</th><th scope="col">Host</th><th scope="col">Audience</th>
        <th scope="col">{live ? 'In the room' : 'Ended'}</th><th scope="col">Started</th>{live && <th />}
      </tr></thead>
      <tbody>{chats.map(item => <tr key={item.postId}>
        <td style={{ overflowWrap: 'anywhere' }}>
          <Button variant="minimal" onClick={() => onOpenPost(item.postId)}>{item.title || 'Untitled'}</Button>
          {item.hidden && <Tag minimal intent="warning" className="admin-inline-tag">Hidden</Tag>}
        </td>
        <td><Button variant="minimal" onClick={() => onOpenUser(item.host.id)}>@{item.host.handle}</Button></td>
        <td>{audienceLabels[item.audience]}</td>
        <td>{live
          ? `${item.participantCount} / ${current?.data?.maxParticipants ?? '?'}`
          : <time dateTime={item.endedAt ?? undefined}>{item.endedAt ? formatAge(item.endedAt) + ' ago' : ''}</time>}</td>
        <td className={Classes.TEXT_MUTED}><time dateTime={item.startedAt}>{formatAge(item.startedAt)} ago</time></td>
        {live && <td><Button variant="minimal" intent="danger" icon="stop" onClick={() => { setEndError(''); setEnding(item) }}>End</Button></td>}
      </tr>)}</tbody>
    </HTMLTable>
  </div>

  return <section className="overview" aria-labelledby="voice-chats-heading">
    <header className="overview-heading"><H1 id="voice-chats-heading">Voice chats</H1></header>
    <p className={Classes.TEXT_MUTED}>
      Live voice chats and the ones that ended in the last day. Ending a chat closes its room for everyone and is logged in the
      activity history. Chats nobody is in end on their own after 30 seconds.
    </p>
    {!current && !state?.error && <Card><LoadingStatus label="Loading voice chats…" /><LoadingRows rows={3} /></Card>}
    {state?.error && <Card><p role="alert">{state.error}</p></Card>}
    {current?.data && <>
      {!current.data.available
        ? <Callout intent="warning" icon="warning-sign" title="Voice chats are off">
          The API has no LiveKit settings (LIVEKIT_URL, LIVEKIT_API_KEY, LIVEKIT_API_SECRET), so nobody can start or join a voice
          chat. People see the voice chat button disappear.
        </Callout>
        : <Card className="admin-panel">
          <Tag minimal intent={statusIntent(current.data.server.status)}>{statusText(current.data.server.status)}</Tag>
          {' '}<span className={Classes.TEXT_MUTED}>
            LiveKit, {current.data.server.latencyMs} ms
            {current.data.server.rooms !== null && `, ${current.data.server.rooms} open ${current.data.server.rooms === 1 ? 'room' : 'rooms'}`}
          </span>
        </Card>}
      <H2>Live now</H2>
      {current.data.live.length === 0 ? <NonIdealState icon="headset" title="No live voice chats" />
        : <Card className="admin-panel">{table(current.data.live, true)}</Card>}
      <H2>Ended in the last day</H2>
      {current.data.recent.length === 0 ? <NonIdealState icon="history" title="None" />
        : <Card className="admin-panel">{table(current.data.recent, false)}</Card>}
    </>}
    {ending && <Alert isOpen intent="danger" icon="stop" loading={busy}
      cancelButtonText="Cancel" confirmButtonText="End voice chat"
      onCancel={() => setEnding(null)} onConfirm={() => void end(ending)}>
      <p>End "{ending.title || 'Untitled'}" by @{ending.host.handle} for everyone in it?</p>
      {endError && <Callout intent="danger" role="alert">{endError}</Callout>}
    </Alert>}
  </section>
}
