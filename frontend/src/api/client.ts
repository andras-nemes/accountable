/**
 * The fetch wrapper. Every request carries the signed-in person's token, and every error becomes
 * an ApiError with a plain message. A refused token (401) tells the sign-in provider the session
 * has ended.
 */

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

type RequestOptions = { method?: string; body?: unknown; query?: Query; signal?: AbortSignal; public?: boolean }

type TokenSource = () => Promise<string | null>
let currentToken: TokenSource = async () => null
let sessionEnded: () => void = () => {}

/** Set by the sign-in provider: where the token comes from, and what to do when it's refused. */
export function connectSession(getToken: TokenSource, onRefused: () => void) {
  currentToken = getToken
  sessionEnded = onRefused
}

async function headersFor(hasBody: boolean, getToken: TokenSource): Promise<Record<string, string>> {
  const headers: Record<string, string> = hasBody ? { 'Content-Type': 'application/json' } : {}
  const token = await getToken()
  if (token) headers.Authorization = `Bearer ${token}`
  return headers
}

async function send(path: string, options: RequestOptions, getToken: TokenSource): Promise<Response> {
  const hasBody = options.body !== undefined
  let headers: Record<string, string>
  try {
    headers = await headersFor(hasBody, getToken)
  } catch {
    // The session couldn't be read: say so, rather than ask without a token and be signed out.
    throw new ApiError(0, OFFLINE_MESSAGE)
  }
  try {
    return await fetch(buildPath(path, options.query), {
      method: options.method ?? 'GET',
      headers,
      body: hasBody ? JSON.stringify(options.body) : undefined,
      signal: options.signal,
    })
  } catch (error) {
    if ((error as Error).name === 'AbortError') throw error
    throw new ApiError(0, OFFLINE_MESSAGE)
  }
}

async function readBody(response: Response): Promise<unknown> {
  try {
    return await response.json()
  } catch {
    return null
  }
}

// The Vite proxy answers 502 to 504 when the backend isn't running.
const BACKEND_DOWN = new Set([502, 503, 504])

function failure(status: number, body: unknown): ApiError {
  if (BACKEND_DOWN.has(status) || body === null) return new ApiError(0, OFFLINE_MESSAGE)
  const problem = body as { message?: string; fields?: Record<string, string> }
  return new ApiError(status, problem.message ?? 'Something went wrong. Try again.', problem.fields ?? {})
}

export async function api<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const onRefused = sessionEnded
  const response = await send(path, options, options.public ? async () => null : currentToken)
  if (response.status === 204) return undefined as T
  const body = await readBody(response)
  if (response.status === 401 && !options.public && onRefused === sessionEnded) onRefused()
  if (!response.ok) throw failure(response.status, body)
  return body as T
}

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message
  return 'Something went wrong. Try again.'
}
