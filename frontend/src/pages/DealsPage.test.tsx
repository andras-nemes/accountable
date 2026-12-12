import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router'
import { mockFetch, renderWithProviders } from '../test/render'
import { deal, page } from '../test/records'
import { DealsPage } from './DealsPage'

afterEach(() => vi.unstubAllGlobals())

function setup(routes: Parameters<typeof mockFetch>[0] = {}) {
  const calls = mockFetch({
    '/api/deals': page([deal({ late: true, close_date: '2026-11-20' }), deal({ id: 10, name: 'Fleet tracking' })], 2),
    '/api/deals/9/delete-impact': { name: 'Warehouse scanners', activities: 0 },
    '/api/options/organizations': [{ id: 7, name: 'Kestrel Logistics' }],
    '/api/options/contacts': [{ id: 16, name: 'Tom Becker' }],
    ...routes,
  })
  renderWithProviders(
    <Routes>
      <Route path="/deals" element={<DealsPage />} />
      <Route path="/deals/:id" element={<p>Deal page</p>} />
    </Routes>,
    { route: '/deals' },
  )
  return calls
}

describe('DealsPage', () => {
  it('lists the deals, with late ones marked', async () => {
    setup()
    const late = await screen.findByRole('row', { name: 'Warehouse scanners' })
    expect(within(late).getByText('Late')).toBeInTheDocument()
    expect(within(late).getByText('Proposal')).toBeInTheDocument()
    expect(within(late).getByText('$18,000')).toBeInTheDocument()
    expect(within(screen.getByRole('row', { name: 'Fleet tracking' })).queryByText('Late')).not.toBeInTheDocument()
    expect(screen.getByText('2 in all')).toBeInTheDocument()
  })

  it('sorts by a column when its heading is clicked', async () => {
    const calls = setup()
    await screen.findByRole('row', { name: 'Warehouse scanners' })
    await userEvent.click(screen.getByRole('button', { name: /^Value/ }))
    await waitFor(() => expect(calls.some((c) => c.url.includes('sort=value'))).toBe(true))
  })

  it('opens a deal from its row', async () => {
    setup()
    await userEvent.click(await screen.findByRole('row', { name: 'Fleet tracking' }))
    expect(await screen.findByText('Deal page')).toBeInTheDocument()
  })

  it('adds a deal', async () => {
    const saved: unknown[] = []
    setup({
      'POST /api/deals': (init: RequestInit | undefined) => {
        saved.push(JSON.parse(String(init?.body)))
        return deal({ id: 11 })
      },
    })
    const user = userEvent.setup({ delay: null })
    await user.click(screen.getByRole('button', { name: 'Add deal' }))
    const dialog = await screen.findByRole('dialog', { name: 'Add deal' })
    await user.type(within(dialog).getByRole('textbox', { name: /^Name/ }), 'Dock sensors')
    await user.type(within(dialog).getByRole('textbox', { name: /^Value/ }), '9000')
    await user.click(within(dialog).getByRole('button', { name: 'Add deal' }))
    await waitFor(() => expect(saved).toEqual([expect.objectContaining({ name: 'Dock sensors', value: 9000 })]))
  })

  it('edits a deal from its row', async () => {
    const saved: unknown[] = []
    setup({
      'PATCH /api/deals/10': (init: RequestInit | undefined) => {
        saved.push(JSON.parse(String(init?.body)))
        return deal({ id: 10 })
      },
    })
    const user = userEvent.setup({ delay: null })
    await user.click(await screen.findByRole('button', { name: 'Edit Fleet tracking' }))
    const dialog = await screen.findByRole('dialog', { name: 'Edit Fleet tracking' })
    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }))
    await waitFor(() => expect(saved).toHaveLength(1))
  })

  it('asks before deleting a deal', async () => {
    setup()
    await userEvent.click(await screen.findByRole('button', { name: 'Delete Warehouse scanners' }))
    const question = await screen.findByRole('alertdialog')
    expect(await within(question).findByText('Its stage history will be deleted.')).toBeInTheDocument()
  })

  it('shows the problem and Try again when the list fails to load', async () => {
    setup({ '/api/deals': new Response('', { status: 502 }) })
    expect(await screen.findByRole('heading', { name: "Can't reach Accountable" })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument()
  })
})
