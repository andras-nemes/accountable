import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from './App'
import { makeDashboard } from './features/dashboard/fixture'
import { mockFetch } from './test/render'
import { page } from './test/records'

const PRIYA = { id: 'local-priya', email: 'priya.shah@example.com', name: 'Priya Shah' }
const SETTINGS = { auth: 'local', teammates: [{ id: 'local-priya', name: 'Priya Shah' }] }

afterEach(() => {
  vi.unstubAllGlobals()
  localStorage.clear()
  window.history.pushState({}, '', '/')
})

/** Opens the app at `path`, signed in locally as Priya Shah. */
function open(path: string) {
  localStorage.setItem('accountable.localToken', 'priya-token')
  const calls = mockFetch({
    '/api/settings': SETTINGS,
    '/api/me': PRIYA,
    '/api/dashboard': makeDashboard(),
    '/api/organizations': page([]),
    '/api/contacts': page([]),
    '/api/deals': page([]),
  })
  window.history.pushState({}, '', path)
  render(<App />)
  return calls
}

describe('App', () => {
  it('opens on the dashboard, with the main menu', async () => {
    open('/')
    expect(await screen.findByRole('heading', { name: /Dashboard/ })).toBeInTheDocument()
    const menu = screen.getByRole('navigation', { name: 'Main' })
    expect(menu).toHaveTextContent('DashboardOrganizationsContactsDealsPipeline')
    expect(screen.getByRole('link', { name: 'Skip to content' })).toHaveAttribute('href', '#main')
    await waitFor(() => expect(document.title).toBe('Dashboard · Accountable'))
  })

  it('goes to a section from the menu and names the tab after it', async () => {
    open('/')
    await userEvent.click(await screen.findByRole('link', { name: 'Organizations' }))
    expect(await screen.findByRole('heading', { name: /^Organizations/ })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Organizations' })).toHaveAttribute('aria-current', 'page')
    await waitFor(() => expect(document.title).toBe('Organizations · Accountable'))
  })

  it.each(['/', '/organizations', '/contacts', '/deals', '/pipeline'])(
    'ends the header with the menu under your initials, and leaves the rail with only the sections, on %s',
    async (path) => {
      open(path)
      const menu = await screen.findByRole('button', { name: 'Account: Priya Shah' })
      expect(menu).toHaveTextContent('PS')
      expect(menu.closest('.actions')?.lastElementChild).toBe(menu)
      const rail = screen.getByRole('navigation', { name: 'Main' }).parentElement!
      expect(within(rail).queryByRole('button')).not.toBeInTheDocument()
    },
  )

  it.each(['/', '/organizations', '/contacts', '/deals', '/pipeline', '/nowhere'])(
    'has the search across everything in the header on %s',
    async (path) => {
      open(path)
      const header = (await screen.findByRole('heading', { level: 1 })).closest('header')!
      expect(
        within(header).getByRole('searchbox', { name: 'Search organizations, contacts and deals' }),
      ).toBeInTheDocument()
    },
  )

  it('says there is nothing at an unknown address', async () => {
    open('/nowhere')
    expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeInTheDocument()
    await waitFor(() => expect(document.title).toBe('Accountable'))
  })

  it.each(['/', '/deals/12', '/pipeline'])('shows the sign-in screen at %s when signed out', async (path) => {
    mockFetch({ '/api/settings': SETTINGS })
    window.history.pushState({}, '', path)
    render(<App />)
    expect(await screen.findByRole('heading', { name: 'Accountable' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Priya Shah/ })).toBeInTheDocument()
    expect(screen.queryByRole('navigation', { name: 'Main' })).not.toBeInTheDocument()
    expect(window.location.pathname).toBe(path)
  })

  it('sends the token with its requests', async () => {
    const calls = open('/')
    await waitFor(() => expect(calls.some((call) => call.url.startsWith('/api/me'))).toBe(true))
    const me = calls.find((call) => call.url.startsWith('/api/me'))
    expect(me?.init?.headers).toMatchObject({ Authorization: 'Bearer priya-token' })
  })
})
