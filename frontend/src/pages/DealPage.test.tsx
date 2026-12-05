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
  })

  it('fills in the probability, and for Won today’s date, when a new stage is chosen; both can be changed before saving', async () => {
    const saved = setup()
    const user = userEvent.setup()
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
    expect(saved[0]).toMatchObject({ stage: 'won', probability: 90, close_date: '2026-12-01', organization_id: 5, contact_id: 16 })
  })

  it('fills in Lost’s probability and today’s date', async () => {
    setup()
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: 'Edit' }))
    const dialog = await screen.findByRole('dialog')
    await user.selectOptions(within(dialog).getByRole('combobox', { name: /^Stage/ }), 'lost')
    expect(within(dialog).getByRole('textbox', { name: /^Probability/ })).toHaveValue('0')
    expect(within(dialog).getByLabelText(/^Close date/)).toHaveValue(localToday())
  })
})
