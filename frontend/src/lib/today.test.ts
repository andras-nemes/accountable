// @vitest-environment node
// Plain functions, no page needed, so these tests skip jsdom.
import { localToday } from './today'

function inZone<T>(zone: string, fn: () => T): T {
  const before = process.env.TZ
  process.env.TZ = zone
  try {
    return fn()
  } finally {
    process.env.TZ = before
  }
}

describe('localToday', () => {
  it('formats the local date', () => {
    expect(localToday(new Date(2026, 0, 5, 12))).toBe('2026-01-05')
  })

  it('is already tomorrow just after midnight in a zone ahead of UTC', () => {
    // 11:30 UTC on 5 December is 00:30 on 6 December in Auckland.
    const today = inZone('Pacific/Auckland', () => localToday(new Date('2026-12-05T11:30:00Z')))
    expect(today).toBe('2026-12-06')
  })

  it('is still yesterday just before midnight in a zone behind UTC', () => {
    // 07:30 UTC on 6 December is 23:30 on 5 December in Los Angeles.
    const today = inZone('America/Los_Angeles', () => localToday(new Date('2026-12-06T07:30:00Z')))
    expect(today).toBe('2026-12-05')
  })
})
