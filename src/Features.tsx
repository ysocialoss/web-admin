import { useEffect, useState } from 'react'
import { Callout, Card, Classes, H1, H2, Icon } from '@blueprintjs/core'
import { AdminAccessError, adminRequest, featureList } from './adminApi'
import { featurePages } from './featurePages'
import { LoadingStatus } from './LoadingState'

export default function Features({ pathname, onNavigate, onAccessLost }: {
  pathname: string
  onNavigate: (path: string) => void
  onAccessLost: () => void
}) {
  const selected = featurePages.find(page => pathname.split('/')[2] === page.id)
  const [available, setAvailable] = useState<Map<string, string> | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    if (selected) return
    const controller = new AbortController()
    adminRequest('/api/admin/features', controller.signal)
      .then(result => {
        if (!controller.signal.aborted) setAvailable(new Map(featureList.parse(result).features.map(feature => [feature.id, feature.description])))
      })
      .catch(cause => {
        if (controller.signal.aborted) return
        if (cause instanceof AdminAccessError) onAccessLost()
        else setError(cause instanceof Error ? cause.message : 'Could not load the features.')
      })
    return () => controller.abort()
  }, [selected, onAccessLost])

  if (selected) return <selected.Page key={selected.id} onAccessLost={onAccessLost} pathname={pathname} onNavigate={onNavigate} />

  return <section className="overview" aria-labelledby="features-heading">
    <header className="overview-heading"><H1 id="features-heading">Features</H1></header>
    {error && <Callout intent="danger" role="alert">{error}</Callout>}
    {!available && !error && <LoadingStatus label="Loading features…" />}
    {available && <div className="admin-feature-grid">
      {featurePages.filter(page => available.has(page.id)).map(page => <Card key={page.id} interactive
        role="link" tabIndex={0} onClick={() => onNavigate('/features/' + page.id)}
        onKeyDown={event => { if (event.key === 'Enter') onNavigate('/features/' + page.id) }}>
        <H2><Icon icon={page.icon} /> {page.title}</H2>
        <p className={Classes.TEXT_MUTED}>{available.get(page.id)}</p>
      </Card>)}
    </div>}
  </section>
}
