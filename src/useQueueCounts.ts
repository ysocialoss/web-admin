import { useEffect, useState } from 'react'
import { AdminAccessError, adminRequest } from './adminApi'
import { parseQueues, sameQueues, type QueueState } from './queueCounts'
import type { Role } from './navigation'

const roleKey = 'ysocial-admin-role'

function storedRole(): Role | null {
  try {
    const value = sessionStorage.getItem(roleKey)
    return value === 'admin' || value === 'moderator' ? value : null
  } catch {
    return null
  }
}

function saveRole(role: Role) {
  try {
    sessionStorage.setItem(roleKey, role)
  } catch {
    return
  }
}

export function useQueueCounts(onAccessLost: () => void, refreshKey: unknown) {
  const [state, setState] = useState<QueueState>(() => ({ role: storedRole(), counts: null }))

  useEffect(() => {
    let controller = new AbortController()
    function load() {
      controller.abort()
      controller = new AbortController()
      const { signal } = controller
      adminRequest('/api/admin/queues', signal)
        .then(value => {
          if (signal.aborted) return
          const next = parseQueues(value)
          if (next.role) saveRole(next.role)
          setState(current => sameQueues(current, next) ? current : next)
        })
        .catch(cause => {
          if (cause instanceof AdminAccessError) onAccessLost()
        })
    }
    const refreshWhenVisible = () => {
      if (document.visibilityState === 'visible') load()
    }
    load()
    const timer = window.setInterval(refreshWhenVisible, 60_000)
    document.addEventListener('visibilitychange', refreshWhenVisible)
    return () => {
      controller.abort()
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', refreshWhenVisible)
    }
  }, [onAccessLost, refreshKey])

  return state
}
