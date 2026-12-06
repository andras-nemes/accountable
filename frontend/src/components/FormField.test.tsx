import { render, screen } from '@testing-library/react'
import { FormField } from './FormField'

describe('FormField', () => {
  it('links the label to the field', () => {
    render(
      <FormField label="Name" required>
        {(props) => <input {...props} />}
      </FormField>,
    )
    const input = screen.getByRole('textbox', { name: 'Name' })
    expect(input).toHaveAttribute('aria-required', 'true')
    expect(input).toHaveAttribute('aria-invalid', 'false')
  })

  it('shows the error and links it to the field', () => {
    render(
      <FormField label="Email" error="Enter a valid email address" hint="Work email if you have it">
        {(props) => <input {...props} />}
      </FormField>,
    )
    const input = screen.getByRole('textbox', { name: 'Email' })
    expect(input).toHaveAttribute('aria-invalid', 'true')
    expect(input).toHaveAccessibleDescription('Work email if you have it Enter a valid email address')
    expect(screen.getByText('Enter a valid email address')).toBeVisible()
  })
})
