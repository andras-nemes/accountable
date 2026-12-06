import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router'
import { mockFetch, renderWithProviders } from '../test/render'
import { organizationRow, page } from '../test/records'
import { displayWebsite, OrganizationsPage } from './OrganizationsPage'

afterEach(() => vi.unstubAllGlobals())

function setup(routes: Parameters<typeof mockFetch>[0] = {}) {
  const calls = mockFetch({
    '/api/organizations': page([organizationRow()], 1),
    '/api/organizations/7/delete-impact': { name: 'Kestrel Logistics', contacts: 2, deals: 1 },
    ...routes,
  })
  renderWithProviders(
    <Routes>
      <Route path="/organizations" element={<OrganizationsPage />} />
      <Route path="/organizations/:id" element={<p>Organization page</p>} />
    </Routes>,
    { route: '/organizations' },
  )
  return calls
}

describe('OrganizationsPage', () => {
  it('lists the organizations with their figures and a count', async () => {
    setup()
    const row = await screen.findByRole('row', { name: 'Kestrel Logistics' })
    expect(within(row).getByText('kestrel.example')).toBeInTheDocument()
    expect(within(row).getByText('Logistics')).toBeInTheDocument()
    expect(within(row).getByText('$18,000')).toBeInTheDocument()
    expect(screen.getByText('1 in all')).toBeInTheDocument()
  })

  it('opens an organization from its row', async () => {
    setup()
    await userEvent.click(await screen.findByRole('row', { name: 'Kestrel Logistics' }))
    expect(await screen.findByText('Organization page')).toBeInTheDocument()
  })

  it('adds an organization', async () => {
    const saved: unknown[] = []
    setup({
      'POST /api/organizations': (init: RequestInit | undefined) => {
        saved.push(JSON.parse(String(init?.body)))
        return organizationRow({ id: 8, name: 'Orla Health' })
      },
    })
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Add organization' }))
    const dialog = await screen.findByRole('dialog', { name: 'Add organization' })
    await user.type(within(dialog).getByRole('textbox', { name: /^Name/ }), 'Orla Health')
    await user.click(within(dialog).getByRole('button', { name: 'Add organization' }))
    await waitFor(() => expect(saved).toEqual([expect.objectContaining({ name: 'Orla Health' })]))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('edits an organization from its row', async () => {
    const saved: unknown[] = []
    setup({
      'PATCH /api/organizations/7': (init: RequestInit | undefined) => {
        saved.push(JSON.parse(String(init?.body)))
        return organizationRow({ industry: 'Shipping' })
      },
    })
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: 'Edit Kestrel Logistics' }))
    const dialog = await screen.findByRole('dialog', { name: 'Edit Kestrel Logistics' })
    const industry = within(dialog).getByRole('textbox', { name: /^Industry/ })
    await user.clear(industry)
    await user.type(industry, 'Shipping')
    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }))
    await waitFor(() => expect(saved).toEqual([expect.objectContaining({ industry: 'Shipping' })]))
  })

  it('asks before deleting, and says what happens to the linked records', async () => {
    setup()
    await userEvent.click(await screen.findByRole('button', { name: 'Delete Kestrel Logistics' }))
    const question = await screen.findByRole('alertdialog')
    expect(
      await within(question).findByText('Its 2 contacts and 1 deal will be kept, with no organization.'),
    ).toBeInTheDocument()
    await userEvent.click(within(question).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
  })

  it('searches after a pause in typing', async () => {
    const calls = setup()
    await screen.findByRole('row', { name: 'Kestrel Logistics' })
    await userEvent.type(screen.getByRole('searchbox', { name: 'Search organizations' }), 'kes')
    await waitFor(() => expect(calls.some((c) => c.url.includes('q=kes'))).toBe(true))
  })

  it('says when there are no organizations yet', async () => {
    setup({ '/api/organizations': page([]) })
    expect(await screen.findByText('No organizations yet. Add the companies you do business with.')).toBeInTheDocument()
  })
})

describe('displayWebsite', () => {
  it('shows a web address without its scheme or trailing slash', () => {
    expect(displayWebsite('https://kestrel.example/')).toBe('kestrel.example')
    expect(displayWebsite('http://orla.example/about')).toBe('orla.example/about')
    expect(displayWebsite(null)).toBe('')
  })
})
