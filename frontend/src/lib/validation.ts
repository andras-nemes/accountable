/**
 * The form checks, using the same rules and messages as the backend's `schemas.py`.
 * The backend decides; this copy lets a form show problems before saving.
 * `testdata/validation_cases.json` is checked against both copies so they can't drift apart.
 *
 * Each schema takes what a form holds (mostly text) or what the API takes (numbers and ids),
 * and gives back what the API takes.
 */
import { z } from 'zod'

class Problem extends Error {}

function fail(message: string): never {
  throw new Problem(message)
}

function isBlank(value: unknown): boolean {
  return value === undefined || value === null || (typeof value === 'string' && value.trim() === '')
}

type Check = (value: unknown) => unknown

export function text({ required, max }: { required?: string; max: number }): Check {
  return (value) => {
    if (!isBlank(value) && typeof value !== 'string') fail('Enter text')
    if (isBlank(value)) {
      if (required) fail(required)
      return null
    }
    const trimmed = (value as string).trim()
    if (trimmed.length > max) fail(`Use ${max.toLocaleString('en-US')} characters or fewer`)
    return trimmed
  }
}

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/
const HOST = /^(localhost|([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,63})(:\d{1,5})?$/i

export const email: Check = (value) => {
  if (isBlank(value)) return null
  const trimmed = typeof value === 'string' ? value.trim() : value
  if (typeof trimmed !== 'string' || trimmed.length > 320 || !EMAIL.test(trimmed)) fail('Enter a valid email address')
  return trimmed
}

/** `example.com` becomes `https://example.com`. */
export function normalizeWebsite(input: string): string {
  let value = input.trim()
  if (value.includes(' ')) fail('Enter a valid website address')
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(value)) value = `https://${value}`
  const scheme = value.slice(0, value.indexOf(':')).toLowerCase()
  const rest = value.slice(value.indexOf('://') + 3)
  const host = rest.split(/[/?#]/)[0]
  if ((scheme !== 'http' && scheme !== 'https') || !HOST.test(host)) fail('Enter a valid website address')
  return value
}

export const website: Check = (value) => {
  if (isBlank(value)) return null
  if (typeof value !== 'string' || value.length > 2000) fail('Enter a valid website address')
  return normalizeWebsite(value)
}

export const VALUE_MESSAGE = 'Enter a whole number of dollars from 0 to 100,000,000'
export const PROBABILITY_MESSAGE = 'Enter a whole number from 0 to 100'

function wholeNumber(value: unknown, low: number, high: number, message: string, missing: string): number {
  if (isBlank(value)) fail(missing)
  let number: number
  if (typeof value === 'boolean') fail(message)
  if (typeof value === 'string') {
    if (!/^\d+$/.test(value.trim())) fail(message)
    number = Number(value.trim())
  } else if (typeof value === 'number') {
    if (!Number.isInteger(value)) fail(message)
    number = value
  } else {
    fail(message)
  }
  if (number < low || number > high) fail(message)
  return number
}

export const dealValue: Check = (value) => wholeNumber(value, 0, 100_000_000, VALUE_MESSAGE, 'Enter a value')

/** Required when given. Left out (undefined), the key isn't sent and the backend uses the
 * stage's usual probability, as the quick-add form does. */
export const probability: Check = (value) =>
  value === undefined ? undefined : wholeNumber(value, 0, 100, PROBABILITY_MESSAGE, 'Enter a probability')

export function choice(
  options: readonly string[],
  message: string,
  { required = true, fallback }: { required?: boolean; fallback?: string } = {},
): Check {
  return (value) => {
    if (value === undefined && fallback !== undefined) return fallback
    if (isBlank(value) && !required) return null
    if (typeof value !== 'string' || !options.includes(value)) fail(message)
    return value
  }
}

function isRealDate(text: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false
  const [y, m, d] = text.split('-').map(Number)
  const date = new Date(Date.UTC(y, m - 1, d))
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d
}

export const optionalDate: Check = (value) => {
  if (isBlank(value)) return null
  if (typeof value !== 'string' || !isRealDate(value.trim())) fail('Enter a valid date')
  return (value as string).trim()
}

/** When an activity happened. Left out, it's now. In a form it's the local date and time. */
export const occurredAt: Check = (value) => {
  if (value === undefined) return new Date().toISOString()
  if (isBlank(value)) fail('Enter when it happened')
  if (typeof value !== 'string') fail('Enter a valid date and time')
  const date = new Date((value as string).trim())
  if (Number.isNaN(date.getTime())) fail('Enter a valid date and time')
  return date.toISOString()
}

export const recordId: Check = (value) => {
  if (isBlank(value)) return null
  if (typeof value === 'boolean') fail('Choose from the list')
  const number = Number(value)
  if (!Number.isInteger(number) || number <= 0) fail('Choose from the list')
  return number
}

export const done: Check = (value) => {
  if (value === undefined || value === null) return false
  if (typeof value !== 'boolean') fail('Choose yes or no')
  return value
}

type Fields = Record<string, Check>
type Report = (field: string, message: string) => void

/** A Zod schema that runs every field's check, like the backend does, and then the checks
 * across fields when every field is fine. */
function record<T>(fields: Fields, across?: (values: Record<string, unknown>, report: Report) => void) {
  return z.unknown().transform((input, ctx) => {
    const data = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>
    const values: Record<string, unknown> = {}
    let failed = false
    const report: Report = (field, message) => {
      failed = true
      ctx.addIssue({ code: 'custom', message, path: [field] })
    }
    for (const [key, check] of Object.entries(fields)) {
      try {
        values[key] = check(data[key])
      } catch (error) {
        if (!(error instanceof Problem)) throw error
        report(key, error.message)
      }
    }
    if (!failed && across) across(values, report)
    return failed ? z.NEVER : (values as T)
  })
}

export const STAGE_OPTIONS = ['new', 'qualified', 'proposal', 'negotiation', 'won', 'lost'] as const
export const STATUS_OPTIONS = ['lead', 'qualified', 'customer'] as const
export const TYPE_OPTIONS = ['note', 'call', 'email'] as const

export interface OrganizationPayload {
  name: string
  website: string | null
  industry: string | null
  notes: string | null
}

export interface ContactPayload {
  name: string
  email: string | null
  phone: string | null
  job_title: string | null
  organization_id: number | null
  status: (typeof STATUS_OPTIONS)[number]
}

export interface DealPayload {
  name: string
  organization_id: number | null
  contact_id: number | null
  stage: (typeof STAGE_OPTIONS)[number]
  value: number
  /** Left out, the stage's usual probability. */
  probability?: number
  close_date: string | null
}

export interface ActivityPayload {
  type: (typeof TYPE_OPTIONS)[number]
  description: string
  occurred_at: string
  contact_id: number | null
  deal_id: number | null
  follow_up_date: string | null
  done: boolean
}

export const organizationSchema = record<OrganizationPayload>({
  name: text({ required: 'Enter a name', max: 200 }),
  website,
  industry: text({ max: 100 }),
  notes: text({ max: 5000 }),
})

export const contactSchema = record<ContactPayload>({
  name: text({ required: 'Enter a name', max: 200 }),
  email,
  phone: text({ max: 50 }),
  job_title: text({ max: 100 }),
  organization_id: recordId,
  status: choice(STATUS_OPTIONS, 'Choose a status', { fallback: 'lead' }),
})

export const dealSchema = record<DealPayload>({
  name: text({ required: 'Enter a name', max: 200 }),
  organization_id: recordId,
  contact_id: recordId,
  stage: choice(STAGE_OPTIONS, 'Choose a stage'),
  value: dealValue,
  probability,
  close_date: optionalDate,
})

export const activitySchema = record<ActivityPayload>(
  {
    type: choice(TYPE_OPTIONS, 'Choose a type'),
    description: text({ required: 'Enter a description', max: 5000 }),
    occurred_at: occurredAt,
    contact_id: recordId,
    deal_id: recordId,
    follow_up_date: optionalDate,
    done,
  },
  (values, report) => {
    if (values.contact_id === null && values.deal_id === null) report('contact_id', 'Choose a contact or a deal')
    if (values.follow_up_date === null) values.done = false
  },
)

export const SCHEMAS = {
  organization: organizationSchema,
  contact: contactSchema,
  deal: dealSchema,
  activity: activitySchema,
}

/** Errors by field, the way the backend returns them. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const fields: Record<string, string> = {}
  for (const issue of error.issues) {
    const key = issue.path.join('.') || 'request'
    if (!(key in fields)) fields[key] = issue.message
  }
  return fields
}
