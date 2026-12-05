// @vitest-environment node
// Plain functions, no page needed, so these tests skip jsdom.
import { countLabel } from './ContactsPage'

describe("the contacts header's count", () => {
  it('says how many, in plain words', () => {
    expect(countLabel(40, '')).toBe('40 in all')
    expect(countLabel(12, 'lead')).toBe('12 leads')
    expect(countLabel(1, 'lead')).toBe('1 lead')
    expect(countLabel(5, 'qualified')).toBe('5 qualified')
    expect(countLabel(1, 'customer')).toBe('1 customer')
    expect(countLabel(0, 'customer')).toBe('0 customers')
  })
})
