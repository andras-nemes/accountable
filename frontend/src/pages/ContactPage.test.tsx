import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router'
import { localToday } from '../lib/today'
import { mockFetch, renderWithProviders } from '../test/render'
import { activityEntry, contactDetail, stageChangeEntry } from '../test/records'
import { ContactPage } from './ContactPage'

afterEach(() => vi.unstubAllGlobals())

const followUp = activityEntry({
  id: 32,
  type: 'email',
  description: 'Send the revised quote',
  follow_up_date: '2026-01-02',
  deal: null,
})

function setup(routes: Parameters<typeof mockFetch>[0] = {}, route = '/contacts/16') {
  const saved: { method: string; url: string; body: unknown }[] = []
  const record = (init: RequestInit | undefined, url: string) => {
    saved.push({ method: init?.method ?? 'GET', url, body: JSON.parse(String(init?.body)) })
    return {}
  }
  mockFetch({
    '/api/contacts/16': contactDetail(),
    '/api/contacts/16/timeline': [activityEntry(), followUp, stageChangeEntry()],
    'PATCH /api/contacts/16': record,
    'POST /api/activities': record,
    'PATCH /api/activities/31': record,
    'PATCH /api/activities/32': record,
    'DELETE /api/contacts/16': undefined,
    '/api/contacts/16/delete-impact': { name: 'Tom Becker', activities: 2, deals: 1 },
    '/api/options/organizations': [{ id: 7, name: 'Kestrel Logistics' }],
    ...routes,
  })
  renderWithProviders(
    <Routes>
      <Route path="/contacts" element={<p>All contacts</p>} />
      <Route path="/contacts/:id" element={<ContactPage />} />
    </Routes>,
    { route },
  )
  return saved
}

describe('ContactPage', () => {
  it('shows the details, deals and timeline', async () => {
    setup()
    expect(await screen.findByRole('heading', { name: /Tom Becker/ })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Kestrel Logistics' })).toHaveAttribute('href', '/organizations/7')
    expect(screen.getByRole('link', { name: 'tom@kestrel.example' })).toHaveAttribute(
      'href',
      'mailto:tom@kestrel.example',
    )
    expect(screen.getByRole('link', { name: '+1 555 0100' })).toHaveAttribute('href', 'tel:+1 555 0100')
    const timeline = await screen.findByRole('list', { name: 'Timeline, newest first' })
    expect(within(timeline).getAllByRole('listitem')).toHaveLength(3)
    expect(within(timeline).getByText('Moved from Qualified to Proposal')).toBeInTheDocument()
    // Links go to the other records, not to this contact.
    expect(within(timeline).getAllByRole('link', { name: 'Warehouse scanners' })).toHaveLength(2)
    expect(within(timeline).queryByRole('link', { name: 'Tom Becker' })).not.toBeInTheDocument()
    expect(within(timeline).getByText(/Overdue/)).toBeInTheDocument()
  })

  it('says what is missing when the contact has no organization, email, phone or deals', async () => {
    setup({
      '/api/contacts/16': contactDetail({ organization: null, email: null, phone: null, job_title: null, deals: [] }),
      '/api/contacts/16/timeline': [],
    })
    expect(await screen.findByText('Not the main contact on any deal yet.')).toBeInTheDocument()
    expect(screen.getAllByText('Not set')).toHaveLength(4)
    expect(
      await screen.findByText('No activities yet. Log a call, email or note to start the timeline.'),
    ).toBeInTheDocument()
  })

  it('logs an activity with the contact', async () => {
    const saved = setup()
    const user = userEvent.setup({ delay: null })
    await user.click(await screen.findByRole('button', { name: 'Log activity' }))
    const dialog = await screen.findByRole('dialog', { name: 'Log activity with Tom Becker' })
    expect(within(dialog).getByText('On Tom Becker')).toBeInTheDocument()
    await user.type(within(dialog).getByRole('textbox', { name: /^Description/ }), 'Left a voicemail')
    await user.click(within(dialog).getByRole('button', { name: 'Log activity' }))
    await waitFor(() =>
      expect(saved).toEqual([
        expect.objectContaining({
          url: '/api/activities',
          body: expect.objectContaining({ description: 'Left a voicemail', contact_id: 16 }),
        }),
      ]),
    )
  })

  it('edits the contact', async () => {
    const saved = setup()
    const user = userEvent.setup({ delay: null })
    await user.click(await screen.findByRole('button', { name: 'Edit' }))
    const dialog = await screen.findByRole('dialog', { name: 'Edit Tom Becker' })
    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }))
    await waitFor(() => expect(saved).toEqual([expect.objectContaining({ method: 'PATCH', url: '/api/contacts/16' })]))
  })

  it('edits an activity from the timeline, with its follow-up done box', async () => {
    const saved = setup()
    const user = userEvent.setup({ delay: null })
    await user.click(await screen.findByRole('button', { name: 'Edit activity: Send the revised quote' }))
    const dialog = await screen.findByRole('dialog', { name: 'Edit activity' })
    await user.click(within(dialog).getByRole('checkbox', { name: 'Follow-up done' }))
    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }))
    await waitFor(() =>
      expect(saved).toEqual([
        expect.objectContaining({ url: '/api/activities/32', body: expect.objectContaining({ done: true }) }),
      ]),
    )
  })

  it('marks a follow-up done from the timeline', async () => {
    const saved = setup()
    const box = await screen.findByRole('checkbox', { name: 'Mark as done: Send the revised quote' })
    await userEvent.click(box)
    expect(box).toBeChecked()
    await waitFor(() => expect(saved).toEqual([expect.objectContaining({ body: { done: true } })]))
  })

  it('puts a follow-up back when marking it done fails', async () => {
    setup({ 'PATCH /api/activities/32': new Response(JSON.stringify({ message: 'Try later' }), { status: 409 }) })
    const box = await screen.findByRole('checkbox', { name: 'Mark as done: Send the revised quote' })
    await userEvent.click(box)
    expect(await screen.findByText('Try later')).toBeInTheDocument()
    expect(box).not.toBeChecked()
  })

  it('asks before deleting an activity', async () => {
    setup()
    await userEvent.click(await screen.findByRole('button', { name: 'Delete activity: Talked through the quote' }))
    const question = await screen.findByRole('alertdialog')
    expect(within(question).getByText('This activity will be deleted.')).toBeInTheDocument()
  })

  it('goes back to the list after a delete', async () => {
    setup()
    const user = userEvent.setup({ delay: null })
    await user.click(await screen.findByRole('button', { name: 'Delete' }))
    const question = await screen.findByRole('alertdialog')
    await user.click(await within(question).findByRole('button', { name: 'Delete contact' }))
    expect(await screen.findByText('All contacts')).toBeInTheDocument()
  })

  it('says the record does not exist for an address that is not a record', async () => {
    setup({}, '/contacts/0')
    expect(await screen.findByRole('heading', { name: 'Not found' })).toBeInTheDocument()
  })

  it('shows a problem loading the timeline in the timeline', async () => {
    setup({ '/api/contacts/16/timeline': new Response(JSON.stringify({ message: 'Timeline broke' }), { status: 500 }) })
    expect(await screen.findByText('Timeline broke')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /Tom Becker/ })).toBeInTheDocument()
  })

  it('shows a follow-up due today as due today', async () => {
    setup({ '/api/contacts/16/timeline': [{ ...followUp, follow_up_date: localToday() }] })
    expect(await screen.findByText('Due today')).toBeInTheDocument()
  })
})
