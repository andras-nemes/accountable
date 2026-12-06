import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render } from '@testing-library/react'
import type { ReactElement } from 'react'
import { MemoryRouter } from 'react-router'
import { ToastProvider } from '../components/Toasts'

export function makeTestClient() {
  return new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { retry: false } },
  })
}

export function renderWithProviders(ui: ReactElement, { client = makeTestClient(), route = '/' } = {}) {
  return {
    client,
    ...render(
      <QueryClientProvider client={client}>
        <ToastProvider>
          <MemoryRouter initialEntries={[route]}>{ui}</MemoryRouter>
        </ToastProvider>
      </QueryClientProvider>,
    ),
  }
}

/** Replaces fetch with canned JSON answers by path. Returns the calls made. */
export function mockFetch(routes: Record<string, unknown | ((init: RequestInit | undefined, url: string) => unknown)>) {
  const calls: { url: string; init?: RequestInit }[] = []
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input)
    calls.push({ url, init })
    const path = url.split('?')[0]
    const method = init?.method ?? 'GET'
    const key = Object.keys(routes).find((k) =>
      k.includes(' ') ? `${method} ${path}` === k : method === 'GET' && path === k,
    )
    if (!key) return new Response(JSON.stringify({ message: 'Not found', fields: {} }), { status: 404 })
    const answer = routes[key]
    const body = typeof answer === 'function' ? (answer as (i?: RequestInit, u?: string) => unknown)(init, url) : answer
    if (body instanceof Response) return body
    return new Response(body === undefined ? null : JSON.stringify(body), { status: body === undefined ? 204 : 200 })
  })
  vi.stubGlobal('fetch', fetchMock)
  return calls
}
