import { Component, type ReactNode } from 'react'
import { Button, Callout } from '@blueprintjs/core'

export default class PageBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    if (!this.state.failed) return this.props.children
    return <section className="overview">
      <Callout intent="danger" icon="error" title="This page could not be loaded" role="alert">
        <p>The admin may have been updated while this tab was open.</p>
        <Button intent="primary" icon="refresh" onClick={() => window.location.reload()}>Reload</Button>
      </Callout>
    </section>
  }
}
