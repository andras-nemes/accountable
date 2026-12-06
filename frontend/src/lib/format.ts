/** Money, numbers and dates in the browser's language and region. Amounts are always US dollars. */

const cache = new Map<string, Intl.NumberFormat | Intl.DateTimeFormat>()

function numberFormat(locale: string | undefined, options: Intl.NumberFormatOptions): Intl.NumberFormat {
  const key = `n|${locale}|${JSON.stringify(options)}`
  if (!cache.has(key)) cache.set(key, new Intl.NumberFormat(locale, options))
  return cache.get(key) as Intl.NumberFormat
}

function dateFormat(locale: string | undefined, options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const key = `d|${locale}|${JSON.stringify(options)}`
  if (!cache.has(key)) cache.set(key, new Intl.DateTimeFormat(locale, options))
  return cache.get(key) as Intl.DateTimeFormat
}

/** Whole US dollars, rounded to the dollar: $12,500 in en-US, 12.500 $ in de-DE. */
export function formatMoney(value: number, locale?: string): string {
  return numberFormat(locale, {
    style: 'currency',
    currency: 'USD',
    currencyDisplay: 'narrowSymbol',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Math.round(value))
}

/** Short money for chart axes: $50K. */
export function formatMoneyCompact(value: number, locale?: string): string {
  return numberFormat(locale, {
    style: 'currency',
    currency: 'USD',
    currencyDisplay: 'narrowSymbol',
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(value)
}

/** Expected revenue: a deal's value times its probability, rounded to the dollar when shown. */
export function expectedRevenue(value: number, probability: number): number {
  return (value * probability) / 100
}

export function formatNumber(value: number, locale?: string): string {
  return numberFormat(locale, { maximumFractionDigits: 0 }).format(value)
}

/** A share from 0 to 1 as a whole percentage. */
export function formatPercent(share: number, locale?: string): string {
  return numberFormat(locale, { style: 'percent', maximumFractionDigits: 0 }).format(share)
}

/** A probability from 0 to 100. */
export function formatProbability(probability: number, locale?: string): string {
  return formatPercent(probability / 100, locale)
}

/** A date without a time (YYYY-MM-DD), read as a local date so it never shifts a day. */
export function parseDate(iso: string): Date {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function formatDate(iso: string | null | undefined, locale?: string, withYear = true): string {
  if (!iso) return ''
  return dateFormat(locale, { day: 'numeric', month: 'short', ...(withYear ? { year: 'numeric' } : {}) }).format(
    parseDate(iso),
  )
}

/** "Sat, Dec 5, 2026" in en-US. */
export function formatLongDate(iso: string, locale?: string): string {
  return dateFormat(locale, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }).format(
    parseDate(iso),
  )
}

/** A stored UTC time in the browser's local time. */
export function formatDateTime(iso: string, locale?: string): string {
  return dateFormat(locale, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(iso))
}

export function formatTime(iso: string, locale?: string): string {
  return dateFormat(locale, { hour: 'numeric', minute: '2-digit' }).format(new Date(iso))
}

/** The month's short name from YYYY-MM. */
export function formatMonth(month: string, locale?: string, style: 'short' | 'narrow' | 'long' = 'short'): string {
  const [y, m] = month.split('-').map(Number)
  return dateFormat(locale, { month: style }).format(new Date(y, m - 1, 1))
}

export function formatMonthYear(month: string, locale?: string): string {
  const [y, m] = month.split('-').map(Number)
  return dateFormat(locale, { month: 'long', year: 'numeric' }).format(new Date(y, m - 1, 1))
}

/** Whole days from one date (YYYY-MM-DD) to another. */
export function daysBetween(from: string, to: string): number {
  return Math.round((parseDate(to).getTime() - parseDate(from).getTime()) / 86_400_000)
}

/** A recent time as a time today, or a date before that. */
export function formatWhen(iso: string, today: string, locale?: string): string {
  const local = new Date(iso)
  const day = `${local.getFullYear()}-${String(local.getMonth() + 1).padStart(2, '0')}-${String(local.getDate()).padStart(2, '0')}`
  return day === today ? formatTime(iso, locale) : formatDate(day, locale, day.slice(0, 4) !== today.slice(0, 4))
}

export function plural(count: number, one: string, many: string, locale?: string): string {
  return `${formatNumber(count, locale)} ${count === 1 ? one : many}`
}
