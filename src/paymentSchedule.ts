// Date-only arithmetic for the payment calendar. Dates are ISO strings (YYYY-MM-DD) and all math
// runs in UTC, so a due date never shifts with the browser's time zone.

export const frequencies = ['daily', 'monthly', 'bimonthly', 'yearly', 'biennial'] as const
export type Frequency = (typeof frequencies)[number]

export const frequencyLabels: Record<Frequency, string> = {
  daily: 'Daily',
  monthly: 'Monthly',
  bimonthly: 'Every 2 months',
  yearly: 'Yearly',
  biennial: 'Every 2 years',
}

const monthSteps: Record<Exclude<Frequency, 'daily'>, number> = { monthly: 1, bimonthly: 2, yearly: 12, biennial: 24 }
const dayMs = 86_400_000

export type Schedule = { frequency: Frequency; startsOn: string; endsOn: string | null }

function parts(iso: string) {
  const [year, month, day] = iso.split('-').map(Number)
  return { year, month: month - 1, day }
}

const toIso = (date: Date) => date.toISOString().slice(0, 10)
const utc = (iso: string) => Date.UTC(parts(iso).year, parts(iso).month, parts(iso).day)
const daysInMonth = (year: number, month: number) => new Date(Date.UTC(year, month + 1, 0)).getUTCDate()

export function addDays(iso: string, days: number): string {
  return toIso(new Date(utc(iso) + days * dayMs))
}

// A schedule starting on the 31st falls due on the last day of shorter months, and one starting
// on 29 February falls due on the 28th in other years, without drifting afterwards.
export function addMonths(iso: string, months: number): string {
  const { year, month, day } = parts(iso)
  const target = new Date(Date.UTC(year, month + months, 1))
  const clamped = Math.min(day, daysInMonth(target.getUTCFullYear(), target.getUTCMonth()))
  return toIso(new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth(), clamped)))
}

// Every due date of the schedule within [from, to], both inclusive.
export function occurrencesBetween(schedule: Schedule, from: string, to: string): string[] {
  const last = schedule.endsOn && schedule.endsOn < to ? schedule.endsOn : to
  if (last < from || last < schedule.startsOn) return []
  const dates: string[] = []
  if (schedule.frequency === 'daily') {
    let date = schedule.startsOn > from ? schedule.startsOn : from
    while (date <= last) {
      dates.push(date)
      date = addDays(date, 1)
    }
    return dates
  }
  const step = monthSteps[schedule.frequency]
  const start = parts(schedule.startsOn)
  const window = parts(from)
  const monthsAhead = (window.year - start.year) * 12 + window.month - start.month
  // Start one step early: the step that lands in from's month may still fall before from.
  let index = Math.max(0, Math.floor(monthsAhead / step) - 1)
  for (;;) {
    const date = addMonths(schedule.startsOn, index * step)
    if (date > last) return dates
    if (date >= from) dates.push(date)
    index += 1
  }
}

export function nextOccurrence(schedule: Schedule, today: string): string | null {
  // The longest gap is two years, so a three-year window always finds the next one if there is one.
  return occurrencesBetween(schedule, today, addMonths(today, 36))[0] ?? null
}

// Calendar weeks start on Monday. Returns six rows of seven ISO dates covering the month.
export function monthGrid(year: number, month: number): string[][] {
  const first = new Date(Date.UTC(year, month, 1))
  const offset = (first.getUTCDay() + 6) % 7
  const start = toIso(new Date(first.getTime() - offset * dayMs))
  return Array.from({ length: 6 }, (_, week) => Array.from({ length: 7 }, (_, day) => addDays(start, week * 7 + day)))
}

export function monthBounds(year: number, month: number): { from: string; to: string } {
  return { from: toIso(new Date(Date.UTC(year, month, 1))), to: toIso(new Date(Date.UTC(year, month + 1, 0))) }
}

// Amounts are decimal strings with up to two places; summing whole cents keeps totals exact.
export function toCents(amount: string): number {
  const [whole, fraction = ''] = amount.split('.')
  return Number(whole) * 100 + Number(fraction.padEnd(2, '0').slice(0, 2))
}

export function sumByCurrency(items: { amount: string; currency: string }[]): { currency: string; cents: number }[] {
  const totals = new Map<string, number>()
  for (const item of items) totals.set(item.currency, (totals.get(item.currency) ?? 0) + toCents(item.amount))
  return [...totals].sort(([a], [b]) => a.localeCompare(b)).map(([currency, cents]) => ({ currency, cents }))
}

export function formatMoney(cents: number, currency: string): string {
  try {
    return new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(cents / 100)
  } catch {
    return `${(cents / 100).toFixed(2)} ${currency}`
  }
}

export function todayIso(now = new Date()): string {
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60_000)
  return local.toISOString().slice(0, 10)
}
