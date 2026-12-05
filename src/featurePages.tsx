import type { ComponentType } from 'react'
import type { IconName } from '@blueprintjs/icons'
import FeatureInvites from './FeatureInvites'
import Events from './Events'

export type FeaturePage = {
  id: string
  title: string
  icon: IconName
  Page: ComponentType<{ onAccessLost: () => void; pathname: string; onNavigate: (path: string) => void }>
}

export const featurePages: FeaturePage[] = [
  { id: 'invites', title: 'Invites', icon: 'envelope', Page: FeatureInvites },
  { id: 'events', title: 'Events', icon: 'calendar', Page: Events },
]
