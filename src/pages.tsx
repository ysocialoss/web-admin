import { lazy, type ComponentType } from 'react'

const loaders = {
  users: () => import('./Users'),
  waitlist: () => import('./Waitlist'),
  reports: () => import('./Reports'),
  appeals: () => import('./Appeals'),
  safety: () => import('./Safety'),
  contact: () => import('./Contact'),
  features: () => import('./Features'),
  flags: () => import('./Flags'),
  system: () => import('./System'),
  changelog: () => import('./Changelog'),
  activity: () => import('./Activity'),
  moderation: () => import('./Moderation'),
  contentReview: () => import('./ContentReview'),
  voiceChats: () => import('./VoiceChats'),
  payments: () => import('./Payments'),
}

type PageName = keyof typeof loaders
const ready = new Map<PageName, ComponentType<never>>()
const inflight = new Map<PageName, Promise<void>>()

function load(name: PageName) {
  const known = inflight.get(name)
  if (known) return known
  const pending = loaders[name]().then(module => { ready.set(name, module.default as ComponentType<never>) })
  inflight.set(name, pending)
  pending.catch(() => inflight.delete(name))
  return pending
}

function page<P extends object>(name: PageName, loader: () => Promise<{ default: ComponentType<P> }>) {
  const Lazy = lazy(loader)
  return function Page(props: P) {
    const Loaded = ready.get(name) as ComponentType<P> | undefined
    return Loaded ? <Loaded {...props} /> : <Lazy {...props} />
  }
}

export const Pages = {
  Users: page('users', loaders.users),
  Waitlist: page('waitlist', loaders.waitlist),
  Reports: page('reports', loaders.reports),
  Appeals: page('appeals', loaders.appeals),
  Safety: page('safety', loaders.safety),
  Contact: page('contact', loaders.contact),
  Features: page('features', loaders.features),
  Flags: page('flags', loaders.flags),
  System: page('system', loaders.system),
  Changelog: page('changelog', loaders.changelog),
  Activity: page('activity', loaders.activity),
  Moderation: page('moderation', loaders.moderation),
  ContentReview: page('contentReview', loaders.contentReview),
  VoiceChats: page('voiceChats', loaders.voiceChats),
  Payments: page('payments', loaders.payments),
}

const sectionPages: Record<string, PageName[]> = {
  users: ['users', 'moderation'],
  waitlist: ['waitlist'],
  reports: ['reports'],
  appeals: ['appeals'],
  safety: ['safety'],
  contact: ['contact'],
  features: ['features'],
  flags: ['flags'],
  system: ['system'],
  changelog: ['changelog'],
  activity: ['activity'],
  moderation: ['contentReview', 'moderation'],
  'voice-chats': ['voiceChats'],
  payments: ['payments'],
}

export function prefetchSection(id: string) {
  sectionPages[id]?.forEach(name => load(name).catch(() => undefined))
}

export function ensureSection(id: string): Promise<void> | undefined {
  const names = sectionPages[id]
  if (!names || names.every(name => ready.has(name))) return undefined
  return Promise.all(names.map(load)).then(() => undefined)
}

const firstWave: PageName[] = ['reports', 'users', 'waitlist']
const laterWave: PageName[] = [
  'moderation', 'contentReview', 'appeals', 'flags', 'activity', 'system', 'features', 'safety', 'contact', 'changelog',
  'voiceChats', 'payments',
]

export function prefetchIdle() {
  const queue = [...laterWave]
  let cancelled = false
  let timer = 0
  const schedule = (task: () => void) => {
    if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(task, { timeout: 250 })
    else timer = window.setTimeout(task, 150)
  }
  const step = () => {
    const name = queue.shift()
    if (cancelled || !name) return
    load(name).catch(() => undefined)
    schedule(step)
  }
  schedule(() => {
    if (cancelled) return
    firstWave.forEach(name => load(name).catch(() => undefined))
    schedule(step)
  })
  return () => {
    cancelled = true
    window.clearTimeout(timer)
  }
}
