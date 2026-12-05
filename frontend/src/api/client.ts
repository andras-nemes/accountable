/** The fetch wrapper. Every error becomes an ApiError with a plain message. */

export const OFFLINE_MESSAGE = "Can't reach Accountable. Is it running?"

export class ApiError extends Error {
  status: number
  fields: Record<string, string>

  constructor(status: number, message: string, fields: Record<string, string> = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.fields = fields
  }

  get offline() {
    return this.status === 0
  }
}

type Query = Record<string, string | number | boolean | null | undefined>

export function buildPath(path: string, query?: Query): string {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== null && value !== '') params.set(key, String(value))
  }
  const text = params.toString()
  return `/api${path}${text ? `?${text}` : ''}`
}

export async function api<T>(
  path: string,
  options: { method?: string; body?: unknown; query?: Query; signal?: AbortSignal } = {},
): Promise<T> {
  let response: Response
  try {
    response = await fetch(buildPath(path, options.query), {
      method: options.method ?? 'GET',
      headers: options.body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: options.signal,
    })
  } catch (error) {
    if ((error as Error).name === 'AbortError') throw error
    throw new ApiError(0, OFFLINE_MESSAGE)
  }
  if (response.status === 204) return undefined as T
  let body: unknown = null
  try {
    body = await response.json()
  } catch {
    body = null
  }
  if (!response.ok) {
    // The Vite proxy answers 502/504 when the backend isn't running.
    if (response.status === 502 || response.status === 503 || response.status === 504 || body === null) {
      throw new ApiError(0, OFFLINE_MESSAGE)
    }
    const problem = body as { message?: string; fields?: Record<string, string> }
    throw new ApiError(response.status, problem.message ?? 'Something went wrong. Try again.', problem.fields ?? {})
  }
  return body as T
}

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message
  return 'Something went wrong. Try again.'
}
