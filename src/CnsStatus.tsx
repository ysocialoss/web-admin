import { Callout, Tag } from '@blueprintjs/core'
import type { CnsStatus } from './adminApi'

const label = (value: string) => value.replaceAll('_', ' ')
const date = (value: string) => new Date(value).toLocaleDateString()

export function CnsStatusTag({ status }: { status: CnsStatus }) {
  return <Tag minimal intent="warning" title="Set by CNS Accounts">CNS: {label(status.status)}</Tag>
}

export function CnsStatusNotice({ status }: { status: CnsStatus }) {
  return <Callout intent="warning" title={`CNS account status: ${label(status.status)}`}>
    <p>CNS Accounts restricted this account. It has no effect on ysocial.</p>
    <dl className="admin-user-facts">
      {status.reasonCode && <div><dt>Reason code</dt><dd>{label(status.reasonCode)}</dd></div>}
      <div><dt>Source</dt><dd>{status.automated ? 'Automated' : 'CNS staff'}</dd></div>
      {status.since && <div><dt>Since</dt><dd><time dateTime={status.since}>{date(status.since)}</time></dd></div>}
      {status.expiresAt && <div><dt>Expires</dt><dd><time dateTime={status.expiresAt}>{date(status.expiresAt)}</time></dd></div>}
      {status.restrictions.length > 0 && <div><dt>Restrictions</dt><dd>{status.restrictions.map(label).join(', ')}</dd></div>}
    </dl>
  </Callout>
}
