import type { ComponentType } from 'react'
import type { IconName } from '@blueprintjs/icons'
import FeatureInvites from './FeatureInvites'

export type FeaturePage = {
  id: string
  title: string
  icon: IconName
  Page: ComponentType<{ onAccessLost: () => void }>
}

export const featurePages: FeaturePage[] = [
  { id: 'invites', title: 'Invites', icon: 'envelope', Page: FeatureInvites },
]
