import { z } from 'zod'
import type { QueueCounts, Role } from './navigation.ts'

const count = z.number().int().nonnegative().nullable()
const queueResponse = z.object({
  role: z.enum(['admin', 'moderator']),
  reports: count,
  appeals: count,
  waitlist: count,
  flags: count,
  contact: count,
  safety: count,
})

export type QueueState = { role: Role | null; counts: QueueCounts | null }

export function parseQueues(value: unknown): QueueState {
  const { role, ...counts } = queueResponse.parse(value)
  return { role, counts }
}

export function sameQueues(a: QueueState, b: QueueState): boolean {
  if (a.role !== b.role) return false
  if (!a.counts || !b.counts) return a.counts === b.counts
  return (Object.keys(a.counts) as (keyof QueueCounts)[]).every(key => a.counts![key] === b.counts![key])
}
