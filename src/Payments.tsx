import { useEffect, useMemo, useState } from 'react'
import {
  Alert, Button, ButtonGroup, Callout, Card, Classes, Dialog, DialogBody, DialogFooter, FormGroup, H1, H3, HTMLSelect,
  HTMLTable, InputGroup, NonIdealState, Tag, TextArea,
} from '@blueprintjs/core'
import { z } from 'zod'
import { AdminAccessError, AdminRoleRequiredError, adminRequest } from './adminApi'
import { LoadingRows } from './LoadingState'
import {
  formatMoney, frequencies, frequencyLabels, monthBounds, monthGrid, nextOccurrence, occurrencesBetween, sumByCurrency,
  toCents, todayIso, type Frequency,
} from './paymentSchedule'

const payment = z.object({
  id: z.uuid(),
  name: z.string(),
  payer: z.string(),
  amount: z.string(),
  currency: z.string(),
  frequency: z.enum(frequencies),
  startsOn: z.string(),
  endsOn: z.string().nullable(),
  notes: z.string(),
})
const paymentList = z.object({ payments: z.array(payment) })
type Payment = z.infer<typeof payment>
type Draft = Omit<Payment, 'id' | 'endsOn'> & { endsOn: string }
type Due = { date: string; payment: Payment }

const commonCurrencies = ['EUR', 'USD', 'GBP', 'CHF']
const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const amountPattern = /^\d{1,12}(\.\d{1,2})?$/
const emptyDraft = (startsOn: string): Draft => ({
  name: '', payer: '', amount: '', currency: 'EUR', frequency: 'monthly', startsOn, endsOn: '', notes: '',
})

const send = (path: string, method: string, body?: unknown) => adminRequest(path, undefined, {
  method,
  headers: body ? { 'Content-Type': 'application/json' } : undefined,
  body: body ? JSON.stringify(body) : undefined,
})

const money = (item: { amount: string; currency: string }) => formatMoney(toCents(item.amount), item.currency)
function groupBy<T>(items: T[], key: (item: T) => string): Map<string, T[]> {
  const groups = new Map<string, T[]>()
  for (const item of items) groups.set(key(item), [...(groups.get(key(item)) ?? []), item])
  return groups
}

const longDate = (iso: string) => new Date(iso + 'T00:00:00Z')
  .toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })

export default function Payments({ onAccessLost }: { onAccessLost: () => void }) {
  const today = todayIso()
  const [payments, setPayments] = useState<Payment[] | null>(null)
  const [error, setError] = useState('')
  const [revision, setRevision] = useState(0)
  const [month, setMonth] = useState(() => ({ year: Number(today.slice(0, 4)), month: Number(today.slice(5, 7)) - 1 }))
  const [editing, setEditing] = useState<{ id: string | null; draft: Draft } | null>(null)
  const [removing, setRemoving] = useState<Payment | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    adminRequest('/api/admin/payments', controller.signal)
      .then(value => { if (!controller.signal.aborted) { setPayments(paymentList.parse(value).payments); setError('') } })
      .catch(cause => {
        if (controller.signal.aborted) return
        if (cause instanceof AdminAccessError) onAccessLost()
        else if (cause instanceof AdminRoleRequiredError) setError('Only admins can see the payment calendar.')
        else setError(cause instanceof Error ? cause.message : 'Could not load payments.')
      })
    return () => controller.abort()
  }, [revision, onAccessLost])

  const { from, to } = monthBounds(month.year, month.month)
  const due = useMemo<Due[]>(() => (payments ?? [])
    .flatMap(item => occurrencesBetween(item, from, to).map(date => ({ date, payment: item })))
    .sort((a, b) => a.date.localeCompare(b.date) || a.payment.name.localeCompare(b.payment.name)), [payments, from, to])
  const byDay = useMemo(() => groupBy(due, entry => entry.date), [due])
  const payers = useMemo(() => [...new Set((payments ?? []).map(item => item.payer))].sort(), [payments])

  const shift = (delta: number) => setMonth(({ year, month: current }) => {
    const next = new Date(Date.UTC(year, current + delta, 1))
    return { year: next.getUTCFullYear(), month: next.getUTCMonth() }
  })
  const monthTitle = new Date(Date.UTC(month.year, month.month, 1))
    .toLocaleDateString(undefined, { month: 'long', year: 'numeric', timeZone: 'UTC' })
  const openNew = (startsOn = today) => setEditing({ id: null, draft: emptyDraft(startsOn) })
  const openEdit = ({ id, name, payer, amount, currency, frequency, startsOn, endsOn, notes }: Payment) =>
    setEditing({ id, draft: { name, payer, amount, currency, frequency, startsOn, endsOn: endsOn ?? '', notes } })
  const reload = () => setRevision(value => value + 1)

  return (
    <section className="overview payments-page">
      <header className="overview-heading">
        <H1>Payment calendar</H1>
        <Button intent="primary" icon="plus" onClick={() => openNew()} disabled={!payments}>Add payment</Button>
      </header>

      {error && <Card><p role="alert">{error}</p><Button onClick={reload}>Retry</Button></Card>}
      {!payments && !error && <LoadingRows rows={6} />}
      {payments && <>
        <Card className="payments-calendar">
          <div className="payments-card-header">
            <H3>{monthTitle}</H3>
            <ButtonGroup>
              <Button icon="chevron-left" aria-label="Previous month" onClick={() => shift(-1)} />
              <Button onClick={() => setMonth({ year: Number(today.slice(0, 4)), month: Number(today.slice(5, 7)) - 1 })}>Today</Button>
              <Button icon="chevron-right" aria-label="Next month" onClick={() => shift(1)} />
            </ButtonGroup>
          </div>
          <HTMLTable className="payments-grid" bordered>
            <thead><tr>{weekdays.map(day => <th key={day}>{day}</th>)}</tr></thead>
            <tbody>
              {monthGrid(month.year, month.month).map(week => (
                <tr key={week[0]}>
                  {week.map(date => {
                    const entries = byDay.get(date) ?? []
                    const outside = date < from || date > to
                    return (
                      <td key={date} className={(outside ? 'is-outside' : '') + (date === today ? ' is-today' : '')}>
                        <div className="payments-day">
                          <span className="payments-day-number">{Number(date.slice(8))}</span>
                          {!outside && <Button className="payments-day-add" variant="minimal" size="small" icon="plus"
                            aria-label={`Add payment on ${longDate(date)}`} onClick={() => openNew(date)} />}
                        </div>
                        {!outside && <div className="payments-entries">
                          {entries.map(({ payment: item }) => (
                            <Tag key={item.id} className="payments-entry" minimal interactive fill intent="primary"
                              title={`${item.name} · ${money(item)} · paid by ${item.payer}`} onClick={() => openEdit(item)}>
                              <span className="payments-entry-name">{item.name}</span>
                              <span className="payments-entry-amount">{money(item)}</span>
                            </Tag>
                          ))}
                        </div>}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </HTMLTable>
        </Card>

        <MonthSummary due={due} monthTitle={monthTitle} />

        <Card>
        <div className="payments-card-header"><H3>All payments</H3></div>
        {payments.length === 0
          ? <NonIdealState icon="calendar" title="No payments yet"
              description="Add what has to be paid, by whom and how often."
              action={<Button intent="primary" icon="plus" onClick={() => openNew()}>Add payment</Button>} />
          : <div className="payments-table-scroll"><HTMLTable compact striped interactive className="payments-table">
              <thead><tr><th>Payment</th><th>Paid by</th><th>Amount</th><th>Repeats</th><th>Next due</th><th /></tr></thead>
              <tbody>
                {payments.map(item => {
                  const next = nextOccurrence(item, today)
                  return (
                    <tr key={item.id} onClick={() => openEdit(item)}>
                      <td>{item.name}{item.notes && <div className={Classes.TEXT_MUTED}>{item.notes}</div>}</td>
                      <td>{item.payer}</td>
                      <td>{money(item)}</td>
                      <td>{frequencyLabels[item.frequency]}</td>
                      <td>{next ? longDate(next) : <Tag minimal>Ended</Tag>}</td>
                      <td className="payments-actions">
                        <Button variant="minimal" size="small" icon="edit" aria-label="Edit" onClick={event => { event.stopPropagation(); openEdit(item) }} />
                        <Button variant="minimal" size="small" icon="trash" intent="danger" aria-label="Delete"
                          onClick={event => { event.stopPropagation(); setRemoving(item) }} />
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </HTMLTable></div>}
        </Card>
      </>}

      {editing && <PaymentDialog id={editing.id} initial={editing.draft} payers={payers} onAccessLost={onAccessLost}
        onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload() }} />}
      {removing && <RemoveAlert payment={removing} onAccessLost={onAccessLost}
        onClose={() => setRemoving(null)} onRemoved={() => { setRemoving(null); reload() }} />}
    </section>
  )
}

function MonthSummary({ due, monthTitle }: { due: Due[]; monthTitle: string }) {
  const totals = sumByCurrency(due.map(entry => entry.payment))
  const payerTotals = [...groupBy(due, entry => entry.payment.payer)]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([payer, entries]) => ({ payer, totals: sumByCurrency(entries.map(entry => entry.payment)) }))
  return (
    <Card>
      <div className="payments-card-header"><H3>Due in {monthTitle}</H3></div>
      {due.length === 0
        ? <p className={Classes.TEXT_MUTED}>Nothing is due this month.</p>
        : <div className="payments-summary">
            <div className="payments-summary-totals">
              <div className={Classes.TEXT_MUTED}>Total · {due.length} {due.length === 1 ? 'payment' : 'payments'}</div>
              {totals.map(total => <div key={total.currency} className="payments-total">{formatMoney(total.cents, total.currency)}</div>)}
            </div>
            <HTMLTable compact className="payments-payer-table">
              <thead><tr><th>Paid by</th><th>Amount</th></tr></thead>
              <tbody>
                {payerTotals.map(row => (
                  <tr key={row.payer}>
                    <td>{row.payer}</td>
                    <td>{row.totals.map(total => formatMoney(total.cents, total.currency)).join(' + ')}</td>
                  </tr>
                ))}
              </tbody>
            </HTMLTable>
          </div>}
    </Card>
  )
}

function PaymentDialog({ id, initial, payers, onClose, onSaved, onAccessLost }: {
  id: string | null
  initial: Draft
  payers: string[]
  onClose: () => void
  onSaved: () => void
  onAccessLost: () => void
}) {
  const [draft, setDraft] = useState(initial)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft(current => ({ ...current, [key]: value }))

  const amount = draft.amount.trim().replace(',', '.')
  const currency = draft.currency.trim().toUpperCase()
  const amountValid = amountPattern.test(amount)
  const currencyValid = /^[A-Z]{3}$/.test(currency)
  const endValid = !draft.endsOn || draft.endsOn >= draft.startsOn
  const valid = draft.name.trim() && draft.payer.trim() && amountValid && currencyValid && draft.startsOn && endValid

  async function save() {
    setBusy(true)
    setError('')
    const body = {
      name: draft.name, payer: draft.payer, amount, currency, frequency: draft.frequency,
      startsOn: draft.startsOn, endsOn: draft.endsOn || null, notes: draft.notes,
    }
    try {
      await (id ? send('/api/admin/payments/' + id, 'PATCH', body) : send('/api/admin/payments', 'POST', body))
      onSaved()
    } catch (cause) {
      if (cause instanceof AdminAccessError) onAccessLost()
      else setError(cause instanceof Error ? cause.message : 'Could not save the payment.')
      setBusy(false)
    }
  }

  return (
    <Dialog isOpen title={id ? 'Edit payment' : 'Add payment'} icon="calendar" onClose={busy ? undefined : onClose}>
      <DialogBody>
        <FormGroup label="What" labelFor="payment-name" helperText="For example: 24fire server, domain renewal.">
          <InputGroup id="payment-name" autoFocus maxLength={120} value={draft.name} onChange={event => set('name', event.currentTarget.value)} />
        </FormGroup>
        <FormGroup label="Paid by" labelFor="payment-payer">
          <InputGroup id="payment-payer" list="payment-payers" maxLength={120} value={draft.payer}
            onChange={event => set('payer', event.currentTarget.value)} />
          <datalist id="payment-payers">{payers.map(payer => <option key={payer} value={payer} />)}</datalist>
        </FormGroup>
        <div className="payments-form-row">
          <FormGroup label="Amount" labelFor="payment-amount" intent={draft.amount && !amountValid ? 'danger' : 'none'}
            helperText={draft.amount && !amountValid ? 'Use a number with up to two decimals.' : undefined}>
            <InputGroup id="payment-amount" inputMode="decimal" placeholder="0.00" value={draft.amount}
              intent={draft.amount && !amountValid ? 'danger' : 'none'} onChange={event => set('amount', event.currentTarget.value)} />
          </FormGroup>
          <FormGroup label="Currency" labelFor="payment-currency" intent={currencyValid ? 'none' : 'danger'}>
            <InputGroup id="payment-currency" list="payment-currencies" maxLength={3} value={draft.currency}
              intent={currencyValid ? 'none' : 'danger'} onChange={event => set('currency', event.currentTarget.value.toUpperCase())} />
            <datalist id="payment-currencies">{commonCurrencies.map(code => <option key={code} value={code} />)}</datalist>
          </FormGroup>
          <FormGroup label="Repeats" labelFor="payment-frequency">
            <HTMLSelect id="payment-frequency" fill value={draft.frequency}
              options={frequencies.map(value => ({ value, label: frequencyLabels[value] }))}
              onChange={event => set('frequency', event.currentTarget.value as Frequency)} />
          </FormGroup>
        </div>
        <div className="payments-form-row">
          <FormGroup label="First due date" labelFor="payment-starts">
            <InputGroup id="payment-starts" type="date" value={draft.startsOn} onChange={event => set('startsOn', event.currentTarget.value)} />
          </FormGroup>
          <FormGroup label="Last due date (optional)" labelFor="payment-ends" intent={endValid ? 'none' : 'danger'}
            helperText={endValid ? 'Leave empty if it keeps going.' : 'Must be on or after the first due date.'}>
            <InputGroup id="payment-ends" type="date" min={draft.startsOn} value={draft.endsOn}
              intent={endValid ? 'none' : 'danger'} onChange={event => set('endsOn', event.currentTarget.value)} />
          </FormGroup>
        </div>
        <FormGroup label="Notes (optional)" labelFor="payment-notes">
          <TextArea id="payment-notes" fill rows={3} maxLength={2000} value={draft.notes} onChange={event => set('notes', event.currentTarget.value)} />
        </FormGroup>
        {error && <Callout intent="danger" role="alert">{error}</Callout>}
      </DialogBody>
      <DialogFooter actions={<>
        <Button disabled={busy} onClick={onClose}>Cancel</Button>
        <Button intent="primary" loading={busy} disabled={!valid} onClick={save}>{id ? 'Save changes' : 'Add payment'}</Button>
      </>} />
    </Dialog>
  )
}

function RemoveAlert({ payment: item, onClose, onRemoved, onAccessLost }: {
  payment: Payment
  onClose: () => void
  onRemoved: () => void
  onAccessLost: () => void
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function remove() {
    setBusy(true)
    try {
      await send('/api/admin/payments/' + item.id, 'DELETE')
      onRemoved()
    } catch (cause) {
      if (cause instanceof AdminAccessError) onAccessLost()
      else setError(cause instanceof Error ? cause.message : 'Could not delete the payment.')
      setBusy(false)
    }
  }
  return (
    <Alert isOpen intent="danger" icon="trash" confirmButtonText="Delete" cancelButtonText="Cancel" loading={busy}
      onConfirm={remove} onCancel={onClose}>
      <p>Delete <strong>{item.name}</strong> ({money(item)}, {frequencyLabels[item.frequency].toLowerCase()})? Every due date for it disappears from the calendar.</p>
      {error && <p role="alert" className={Classes.INTENT_DANGER}>{error}</p>}
    </Alert>
  )
}
