import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { mockFetch, renderWithProviders } from '../test/render'
import { ConfirmDelete } from './ConfirmDelete'
import { deleteConsequence } from './deleteWording'

afterEach(() => vi.unstubAllGlobals())

describe('deleteConsequence', () => {
  it('says what happens for each kind of record', () => {
    expect(deleteConsequence('organizations', { name: 'A', contacts: 4, deals: 3 })).toBe(
      'Its 4 contacts and 3 deals will be kept, with no organization.',
    )
    expect(deleteConsequence('organizations', { name: 'A', contacts: 1, deals: 0 })).toBe(
      'Its 1 contact will be kept, with no organization.',
    )
    expect(deleteConsequence('organizations', { name: 'A', contacts: 0, deals: 0 })).toBe(
      'It has no contacts or deals.',
    )
    expect(deleteConsequence('contacts', { name: 'A', activities: 12, deals: 2 })).toBe(
      'Their 12 activities will be deleted. Their 2 deals will be kept, with no main contact.',
    )
    expect(deleteConsequence('contacts', { name: 'A', activities: 1, deals: 0 })).toBe(
      'Their 1 activity will be deleted.',
    )
    expect(deleteConsequence('deals', { name: 'A', activities: 8 })).toBe(
      'Its 8 activities and stage history will be deleted.',
    )
    expect(deleteConsequence('activities', undefined)).toBe('This activity will be deleted.')
  })
})

describe('ConfirmDelete', () => {
  it('shows the counts from the backend and deletes on confirm', async () => {
    const calls = mockFetch({
      '/api/organizations/7/delete-impact': { name: 'Kestrel Logistics', contacts: 4, deals: 3 },
      'DELETE /api/organizations/7': undefined,
    })
    const onDeleted = vi.fn()
    const onOpenChange = vi.fn()
    const user = userEvent.setup()
    renderWithProviders(
      <ConfirmDelete
        kind="organizations"
        id={7}
        name="Kestrel Logistics"
        open
        onOpenChange={onOpenChange}
        onDeleted={onDeleted}
      />,
    )
    expect(screen.getByRole('alertdialog', { name: 'Delete Kestrel Logistics?' })).toBeInTheDocument()
    expect(
      await screen.findByText('Its 4 contacts and 3 deals will be kept, with no organization.'),
    ).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Delete organization' }))
    await waitFor(() => expect(onDeleted).toHaveBeenCalled())
    expect(calls.some((c) => c.init?.method === 'DELETE' && c.url === '/api/organizations/7')).toBe(true)
  })

  it('uses the right wording for a contact', async () => {
    mockFetch({ '/api/contacts/3/delete-impact': { name: 'Dana Okafor', activities: 12, deals: 2 } })
    renderWithProviders(<ConfirmDelete kind="contacts" id={3} name="Dana Okafor" open onOpenChange={() => {}} />)
    expect(
      await screen.findByText('Their 12 activities will be deleted. Their 2 deals will be kept, with no main contact.'),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Delete contact' })).toBeInTheDocument()
  })

  it('does nothing on Cancel', async () => {
    const calls = mockFetch({
      '/api/deals/5/delete-impact': { name: 'Brand refresh', activities: 8, stage_changes: 3 },
    })
    const onOpenChange = vi.fn()
    const onDeleted = vi.fn()
    const user = userEvent.setup()
    renderWithProviders(
      <ConfirmDelete kind="deals" id={5} name="Brand refresh" open onOpenChange={onOpenChange} onDeleted={onDeleted} />,
    )
    expect(await screen.findByText('Its 8 activities and stage history will be deleted.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(onOpenChange).toHaveBeenCalledWith(false)
    expect(onDeleted).not.toHaveBeenCalled()
    expect(calls.every((c) => c.init?.method !== 'DELETE')).toBe(true)
  })
})
