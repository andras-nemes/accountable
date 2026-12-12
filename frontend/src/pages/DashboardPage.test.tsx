import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { makeDashboard } from '../features/dashboard/fixture'
import { mockFetch, renderWithProviders } from '../test/render'
import { contact, deal, organizationRow, page } from '../test/records'
import { DashboardPage } from './DashboardPage'

afterEach(() => vi.unstubAllGlobals())

function setup(routes: Parameters<typeof mockFetch>[0] = {}) {
  const saved: { url: string; body: unknown }[] = []
  const record = (init: RequestInit | undefined, url: string) => {
    saved.push({ url: url.split('?')[0], body: JSON.parse(String(init?.body)) })
    return {}
  }
  const calls = mockFetch({
    '/api/dashboard': makeDashboard(),
    'POST /api/activities': record,
    'POST /api/deals': record,
    '/api/organizations': page([organizationRow()]),
    '/api/contacts': page([contact({ name: 'Kes Turner', organization: null })]),
    '/api/deals': page([]),
    '/api/options/organizations': [{ id: 7, name: 'Kestrel Logistics' }],
    '/api/options/contacts': [{ id: 16, name: 'Tom Becker' }],
    '/api/options/deals': [{ id: 9, name: 'Warehouse scanners' }],
    ...routes,
  })
  renderWithProviders(<DashboardPage />)
  return { saved, calls }
}

describe('DashboardPage', () => {
  it('shows the headline figures and every section', async () => {
    setup()
    expect(await screen.findByRole('region', { name: 'Open pipeline' })).toBeInTheDocument()
    expect(screen.getByText('Send the revised quote')).toBeInTheDocument()
    expect(screen.getByText('Moved from Proposal to Negotiation')).toBeInTheDocument()
  })

  it('shows a placeholder while loading', () => {
    setup({ '/api/dashboard': () => new Promise(() => {}) })
    expect(screen.getByRole('status', { name: 'Loading the dashboard' })).toBeInTheDocument()
  })

  it('shows the problem and Try again when the dashboard fails to load', async () => {
    setup({ '/api/dashboard': new Response(JSON.stringify({ message: 'Figures broke' }), { status: 500 }) })
    expect(await screen.findByText('Figures broke')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument()
  })

  it('logs an activity, asking which contact or deal it is with', async () => {
    const { saved } = setup()
    const user = userEvent.setup({ delay: null })
    await user.click(screen.getByRole('button', { name: 'Log activity' }))
    const dialog = await screen.findByRole('dialog', { name: 'Log activity' })
    await user.type(within(dialog).getByRole('textbox', { name: /^Description/ }), 'Left a voicemail')
    await user.click(within(dialog).getByRole('button', { name: 'Log activity' }))
    expect(await within(dialog).findByText('Choose a contact or a deal')).toBeInTheDocument()
    await user.selectOptions(await within(dialog).findByRole('combobox', { name: /^Contact/ }), '16')
    await user.click(within(dialog).getByRole('button', { name: 'Log activity' }))
    await waitFor(() => expect(saved[0]?.body).toMatchObject({ description: 'Left a voicemail', contact_id: 16 }))
  })

  it('adds a deal', async () => {
    const { saved } = setup()
    const user = userEvent.setup({ delay: null })
    await user.click(screen.getByRole('button', { name: 'Add deal' }))
    const dialog = await screen.findByRole('dialog', { name: 'Add deal' })
    await user.type(within(dialog).getByRole('textbox', { name: /^Name/ }), 'Dock sensors')
    await user.type(within(dialog).getByRole('textbox', { name: /^Value/ }), '9000')
    await user.click(within(dialog).getByRole('button', { name: 'Add deal' }))
    await waitFor(() => expect(saved[0]?.body).toMatchObject({ name: 'Dock sensors', value: 9000 }))
  })
})

describe('the header search', () => {
  const box = () => screen.getByRole('searchbox', { name: 'Search organizations, contacts and deals' })

  it('finds organizations, contacts and deals, as links', async () => {
    setup({ '/api/deals': page([deal()]) })
    await userEvent.type(box(), 'kes')
    const results = await screen.findByRole('region', { name: 'Search results' })
    expect(await within(results).findByRole('link', { name: /^Kestrel Logistics/ })).toHaveAttribute(
      'href',
      '/organizations/7',
    )
    expect(within(results).getByRole('link', { name: /Kes Turner/ })).toHaveAttribute('href', '/contacts/16')
    expect(within(results).getByRole('link', { name: /Warehouse scanners/ })).toHaveAttribute('href', '/deals/9')
  })

  it('moves through the results with the arrow keys, and closes with Escape', async () => {
    setup()
    const user = userEvent.setup({ delay: null })
    await user.type(box(), 'kes')
    const results = await screen.findByRole('region', { name: 'Search results' })
    const first = await within(results).findByRole('link', { name: /Kestrel Logistics/ })
    await user.keyboard('{ArrowDown}')
    expect(first).toHaveFocus()
    await user.keyboard('{ArrowDown}')
    expect(within(results).getByRole('link', { name: /Kes Turner/ })).toHaveFocus()
    await user.keyboard('{ArrowUp}{ArrowUp}')
    expect(box()).toHaveFocus()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('region', { name: 'Search results' })).not.toBeInTheDocument()
  })

  it('closes when a click lands outside it', async () => {
    setup()
    await userEvent.type(box(), 'kes')
    await screen.findByRole('region', { name: 'Search results' })
    await userEvent.click(screen.getByRole('heading', { name: /Dashboard/ }))
    expect(screen.queryByRole('region', { name: 'Search results' })).not.toBeInTheDocument()
  })

  it('says when nothing matches', async () => {
    setup({ '/api/organizations': page([]), '/api/contacts': page([]) })
    await userEvent.type(box(), 'zzz')
    expect(await screen.findByText('Nothing matches “zzz”.')).toBeInTheDocument()
  })

  it('says when search is not working', async () => {
    setup({ '/api/contacts': new Response(JSON.stringify({ message: 'No' }), { status: 500 }) })
    await userEvent.type(box(), 'kes')
    expect(await screen.findByText("Search isn't working right now. Try again.")).toBeInTheDocument()
  })
})
