const storageKey = 'ysocial-admin-report-trail'
const maxTrail = 200
const reportId = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export type TriageKey = 'next' | 'prev' | 'open' | 'resolve' | 'dismiss'

type KeyLike = {
  key: string
  metaKey: boolean
  ctrlKey: boolean
  altKey: boolean
  shiftKey: boolean
  target?: EventTarget | { tagName?: string; isContentEditable?: boolean } | null
}

export function parseTrail(raw: string | null): string[] {
  if (!raw) return []
  try {
    const value: unknown = JSON.parse(raw)
    if (!Array.isArray(value)) return []
    return value.filter((entry): entry is string => typeof entry === 'string' && reportId.test(entry)).slice(0, maxTrail)
  } catch {
    return []
  }
}

export function neighbors(trail: string[], id: string): { index: number; total: number; prev: string | null; next: string | null } {
  const index = trail.indexOf(id)
  if (index < 0) return { index: -1, total: trail.length, prev: null, next: null }
  return { index, total: trail.length, prev: trail[index - 1] ?? null, next: trail[index + 1] ?? null }
}

export function readTrail(): string[] {
  try {
    return parseTrail(window.sessionStorage.getItem(storageKey))
  } catch {
    return []
  }
}

export function writeTrail(ids: string[]) {
  try {
    window.sessionStorage.setItem(storageKey, JSON.stringify(ids.filter(id => reportId.test(id)).slice(0, maxTrail)))
  } catch {
    return
  }
}

export function triageKey(event: KeyLike): TriageKey | null {
  if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return null
  const target = event.target as { tagName?: string; isContentEditable?: boolean } | null | undefined
  const tag = target?.tagName?.toUpperCase() ?? ''
  if (target?.isContentEditable || tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return null
  switch (event.key) {
    case 'j': return 'next'
    case 'k': return 'prev'
    case 'd': return 'dismiss'
    case 'r': return 'resolve'
    case 'Enter': return tag === 'BUTTON' || tag === 'A' ? null : 'open'
    default: return null
  }
}

export function stepIndex(current: number, delta: 1 | -1, length: number): number {
  if (length <= 0) return -1
  if (current < 0) return delta === 1 ? 0 : length - 1
  return Math.min(length - 1, Math.max(0, current + delta))
}
