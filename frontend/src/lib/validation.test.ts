// @vitest-environment node
// Plain functions, no page needed, so these tests skip jsdom.
import shared from '../../../testdata/validation_cases.json'
import { fieldErrors, normalizeWebsite, SCHEMAS } from './validation'

type Case = { data: Record<string, unknown>; errors: Record<string, string>; expect?: Record<string, unknown> }

/** `{"$repeat": ["a", 201]}` is "a" 201 times, as in the backend's loader. */
function expand(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(expand)
  if (value && typeof value === 'object') {
    const entries = Object.entries(value)
    if (entries.length === 1 && entries[0][0] === '$repeat') {
      const [text, count] = entries[0][1] as [string, number]
      return text.repeat(count)
    }
    return Object.fromEntries(entries.map(([k, v]) => [k, expand(v)]))
  }
  return value
}

const cases = expand(shared) as Record<keyof typeof SCHEMAS, Case[]>

describe('the same cases as the backend', () => {
  for (const [kind, list] of Object.entries(cases) as [keyof typeof SCHEMAS, Case[]][]) {
    list.forEach((item, index) => {
      it(`${kind} ${index}: ${JSON.stringify(item.errors)}`, () => {
        const result = SCHEMAS[kind].safeParse(item.data)
        const errors = result.success ? {} : fieldErrors(result.error)
        expect(errors).toEqual(item.errors)
        for (const [field, value] of Object.entries(item.expect ?? {})) {
          expect(result.success && (result.data as unknown as Record<string, unknown>)[field]).toEqual(value)
        }
      })
    })
  }
})

describe('form values', () => {
  it('takes the text a form holds and gives what the API takes', () => {
    const result = SCHEMAS.deal.safeParse({
      name: ' Warehouse scanners ',
      organization_id: '4',
      contact_id: '',
      stage: 'proposal',
      value: '42000',
      probability: '60',
      close_date: '2026-12-19',
    })
    expect(result.success && result.data).toEqual({
      name: 'Warehouse scanners',
      organization_id: 4,
      contact_id: null,
      stage: 'proposal',
      value: 42000,
      probability: 60,
      close_date: '2026-12-19',
    })
  })

  it('leaves out a probability the form has no field for, so the stage sets it', () => {
    // The quick-add form in a pipeline column has no probability field.
    const result = SCHEMAS.deal.safeParse({
      name: 'Scanners',
      stage: 'won',
      value: '100',
      organization_id: '',
      contact_id: '',
    })
    expect(result.success).toBe(true)
    const body = JSON.parse(JSON.stringify(result.success && result.data))
    expect('probability' in body).toBe(false)
  })

  it('refuses a probability cleared in the deal form', () => {
    const result = SCHEMAS.deal.safeParse({ name: 'Scanners', stage: 'new', value: '100', probability: '' })
    expect(result.success).toBe(false)
    expect(!result.success && fieldErrors(result.error)).toEqual({ probability: 'Enter a probability' })
  })

  it('reads a local date and time from the form as UTC', () => {
    const result = SCHEMAS.activity.safeParse({
      type: 'call',
      description: 'Hi',
      occurred_at: '2026-12-05T10:30',
      contact_id: '3',
    })
    expect(result.success && result.data.occurred_at).toBe(new Date(2026, 11, 5, 10, 30).toISOString())
  })

  it('saves example.com as https://example.com', () => {
    expect(normalizeWebsite('example.com')).toBe('https://example.com')
  })
})
