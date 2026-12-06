// @vitest-environment node
// Plain functions, no page needed, so these tests skip jsdom.
import {
  daysBetween,
  expectedRevenue,
  formatDate,
  formatDateTime,
  formatLongDate,
  formatMoney,
  formatMonth,
  formatPercent,
  formatProbability,
} from './format'

/** Intl puts special spaces in some locales; compare with plain spaces. */
const plain = (text: string) => text.replace(/[\u00a0\u202f]/g, ' ')

describe('money', () => {
  it('shows US dollars in en-US', () => {
    expect(formatMoney(12500, 'en-US')).toBe('$12,500')
    expect(formatMoney(0, 'en-US')).toBe('$0')
    expect(formatMoney(100_000_000, 'en-US')).toBe('$100,000,000')
  })

  it("shows US dollars in a German browser's number format", () => {
    expect(plain(formatMoney(12500, 'de-DE'))).toBe('12.500 $')
  })

  it("shows US dollars in a French browser's number format", () => {
    expect(plain(formatMoney(12500, 'fr-FR'))).toBe('12 500 $')
  })

  it("matches Intl's own output", () => {
    const intl = new Intl.NumberFormat('de-DE', {
      style: 'currency',
      currency: 'USD',
      currencyDisplay: 'narrowSymbol',
      maximumFractionDigits: 0,
    })
    expect(formatMoney(98765, 'de-DE')).toBe(intl.format(98765))
  })

  it('rounds expected revenue to the dollar when shown', () => {
    expect(expectedRevenue(4001, 75)).toBe(3000.75)
    expect(formatMoney(expectedRevenue(4001, 75), 'en-US')).toBe('$3,001')
    expect(formatMoney(expectedRevenue(2670, 10), 'en-US')).toBe('$267')
    expect(formatMoney(1234.5, 'en-US')).toBe('$1,235')
  })
})

describe('percentages', () => {
  it('formats shares and probabilities', () => {
    expect(formatPercent(0.68, 'en-US')).toBe('68%')
    expect(plain(formatPercent(0.68, 'de-DE'))).toBe('68 %')
    expect(formatProbability(25, 'en-US')).toBe('25%')
  })
})

describe('dates', () => {
  it('formats a date without a time in more than one locale, never shifting the day', () => {
    expect(formatDate('2026-12-05', 'en-US')).toBe('Dec 5, 2026')
    expect(formatDate('2026-12-05', 'de-DE')).toBe('5. Dez. 2026')
    expect(formatDate('2026-12-05', 'en-GB')).toBe('5 Dec 2026')
    expect(formatDate('2027-01-01', 'en-US', false)).toBe('Jan 1')
    expect(formatDate(null, 'en-US')).toBe('')
  })

  it('formats the header date', () => {
    expect(formatLongDate('2026-12-05', 'en-US')).toBe('Sat, Dec 5, 2026')
    expect(formatLongDate('2026-12-05', 'de-DE')).toBe('Sa., 5. Dez. 2026')
  })

  it('shows a stored UTC time in local time', () => {
    const iso = '2026-12-05T10:42:00Z'
    const local = new Date(iso)
    const expected = new Intl.DateTimeFormat('en-US', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    }).format(local)
    expect(formatDateTime(iso, 'en-US')).toBe(expected)
    expect(formatDateTime(iso, 'de-DE')).toMatch(/2026/)
  })

  it('names months', () => {
    expect(formatMonth('2026-10', 'en-US')).toBe('Oct')
    expect(formatMonth('2026-10', 'de-DE')).toBe('Okt')
  })

  it('counts days between dates', () => {
    expect(daysBetween('2026-12-01', '2026-12-05')).toBe(4)
    expect(daysBetween('2026-03-28', '2026-03-30')).toBe(2) // across a clock change
  })
})
