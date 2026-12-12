import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router'
import { mockFetch, renderWithProviders } from '../test/render'
import { organizationDetail } from '../test/records'
import { OrganizationPage } from './OrganizationPage'

afterEach(() => vi.unstubAllGlobals())

function setup(route = '/organizations/7', routes: Parameters<typeof mockFetch>[0] = {}) {
  const saved: { method: string; url: string; body: unknown }[] = []
  const record = (init: RequestInit | undefined, url: string) => {
    saved.push({ method: init?.method ?? 'GET', url, body: JSON.parse(String(init?.body)) })
    return {}
  }
  mockFetch({
    '/api/organizations/7': organizationDetail(),
    'PATCH /api/organizations/7': record,
    'POST /api/contacts': record,
    'POST /api/deals': record,
    'DELETE /api/organizations/7': undefined,
    '/api/organizations/7/delete-impact': { name: 'Kestrel Logistics', contacts: 1, deals: 2 },
    '/api/options/organizations': [{ id: 7, name: 'Kestrel Logistics' }],
    '/api/options/contacts': [{ id: 16, name: 'Tom Becker' }],
    ...routes,
  })
  renderWithProviders(
    <Routes>
      <Route path="/organizations" element={<p>All organizations</p>} />
      <Route path="/organizations/:id" element={<OrganizationPage />} />
    </Routes>,
    { route },
  )
  return saved
}

describe('OrganizationPage', () => {
  it('shows the details, contacts and deals', async () => {
    setup()
    expect(await screen.findByRole('heading', { name: /Kestrel Logistics/ })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'kestrel.example' })).toHaveAttribute('href', 'https://kestrel.example')
    expect(screen.getByText(/Prefers calls/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Tom Becker' })).toHaveAttribute('href', '/contacts/16')
    expect(screen.getByText('Operations lead · tom@kestrel.example')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Warehouse scanners' })).toHaveAttribute('href', '/deals/9')
    expect(screen.getByText('Late')).toBeInTheDocument()
    expect(screen.getByText(/No close date/)).toBeInTheDocument()
  })

  it('says when it has no contacts or deals, and what is not set', async () => {
    setup('/organizations/7', {
      '/api/organizations/7': organizationDetail({ website: null, notes: null, contacts: [], deals: [] }),
    })
    expect(await screen.findByText('No contacts yet. Add the people you deal with here.')).toBeInTheDocument()
    expect(screen.getByText('No deals yet. Add one to put it on the pipeline.')).toBeInTheDocument()
    expect(screen.getAllByText('Not set')).toHaveLength(2)
  })

  it('edits the organization', async () => {
    const saved = setup()
    const user = userEvent.setup({ delay: null })
    await user.click(await screen.findByRole('button', { name: 'Edit' }))
    const dialog = await screen.findByRole('dialog', { name: 'Edit Kestrel Logistics' })
    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }))
    await waitFor(() => expect(saved).toEqual([expect.objectContaining({ method: 'PATCH' })]))
  })

  it('adds a contact at the organization', async () => {
    const saved = setup()
    const user = userEvent.setup({ delay: null })
    await user.click(await screen.findByRole('button', { name: 'Add contact' }))
    const dialog = await screen.findByRole('dialog', { name: 'Add a contact at Kestrel Logistics' })
    await user.type(within(dialog).getByRole('textbox', { name: /^Name/ }), 'Ada Moss')
    await user.click(within(dialog).getByRole('button', { name: 'Add contact' }))
    await waitFor(() =>
      expect(saved).toEqual([
        expect.objectContaining({ url: '/api/contacts', body: expect.objectContaining({ organization_id: 7 }) }),
      ]),
    )
  })

  it('adds a deal with the organization', async () => {
    const saved = setup()
    const user = userEvent.setup({ delay: null })
    await user.click(await screen.findByRole('button', { name: 'Add deal' }))
    const dialog = await screen.findByRole('dialog', { name: 'Add a deal with Kestrel Logistics' })
    await user.type(within(dialog).getByRole('textbox', { name: /^Name/ }), 'Dock sensors')
    await user.type(within(dialog).getByRole('textbox', { name: /^Value/ }), '9000')
    await user.click(within(dialog).getByRole('button', { name: 'Add deal' }))
    await waitFor(() => expect(saved[0]?.body).toMatchObject({ name: 'Dock sensors', organization_id: 7 }))
  })

  it('goes back to the list after a delete', async () => {
    setup()
    const user = userEvent.setup({ delay: null })
    await user.click(await screen.findByRole('button', { name: 'Delete' }))
    const question = await screen.findByRole('alertdialog')
    await user.click(await within(question).findByRole('button', { name: 'Delete organization' }))
    expect(await screen.findByText('All organizations')).toBeInTheDocument()
  })

  it('says the record does not exist for an address that is not a record', async () => {
    setup('/organizations/abc')
    expect(await screen.findByRole('heading', { name: 'Not found' })).toBeInTheDocument()
  })

  it('offers Try again when loading fails', async () => {
    setup('/organizations/7', {
      '/api/organizations/7': new Response(JSON.stringify({ message: 'Database is busy' }), { status: 500 }),
    })
    expect(await screen.findByText('Database is busy')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument()
  })
})
