import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { THEME_STORAGE_KEY } from '../lib/theme'
import { renderWithProviders, signedIn } from '../test/render'
import { UserMenu } from './UserMenu'

afterEach(() => {
  localStorage.clear()
  document.documentElement.removeAttribute('data-mode')
})

describe('the user menu', () => {
  it('is a button with your initials, named after you', () => {
    renderWithProviders(<UserMenu />)
    const button = screen.getByRole('button', { name: 'Account: Priya Shah' })
    expect(button).toHaveTextContent('PS')
  })

  it('shows your name and email, the three themes with the current one ticked, and Sign out', async () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'dark')
    renderWithProviders(<UserMenu />)
    await userEvent.click(screen.getByRole('button', { name: 'Account: Priya Shah' }))
    const menu = await screen.findByRole('menu')
    expect(menu).toHaveTextContent('Priya Shah')
    expect(menu).toHaveTextContent('priya.shah@example.com')
    expect(screen.getByRole('menuitemradio', { name: 'Light' })).not.toBeChecked()
    expect(screen.getByRole('menuitemradio', { name: 'Dark' })).toBeChecked()
    expect(screen.getByRole('menuitemradio', { name: 'System' })).not.toBeChecked()
    expect(screen.getByRole('menuitem', { name: 'Sign out' })).toBeInTheDocument()
  })

  it('applies and remembers a theme at once, and stays open', async () => {
    renderWithProviders(<UserMenu />)
    await userEvent.click(screen.getByRole('button', { name: 'Account: Priya Shah' }))
    await userEvent.click(await screen.findByRole('menuitemradio', { name: 'Dark' }))
    expect(document.documentElement).toHaveAttribute('data-mode', 'dark')
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark')
    expect(screen.getByRole('menu')).toBeInTheDocument()
    expect(screen.getByRole('menuitemradio', { name: 'Dark' })).toBeChecked()
  })

  it('signs out', async () => {
    const auth = signedIn()
    renderWithProviders(<UserMenu />, { auth })
    await userEvent.click(screen.getByRole('button', { name: 'Account: Priya Shah' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Sign out' }))
    expect(auth.signOut).toHaveBeenCalledOnce()
  })

  it('opens and closes with the keyboard, giving the focus back to the button', async () => {
    renderWithProviders(<UserMenu />)
    const button = screen.getByRole('button', { name: 'Account: Priya Shah' })
    button.focus()
    await userEvent.keyboard('{Enter}')
    expect(await screen.findByRole('menu')).toBeInTheDocument()
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    expect(button).toHaveFocus()
  })
})
