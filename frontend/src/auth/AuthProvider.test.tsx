import { QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useEffect } from 'react'
import { api } from '../api/client'
import { makeTestClient, mockFetch } from '../test/render'
import { AuthProvider } from './AuthProvider'
import { useAuth } from './context'
import { RequireSignIn } from './RequireSignIn'
import { LOCAL_TOKEN_KEY } from './session'

const PRIYA = { id: 'local-priya', email: 'priya.shah@example.com', name: 'Priya Shah' }
const SETTINGS = { auth: 'local', teammates: [{ id: 'local-priya', name: 'Priya Shah' }] }

function TheApp({ loadDashboard = false }: { loadDashboard?: boolean }) {
  const { person, signOut } = useAuth()
  useEffect(() => {
    if (loadDashboard) api('/dashboard').catch(() => {})
  }, [loadDashboard])
  return (
    <main>
      <p>Signed in as {person?.name}</p>
      <button type="button" onClick={() => void signOut()}>
        Sign out
      </button>
    </main>
  )
}

function open(app = <TheApp />) {
  const client = makeTestClient()
  client.setQueryData(['accountable', 'deals'], { cached: true })
  render(
    <QueryClientProvider client={client}>
      <AuthProvider>
        <RequireSignIn>{app}</RequireSignIn>
      </AuthProvider>
    </QueryClientProvider>,
  )
  return client
}

afterEach(() => {
  vi.unstubAllGlobals()
  localStorage.clear()
})

describe('signing in and out', () => {
  it('shows the sign-in screen when there is no session', async () => {
    mockFetch({ '/api/settings': SETTINGS })
    open()
    expect(await screen.findByText('Sign in as')).toBeInTheDocument()
    expect(screen.queryByText(/Signed in as/)).not.toBeInTheDocument()
  })

  it('opens the app straight away with a session kept from before', async () => {
    localStorage.setItem(LOCAL_TOKEN_KEY, 'kept-token')
    mockFetch({ '/api/settings': SETTINGS, '/api/me': PRIYA })
    open()
    expect(await screen.findByText('Signed in as Priya Shah')).toBeInTheDocument()
  })

  it('signs in as a teammate and keeps the token', async () => {
    mockFetch({ '/api/settings': SETTINGS, 'POST /api/local-sign-in': { token: 'new-token' }, '/api/me': PRIYA })
    open()
    await userEvent.click(await screen.findByRole('button', { name: /Priya Shah/ }))
    expect(await screen.findByText('Signed in as Priya Shah')).toBeInTheDocument()
    expect(localStorage.getItem(LOCAL_TOKEN_KEY)).toBe('new-token')
  })

  it('ends a refused session with a message, and clears the cache', async () => {
    localStorage.setItem(LOCAL_TOKEN_KEY, 'old-token')
    const refused = new Response(JSON.stringify({ message: 'Sign in to continue', fields: {} }), { status: 401 })
    mockFetch({ '/api/settings': SETTINGS, '/api/me': PRIYA, '/api/dashboard': () => refused })
    const client = open(<TheApp loadDashboard />)
    expect(await screen.findByRole('alert')).toHaveTextContent('Your session has ended. Sign in again.')
    expect(screen.getByText('Sign in as')).toBeInTheDocument()
    expect(client.getQueryCache().getAll()).toHaveLength(0)
    expect(localStorage.getItem(LOCAL_TOKEN_KEY)).toBeNull()
  })

  it('shows the right sign-in screen when a session kept from before is refused at once', async () => {
    localStorage.setItem(LOCAL_TOKEN_KEY, 'stale-token')
    const refused = new Response(JSON.stringify({ message: 'Sign in to continue', fields: {} }), { status: 401 })
    mockFetch({ '/api/settings': SETTINGS, '/api/me': () => refused })
    open()
    expect(await screen.findByRole('alert')).toHaveTextContent('Your session has ended. Sign in again.')
    expect(screen.getByText('Sign in as')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Priya Shah/ })).toBeInTheDocument()
    expect(screen.queryByLabelText('Password')).not.toBeInTheDocument()
  })

  it('signs out to the sign-in screen, clearing every cached record', async () => {
    localStorage.setItem(LOCAL_TOKEN_KEY, 'kept-token')
    mockFetch({ '/api/settings': SETTINGS, '/api/me': PRIYA })
    const client = open()
    await userEvent.click(await screen.findByRole('button', { name: 'Sign out' }))
    expect(await screen.findByText('Sign in as')).toBeInTheDocument()
    expect(client.getQueryCache().getAll()).toHaveLength(0)
    expect(localStorage.getItem(LOCAL_TOKEN_KEY)).toBeNull()
    expect(screen.getByRole('alert')).toHaveTextContent('')
  })

  it('signs out here too when another tab signs out, clearing every cached record', async () => {
    localStorage.setItem(LOCAL_TOKEN_KEY, 'kept-token')
    mockFetch({ '/api/settings': SETTINGS, '/api/me': PRIYA })
    const client = open()
    await screen.findByText('Signed in as Priya Shah')
    // Another tab signs out: it removes the token, and this tab hears about it.
    localStorage.removeItem(LOCAL_TOKEN_KEY)
    window.dispatchEvent(new StorageEvent('storage', { key: LOCAL_TOKEN_KEY, oldValue: 'kept-token', newValue: null }))
    expect(await screen.findByText('Sign in as')).toBeInTheDocument()
    expect(client.getQueryCache().getAll()).toHaveLength(0)
  })

  it("says when Accountable can't be reached, with Try again", async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new TypeError('Failed to fetch')
      }),
    )
    open()
    expect(await screen.findByRole('heading', { name: "Can't reach Accountable" })).toBeInTheDocument()
    mockFetch({ '/api/settings': SETTINGS })
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    await waitFor(() => expect(screen.getByText('Sign in as')).toBeInTheDocument())
  })
})
