import { useEffect, useState } from 'react'
import { AdminAccessError, AdminRoleRequiredError, loadBadgeOptions } from './adminApi'
import type { BadgePreset } from './adminApi'

export function useBadgePresets(onAccessLost: () => void) {
  const [presets, setPresets] = useState<BadgePreset[]>()
  const [loadError, setLoadError] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    loadBadgeOptions(controller.signal)
      .then(value => { if (!controller.signal.aborted) setPresets(value.presets) })
      .catch(cause => {
        if (controller.signal.aborted) return
        if (cause instanceof AdminAccessError) onAccessLost()
        else if (cause instanceof AdminRoleRequiredError) setLoadError('Only admins can manage badges.')
        else setLoadError('Could not load badge options.')
      })
    return () => controller.abort()
  }, [onAccessLost])

  return { presets, loadError }
}
