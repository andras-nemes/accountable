import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router'
import { localToday } from '../lib/today'
import { mockFetch, renderWithProviders } from '../test/render'
import { deal, pipeline } from '../test/records'
import { PipelinePage } from './PipelinePage'

afterEach(() => vi.unstubAllGlobals())

function setup(routes: Parameters<typeof mockFetch>[0] = {}) {
  const saved: { url: string; body: unknown }[] = []
  const record = (init: RequestInit | undefined, url: string) => {
    saved.push({ url: url.split('?')[0], body: JSON.parse(String(init?.body)) })
    return deal()
  }
  mockFetch({
    '/api/pipeline': pipeline(localToday()),
    'POST /api/deals': record,
    'POST /api/deals/1/move': record,
    '/api/options/organizations': [{ id: 7, name: 'Kestrel Logistics' }],
    '/api/options/contacts': [{ id: 16, name: 'Tom Becker' }],
    ...routes,
  })
  renderWithProviders(
    <Routes>
      <Route path="/pipeline" element={<PipelinePage />} />
      <Route path="/deals/:id" element={<p>Deal page</p>} />
      <Route path="/deals" element={<p>All deals</p>} />
    </Routes>,
    { route: '/pipeline' },
  )
  return saved
}

const column = (name: string) => screen.getByRole('region', { name: new RegExp(`^${name}`) })

describe('PipelinePage', () => {
  it('shows a column for each stage with its cards and figures', async () => {
    setup()
    expect(await screen.findByText('2 open deals')).toBeInTheDocument()
    expect(screen.getByTestId('open-value')).toHaveTextContent('$22,000')
    expect(screen.getByTestId('open-expected')).toHaveTextContent('$9,400')
    expect(screen.getByRole('img', { name: /^Share of open value: New 18%/ })).toBeInTheDocument()

    const fresh = column('New')
    expect(within(fresh).getByRole('heading', { name: 'Fleet tracking' })).toBeInTheDocument()
    expect(within(fresh).getByText(/^Late by \d+ days$/)).toBeInTheDocument()
    expect(within(fresh).getByText('Kestrel Logistics · Tom Becker')).toBeInTheDocument()
    expect(within(column('Proposal')).getByText('No close date')).toBeInTheDocument()
    expect(within(column('Won')).getByText(/^Won /)).toBeInTheDocument()
    expect(within(column('Won')).getByText('closed')).toBeInTheDocument()
    expect(within(column('Lost')).getByText(/^Lost /)).toBeInTheDocument()
    expect(within(column('Lost')).getByRole('link', { name: 'Deals' })).toHaveAttribute('href', '/deals')
  })

  it('finds deals by name, organization or contact', async () => {
    setup()
    await screen.findByText('2 open deals')
    await userEvent.type(screen.getByRole('searchbox', { name: 'Find a deal' }), 'fleet')
    expect(screen.getByText('1 deal matches')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Warehouse scanners' })).not.toBeInTheDocument()
    await userEvent.type(screen.getByRole('searchbox', { name: 'Find a deal' }), 'zzz')
    expect(screen.getByText('0 deals match')).toBeInTheDocument()
  })

  it('opens a deal with Enter on its card', async () => {
    setup()
    const card = await screen.findByRole('heading', { name: 'Fleet tracking' })
    card.closest<HTMLElement>('.card-handle')!.focus()
    await userEvent.keyboard('{Enter}')
    expect(await screen.findByText('Deal page')).toBeInTheDocument()
  })

  it('opens a deal when its card is clicked', async () => {
    setup()
    await userEvent.click(await screen.findByRole('heading', { name: 'Warehouse scanners' }))
    expect(await screen.findByText('Deal page')).toBeInTheDocument()
  })

  it('moves a deal to another stage from its menu', async () => {
    const saved = setup()
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: 'Move to stage: Fleet tracking' }))
    await user.click(await screen.findByRole('menuitemradio', { name: /Negotiation/ }))
    await waitFor(() =>
      expect(saved).toEqual([{ url: '/api/deals/1/move', body: { stage: 'negotiation', after_id: null } }]),
    )
  })

  it('opens the stage menu from the keyboard on a card', async () => {
    setup()
    const card = await screen.findByRole('heading', { name: 'Fleet tracking' })
    card.closest<HTMLElement>('.card-handle')!.focus()
    await userEvent.keyboard('{Shift>}{F10}{/Shift}')
    expect(await screen.findByRole('menu', { name: 'Move to stage: Fleet tracking' })).toBeInTheDocument()
  })

  it('adds a deal at the top of a column, and cancels with Escape', async () => {
    const saved = setup()
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: 'Add deal in Qualified' }))
    const form = screen.getByRole('form', { name: 'New deal in Qualified' })
    await user.type(within(form).getByRole('textbox', { name: /^Name/ }), 'Dock sensors')
    await user.type(within(form).getByRole('textbox', { name: /^Value/ }), '9000')
    await user.click(within(form).getByRole('button', { name: 'Add' }))
    await waitFor(() => expect(saved[0]?.body).toMatchObject({ name: 'Dock sensors', stage: 'qualified', value: 9000 }))
    await waitFor(() => expect(screen.queryByRole('form', { name: 'New deal in Qualified' })).not.toBeInTheDocument())

    await user.click(screen.getByRole('button', { name: 'Add deal in New' }))
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('form', { name: 'New deal in New' })).not.toBeInTheDocument()
  })

  it('adds a deal from the header', async () => {
    const saved = setup()
    const user = userEvent.setup()
    await screen.findByText('2 open deals')
    await user.click(screen.getByRole('button', { name: 'Add deal' }))
    const dialog = await screen.findByRole('dialog', { name: 'Add deal' })
    await user.type(within(dialog).getByRole('textbox', { name: /^Name/ }), 'Dock sensors')
    await user.type(within(dialog).getByRole('textbox', { name: /^Value/ }), '9000')
    await user.click(within(dialog).getByRole('button', { name: 'Add deal' }))
    await waitFor(() => expect(saved).toHaveLength(1))
  })

  it('shows the problem and Try again when the board fails to load', async () => {
    setup({ '/api/pipeline': new Response(JSON.stringify({ message: 'Board broke' }), { status: 500 }) })
    expect(await screen.findByText('Board broke')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument()
  })
})
