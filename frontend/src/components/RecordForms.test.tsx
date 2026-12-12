import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ApiError } from '../api/client'
import { mockFetch, renderWithProviders } from '../test/render'
import { ActivityForm } from './ActivityForm'
import { ContactForm } from './ContactForm'
import { DealForm } from './DealForm'
import { OrganizationForm } from './OrganizationForm'

beforeEach(() => {
  mockFetch({
    '/api/options/organizations': [{ id: 4, name: 'Kestrel Logistics' }],
    '/api/options/contacts': [],
    '/api/options/deals': [],
  })
})
afterEach(() => vi.unstubAllGlobals())

describe('the record forms', () => {
  it('link every label to its field', async () => {
    renderWithProviders(<DealForm onSave={vi.fn()} onCancel={vi.fn()} />)
    for (const name of [
      'Name',
      'Organization',
      'Main contact',
      'Stage',
      'Value, US dollars',
      'Probability, %',
      'Close date',
    ]) {
      expect(screen.getByLabelText(new RegExp(`^${name.replace(/[,%]/g, (c) => `\\${c}`)}`))).toBeInTheDocument()
    }
  })

  it("can't be saved with a required field empty, and the first error gets the focus", async () => {
    const onSave = vi.fn()
    const user = userEvent.setup({ delay: null })
    renderWithProviders(<DealForm onSave={onSave} onCancel={vi.fn()} />)
    await user.click(screen.getByRole('button', { name: 'Add deal' }))
    const name = screen.getByRole('textbox', { name: /^Name/ })
    expect(await screen.findByText('Enter a name')).toBeInTheDocument()
    expect(screen.getByText('Enter a value')).toBeInTheDocument()
    expect(name).toHaveAttribute('aria-invalid', 'true')
    expect(name).toHaveAccessibleDescription('Enter a name')
    expect(name).toHaveFocus()
    expect(onSave).not.toHaveBeenCalled()
  })

  it('saves a valid organization with the website normalized', async () => {
    const onSave = vi.fn().mockResolvedValue(undefined)
    const user = userEvent.setup({ delay: null })
    renderWithProviders(<OrganizationForm onSave={onSave} onCancel={vi.fn()} />)
    await user.type(screen.getByRole('textbox', { name: /^Name/ }), 'Kestrel Logistics')
    await user.type(screen.getByRole('textbox', { name: /^Website/ }), 'kestrel.com')
    await user.click(screen.getByRole('button', { name: 'Add organization' }))
    await waitFor(() =>
      expect(onSave).toHaveBeenCalledWith({
        name: 'Kestrel Logistics',
        website: 'https://kestrel.com',
        industry: null,
        notes: null,
      }),
    )
  })

  it("shows the backend's message under its field and keeps what was typed", async () => {
    const onSave = vi
      .fn()
      .mockRejectedValue(new ApiError(422, 'Enter a valid email address', { email: 'Enter a valid email address' }))
    const user = userEvent.setup({ delay: null })
    renderWithProviders(<ContactForm onSave={onSave} onCancel={vi.fn()} />)
    await user.type(screen.getByRole('textbox', { name: /^Name/ }), 'Priya Shah')
    await user.type(screen.getByRole('textbox', { name: /^Email/ }), 'priya@pp.com')
    await user.click(screen.getByRole('button', { name: 'Add contact' }))
    expect(await screen.findByText('Enter a valid email address')).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: /^Email/ })).toHaveFocus()
    expect(screen.getByRole('textbox', { name: /^Name/ })).toHaveValue('Priya Shah')
  })

  it('shows a message when saving fails for another reason', async () => {
    const onSave = vi.fn().mockRejectedValue(new ApiError(0, "Can't reach Accountable. Is it running?"))
    const user = userEvent.setup({ delay: null })
    renderWithProviders(<OrganizationForm onSave={onSave} onCancel={vi.fn()} />)
    await user.type(screen.getByRole('textbox', { name: /^Name/ }), 'Kestrel')
    await user.click(screen.getByRole('button', { name: 'Add organization' }))
    expect(await screen.findByRole('alert')).toHaveTextContent("Can't reach Accountable")
  })

  it('asks for a contact or deal when logging from the dashboard', async () => {
    const onSave = vi.fn()
    const user = userEvent.setup({ delay: null })
    renderWithProviders(<ActivityForm onSave={onSave} onCancel={vi.fn()} />)
    await user.type(screen.getByRole('textbox', { name: /^Description/ }), 'Called about pricing')
    await user.click(screen.getByRole('button', { name: 'Log activity' }))
    expect(await screen.findByText('Choose a contact or a deal')).toBeInTheDocument()
    expect(onSave).not.toHaveBeenCalled()
  })

  it("doesn't ask for the link when opened from a record", () => {
    renderWithProviders(<ActivityForm contact={{ id: 3, name: 'Dana Okafor' }} onSave={vi.fn()} onCancel={vi.fn()} />)
    expect(screen.queryByLabelText(/^Contact/)).not.toBeInTheDocument()
    expect(screen.getByText('On Dana Okafor')).toBeInTheDocument()
  })
})
