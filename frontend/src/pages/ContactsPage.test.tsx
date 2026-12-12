import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router'
import { mockFetch, renderWithProviders } from '../test/render'
import { contact, page } from '../test/records'
import { ContactsPage, countLabel } from './ContactsPage'

afterEach(() => vi.unstubAllGlobals())

function setup(routes: Parameters<typeof mockFetch>[0] = {}) {
  const calls = mockFetch({
    '/api/contacts': (_init: RequestInit | undefined, url: string) =>
      url.includes('status=customer') ? page([]) : page([contact()], 40),
    '/api/contacts/16/delete-impact': { name: 'Tom Becker', activities: 3, deals: 1 },
    '/api/options/organizations': [{ id: 7, name: 'Kestrel Logistics' }],
    ...routes,
  })
  renderWithProviders(
    <Routes>
      <Route path="/contacts" element={<ContactsPage />} />
      <Route path="/contacts/:id" element={<p>Contact page</p>} />
    </Routes>,
    { route: '/contacts' },
  )
  return calls
}

describe('ContactsPage', () => {
  it('lists the contacts with their organization and status', async () => {
    setup()
    const row = await screen.findByRole('row', { name: 'Tom Becker' })
    expect(within(row).getByText('Kestrel Logistics')).toBeInTheDocument()
    expect(within(row).getByText('Lead')).toBeInTheDocument()
    expect(screen.getByText('40 in all')).toBeInTheDocument()
  })

  it('filters by status, and says when none have it', async () => {
    const calls = setup()
    await screen.findByRole('row', { name: 'Tom Becker' })
    const customers = screen.getByRole('button', { name: 'Customer' })
    await userEvent.click(customers)
    expect(customers).toHaveAttribute('aria-pressed', 'true')
    expect(await screen.findByText('No contacts with this status.')).toBeInTheDocument()
    expect(screen.getByText('0 customers')).toBeInTheDocument()
    expect(calls.some((c) => c.url.includes('status=customer'))).toBe(true)
  })

  it('opens a contact from its row', async () => {
    setup()
    await userEvent.click(await screen.findByRole('row', { name: 'Tom Becker' }))
    expect(await screen.findByText('Contact page')).toBeInTheDocument()
  })

  it('adds a contact', async () => {
    const saved: unknown[] = []
    setup({
      'POST /api/contacts': (init: RequestInit | undefined) => {
        saved.push(JSON.parse(String(init?.body)))
        return contact({ id: 17, name: 'Ada Moss' })
      },
    })
    const user = userEvent.setup({ delay: null })
    await user.click(screen.getByRole('button', { name: 'Add contact' }))
    const dialog = await screen.findByRole('dialog', { name: 'Add contact' })
    await user.type(within(dialog).getByRole('textbox', { name: /^Name/ }), 'Ada Moss')
    await user.click(within(dialog).getByRole('button', { name: 'Add contact' }))
    await waitFor(() => expect(saved).toEqual([expect.objectContaining({ name: 'Ada Moss', status: 'lead' })]))
  })

  it('edits a contact from its row', async () => {
    const saved: unknown[] = []
    setup({
      'PATCH /api/contacts/16': (init: RequestInit | undefined) => {
        saved.push(JSON.parse(String(init?.body)))
        return contact({ status: 'qualified' })
      },
    })
    const user = userEvent.setup({ delay: null })
    await user.click(await screen.findByRole('button', { name: 'Edit Tom Becker' }))
    const dialog = await screen.findByRole('dialog', { name: 'Edit Tom Becker' })
    await user.selectOptions(within(dialog).getByRole('combobox', { name: /^Status/ }), 'qualified')
    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }))
    await waitFor(() => expect(saved).toEqual([expect.objectContaining({ status: 'qualified' })]))
  })

  it('asks before deleting a contact', async () => {
    setup()
    await userEvent.click(await screen.findByRole('button', { name: 'Delete Tom Becker' }))
    const question = await screen.findByRole('alertdialog')
    expect(
      await within(question).findByText(
        'Their 3 activities will be deleted. Their 1 deal will be kept, with no main contact.',
      ),
    ).toBeInTheDocument()
  })
})

describe("the contacts header's count", () => {
  it('says how many, in plain words', () => {
    expect(countLabel(40, '')).toBe('40 in all')
    expect(countLabel(12, 'lead')).toBe('12 leads')
    expect(countLabel(1, 'lead')).toBe('1 lead')
    expect(countLabel(5, 'qualified')).toBe('5 qualified')
    expect(countLabel(1, 'customer')).toBe('1 customer')
    expect(countLabel(0, 'customer')).toBe('0 customers')
  })
})
