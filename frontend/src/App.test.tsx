import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from './App'
import { makeDashboard } from './features/dashboard/fixture'
import { mockFetch } from './test/render'
import { page } from './test/records'

afterEach(() => {
  vi.unstubAllGlobals()
  window.history.pushState({}, '', '/')
})

function open(path: string) {
  mockFetch({
    '/api/dashboard': makeDashboard(),
    '/api/organizations': page([]),
    '/api/contacts': page([]),
    '/api/deals': page([]),
  })
  window.history.pushState({}, '', path)
  render(<App />)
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
    await userEvent.click(screen.getByRole('link', { name: 'Organizations' }))
    expect(await screen.findByRole('heading', { name: /^Organizations/ })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Organizations' })).toHaveAttribute('aria-current', 'page')
    await waitFor(() => expect(document.title).toBe('Organizations · Accountable'))
  })

  it.each(['/', '/organizations', '/contacts', '/deals', '/pipeline'])(
    'has the mode toggle at the foot of the rail, after the sections, on %s',
    async (path) => {
      open(path)
      const menu = await screen.findByRole('navigation', { name: 'Main' })
      const toggle = screen.getByRole('button', { name: 'Dark mode' })
      expect(menu.parentElement?.lastElementChild).toBe(toggle)
    },
  )

  it('says there is nothing at an unknown address', async () => {
    open('/nowhere')
    expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeInTheDocument()
    await waitFor(() => expect(document.title).toBe('Accountable'))
  })
})
