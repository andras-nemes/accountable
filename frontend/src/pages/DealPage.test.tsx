import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router'
import type { Deal } from '../api/types'
import { localToday } from '../lib/today'
import { mockFetch, renderWithProviders } from '../test/render'
import { DealPage } from './DealPage'

const deal: Deal = {
  id: 9,
  name: 'Brand refresh',
  stage: 'proposal',
  value: 14500,
  probability: 55,
  close_date: '2027-01-15',
  position: 0,
  late: false,
  organization: { id: 5, name: 'Marlow Studio' },
  contact: { id: 16, name: 'Tom Becker' },
  created_at: '2026-11-01T10:00:00Z',
  updated_at: '2026-11-01T10:00:00Z',
  created_by: { id: 'local-priya', name: 'Priya Shah' },
  updated_by: { id: 'local-tom', name: 'Tom Ellis' },
}

function setup() {
  const saved: unknown[] = []
  mockFetch({
    '/api/deals/9': deal,
    'PATCH /api/deals/9': (init: RequestInit | undefined) => {
      saved.push(JSON.parse(String(init?.body)))
      return deal
    },
    '/api/deals/9/timeline': [],
    '/api/options/organizations': [{ id: 5, name: 'Marlow Studio' }],
    '/api/options/contacts': [{ id: 16, name: 'Tom Becker' }],
  })
  renderWithProviders(
    <Routes>
      <Route path="/deals/:id" element={<DealPage />} />
    </Routes>,
    { route: '/deals/9' },
  )
  return saved
}

afterEach(() => vi.unstubAllGlobals())

describe('DealPage', () => {
  it('shows the deal with links to its organization and contact', async () => {
    setup()
    expect(await screen.findByRole('heading', { name: /Brand refresh/ })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Marlow Studio' })).toHaveAttribute('href', '/organizations/5')
    expect(screen.getByRole('link', { name: 'Tom Becker' })).toHaveAttribute('href', '/contacts/16')
    expect(screen.getByText('No activities yet. Log a call, email or note to start the timeline.')).toBeInTheDocument()
    expect(screen.getByText(/Added by Priya Shah on/)).toBeInTheDocument()
  })

  it('fills in the probability, and for Won today’s date, when a new stage is chosen; both can be changed before saving', async () => {
    const saved = setup()
    const user = userEvent.setup({ delay: null }) // no pause between keys, to stay well under a second
    await user.click(await screen.findByRole('button', { name: 'Edit' }))
    const dialog = await screen.findByRole('dialog', { name: 'Edit Brand refresh' })
    const stage = within(dialog).getByRole('combobox', { name: /^Stage/ })
    const probability = within(dialog).getByRole('textbox', { name: /^Probability/ })
    const closeDate = within(dialog).getByLabelText(/^Close date/)
    expect(probability).toHaveValue('55')

    await user.selectOptions(stage, 'negotiation')
    expect(probability).toHaveValue('75')
    expect(closeDate).toHaveValue('2027-01-15')

    await user.selectOptions(stage, 'won')
    expect(probability).toHaveValue('100')
    expect(closeDate).toHaveValue(localToday())

    await user.clear(probability)
    await user.type(probability, '90')
    await user.clear(closeDate)
    await user.type(closeDate, '2026-12-01')
    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }))
    await waitFor(() => expect(saved).toHaveLength(1))
    expect(saved[0]).toMatchObject({
      stage: 'won',
      probability: 90,
      close_date: '2026-12-01',
      organization_id: 5,
      contact_id: 16,
    })
  })

  it('fills in Lost’s probability and today’s date', async () => {
    setup()
    const user = userEvent.setup({ delay: null }) // no pause between keys, to stay well under a second
    await user.click(await screen.findByRole('button', { name: 'Edit' }))
    const dialog = await screen.findByRole('dialog')
    await user.selectOptions(within(dialog).getByRole('combobox', { name: /^Stage/ }), 'lost')
    expect(within(dialog).getByRole('textbox', { name: /^Probability/ })).toHaveValue('0')
    expect(within(dialog).getByLabelText(/^Close date/)).toHaveValue(localToday())
  })
})

describe('DealPage, moving, logging and deleting', () => {
  function open(routes: Parameters<typeof mockFetch>[0] = {}, route = '/deals/9') {
    const saved: { url: string; body: unknown }[] = []
    const record = (init: RequestInit | undefined, url: string) => {
      saved.push({ url: url.split('?')[0], body: JSON.parse(String(init?.body)) })
      return deal
    }
    mockFetch({
      '/api/deals/9': deal,
      '/api/deals/9/timeline': [],
      'POST /api/deals/9/move': record,
      'POST /api/activities': record,
      'DELETE /api/deals/9': undefined,
      '/api/deals/9/delete-impact': { name: 'Brand refresh', activities: 2 },
      ...routes,
    })
    renderWithProviders(
      <Routes>
        <Route path="/deals" element={<p>All deals</p>} />
        <Route path="/deals/:id" element={<DealPage />} />
      </Routes>,
      { route },
    )
    return saved
  }

  it('moves the deal to another stage from its menu, and says so', async () => {
    const saved = open()
    const user = userEvent.setup({ delay: null }) // no pause between keys, to stay well under a second
    await user.click(await screen.findByRole('button', { name: 'Move to stage' }))
    await user.click(await screen.findByRole('menuitemradio', { name: /Negotiation/ }))
    expect(await screen.findByText('Moved to Negotiation')).toBeInTheDocument()
    expect(saved).toEqual([{ url: '/api/deals/9/move', body: { stage: 'negotiation', after_id: null } }])
  })

  it('says why when a move fails', async () => {
    open({ 'POST /api/deals/9/move': new Response(JSON.stringify({ message: 'That deal changed' }), { status: 409 }) })
    const user = userEvent.setup({ delay: null }) // no pause between keys, to stay well under a second
    await user.click(await screen.findByRole('button', { name: 'Move to stage' }))
    await user.click(await screen.findByRole('menuitemradio', { name: /Won/ }))
    expect(await screen.findByText('That deal changed')).toBeInTheDocument()
  })

  it('logs an activity on the deal', async () => {
    const saved = open()
    const user = userEvent.setup({ delay: null }) // no pause between keys, to stay well under a second
    await user.click(await screen.findByRole('button', { name: 'Log activity' }))
    const dialog = await screen.findByRole('dialog', { name: 'Log activity on Brand refresh' })
    await user.type(within(dialog).getByRole('textbox', { name: /^Description/ }), 'Sent the contract')
    await user.click(within(dialog).getByRole('button', { name: 'Log activity' }))
    await waitFor(() => expect(saved[0]?.body).toMatchObject({ description: 'Sent the contract', deal_id: 9 }))
  })

  it('goes back to the list after a delete', async () => {
    open()
    const user = userEvent.setup({ delay: null }) // no pause between keys, to stay well under a second
    await user.click(await screen.findByRole('button', { name: 'Delete' }))
    const question = await screen.findByRole('alertdialog')
    expect(await within(question).findByText('Its 2 activities and stage history will be deleted.')).toBeInTheDocument()
    await user.click(within(question).getByRole('button', { name: 'Delete deal' }))
    expect(await screen.findByText('All deals')).toBeInTheDocument()
  })

  it('says how late a late deal is, and what is not set', async () => {
    open({ '/api/deals/9': { ...deal, late: true, close_date: '2026-01-01', organization: null, contact: null } })
    expect(await screen.findByText(/^Late by \d+ days$/)).toBeInTheDocument()
    expect(screen.getAllByText('Not set')).toHaveLength(2)
  })

  it('says the record does not exist for an address that is not a record', async () => {
    open({}, '/deals/abc')
    expect(await screen.findByRole('heading', { name: 'Not found' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument()
  })

  it('shows a problem loading the timeline in the timeline', async () => {
    open({ '/api/deals/9/timeline': new Response(JSON.stringify({ message: 'Timeline broke' }), { status: 500 }) })
    expect(await screen.findByText('Timeline broke')).toBeInTheDocument()
  })
})
